-- Stage 4.1 AI foundation: credits, atomic reservation, usage metering.
-- Non-destructive, re-runnable. Run after 011. RLS never disabled.
create table if not exists ai_plan_entitlements(
  plan text primary key check(plan in('starter','growth','onboarding')),
  monthly_credits int not null check(monthly_credits>=0));
insert into ai_plan_entitlements(plan,monthly_credits) values('starter',200),('growth',1000),('onboarding',200)
  on conflict(plan) do nothing;
create table if not exists ai_credit_accounts(
  agency_id uuid primary key references agencies(id) on delete cascade,
  monthly_allowance int not null default 200 check(monthly_allowance>=0),
  additional_balance int not null default 0 check(additional_balance>=0),
  reserved_credits int not null default 0 check(reserved_credits>=0),
  period_start date not null default date_trunc('month',now())::date,
  ai_enabled boolean not null default true,
  updated_at timestamptz not null default now());
create table if not exists ai_usage_events(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  user_id uuid not null,
  provider text not null, model text not null,
  feature text not null check(feature in('suggested_reply','summarise','language_assist','structured_extract')),
  status text not null check(status in('reserved','completed','failed','released')),
  reserved_credits int not null default 0 check(reserved_credits>=0),
  credits_consumed int not null default 0 check(credits_consumed>=0),
  input_tokens int not null default 0, output_tokens int not null default 0,
  estimated_cost_usd numeric(12,6) not null default 0,
  idempotency_key text not null, error_code text,
  created_at timestamptz not null default now(), settled_at timestamptz,
  unique(agency_id,idempotency_key));
create index if not exists ai_usage_agency_time on ai_usage_events(agency_id,created_at desc);
create table if not exists ai_credit_adjustments(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  actor_id uuid not null, delta int not null, reason text not null,
  created_at timestamptz not null default now());
alter table ai_plan_entitlements enable row level security;
alter table ai_credit_accounts enable row level security;
alter table ai_usage_events enable row level security;
alter table ai_credit_adjustments enable row level security;
drop policy if exists ai_entitlements_read on ai_plan_entitlements;
create policy ai_entitlements_read on ai_plan_entitlements for select using(true);
drop policy if exists ai_accounts_read on ai_credit_accounts;
create policy ai_accounts_read on ai_credit_accounts for select using(is_member(agency_id) or is_platform_admin());
drop policy if exists ai_usage_read on ai_usage_events;
create policy ai_usage_read on ai_usage_events for select using(is_member(agency_id) or is_platform_admin());
drop policy if exists ai_adjustments_read on ai_credit_adjustments;
create policy ai_adjustments_read on ai_credit_adjustments for select using(is_platform_admin());
-- No direct client writes: all accounting goes through the RPCs below.
create or replace function reserve_ai_credits(p_agency_id uuid,p_feature text,p_estimated_credits int,
  p_idempotency_key text,p_provider text,p_model text)
returns ai_usage_events language plpgsql security definer set search_path=public as $$
declare acct ai_credit_accounts; ev ai_usage_events; used int; plan_name text; allowance int;
begin
  if auth.uid() is null or not is_member(p_agency_id) then raise exception 'not authorised for this agency'; end if;
  if p_estimated_credits<1 or p_estimated_credits>100 then raise exception 'invalid credit estimate'; end if;
  select * into ev from ai_usage_events where agency_id=p_agency_id and idempotency_key=p_idempotency_key;
  if found then return ev; end if; -- idempotent replay, no double reservation
  select plan into plan_name from subscriptions where agency_id=p_agency_id order by created_at desc limit 1;
  select monthly_credits into allowance from ai_plan_entitlements where plan=coalesce(plan_name,'starter');
  insert into ai_credit_accounts(agency_id,monthly_allowance) values(p_agency_id,coalesce(allowance,200))
    on conflict(agency_id) do nothing;
  select * into acct from ai_credit_accounts where agency_id=p_agency_id for update; -- atomic row lock
  if acct.period_start < date_trunc('month',now())::date then
    update ai_credit_accounts set period_start=date_trunc('month',now())::date,reserved_credits=0,updated_at=now()
      where agency_id=p_agency_id returning * into acct;
  end if;
  if not acct.ai_enabled then raise exception 'AI disabled for this agency'; end if;
  select coalesce(sum(credits_consumed),0) into used from ai_usage_events
    where agency_id=p_agency_id and status='completed' and created_at>=acct.period_start;
  if used + acct.reserved_credits + p_estimated_credits > acct.monthly_allowance + acct.additional_balance then
    raise exception 'AI credits exhausted'; end if;
  update ai_credit_accounts set reserved_credits=reserved_credits+p_estimated_credits,updated_at=now() where agency_id=p_agency_id;
  insert into ai_usage_events(agency_id,user_id,provider,model,feature,status,reserved_credits,idempotency_key)
    values(p_agency_id,auth.uid(),p_provider,p_model,p_feature,'reserved',p_estimated_credits,p_idempotency_key)
    returning * into ev;
  return ev;
end $$;
create or replace function settle_ai_usage(p_event_id uuid,p_input_tokens int,p_output_tokens int,
  p_credits_consumed int,p_estimated_cost_usd numeric)
returns ai_usage_events language plpgsql security definer set search_path=public as $$
declare ev ai_usage_events;
begin
  select * into ev from ai_usage_events where id=p_event_id for update;
  if not found or ev.user_id<>auth.uid() then raise exception 'not authorised'; end if;
  if ev.status='completed' then return ev; end if; -- idempotent settle
  if ev.status<>'reserved' then raise exception 'reservation not active'; end if;
  update ai_credit_accounts set reserved_credits=greatest(0,reserved_credits-ev.reserved_credits),updated_at=now()
    where agency_id=ev.agency_id;
  update ai_usage_events set status='completed',input_tokens=greatest(0,p_input_tokens),
    output_tokens=greatest(0,p_output_tokens),credits_consumed=greatest(0,p_credits_consumed),
    estimated_cost_usd=greatest(0,p_estimated_cost_usd),settled_at=now() where id=p_event_id returning * into ev;
  return ev;
end $$;
create or replace function release_ai_reservation(p_event_id uuid,p_error_code text)
returns ai_usage_events language plpgsql security definer set search_path=public as $$
declare ev ai_usage_events;
begin
  select * into ev from ai_usage_events where id=p_event_id for update;
  if not found or ev.user_id<>auth.uid() then raise exception 'not authorised'; end if;
  if ev.status<>'reserved' then return ev; end if;
  update ai_credit_accounts set reserved_credits=greatest(0,reserved_credits-ev.reserved_credits),updated_at=now()
    where agency_id=ev.agency_id;
  update ai_usage_events set status='failed',error_code=left(coalesce(p_error_code,'provider_unavailable'),80),
    settled_at=now() where id=p_event_id returning * into ev;
  return ev;
end $$;
create or replace function adjust_ai_credits(p_agency_id uuid,p_delta int,p_reason text)
returns ai_credit_accounts language plpgsql security definer set search_path=public as $$
declare acct ai_credit_accounts;
begin
  if not is_platform_admin() then raise exception 'platform admin only'; end if;
  insert into ai_credit_accounts(agency_id) values(p_agency_id) on conflict(agency_id) do nothing;
  update ai_credit_accounts set additional_balance=greatest(0,additional_balance+p_delta),updated_at=now()
    where agency_id=p_agency_id returning * into acct;
  insert into ai_credit_adjustments(agency_id,actor_id,delta,reason) values(p_agency_id,auth.uid(),p_delta,left(p_reason,200));
  return acct;
end $$;
revoke all on function reserve_ai_credits(uuid,text,int,text,text,text) from public;
revoke all on function settle_ai_usage(uuid,int,int,int,numeric) from public;
revoke all on function release_ai_reservation(uuid,text) from public;
revoke all on function adjust_ai_credits(uuid,int,text) from public;
grant execute on function reserve_ai_credits(uuid,text,int,text,text,text) to authenticated;
grant execute on function settle_ai_usage(uuid,int,int,int,numeric) to authenticated;
grant execute on function release_ai_reservation(uuid,text) to authenticated;
grant execute on function adjust_ai_credits(uuid,int,text) to authenticated;
-- Rollback: drop the four functions and three ai_* tables (usage history would be lost).
