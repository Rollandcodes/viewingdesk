-- Stage 4.7B: market opportunity lifecycle. Non-destructive, re-runnable.
-- Detection is deterministic (lib/market-opportunities.mjs); this table only
-- persists detected opportunities plus human lifecycle state. Re-detection
-- upserts on (agency_id,dedupe_key) and must preserve status/assignment.
create table if not exists market_opportunities(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  dedupe_key text not null,
  category text not null check(category in(
    'supply_shortage','budget_gap','property_type_demand',
    'buyer_rental_demand','inventory_performance','pipeline_opportunities')),
  title text not null,
  evidence jsonb not null default '{}'::jsonb,
  counts jsonb not null default '{}'::jsonb,
  evidence_strength text not null default 'Limited Evidence'
    check(evidence_strength in('Strong Evidence','Moderate Evidence','Limited Evidence')),
  priority text not null default 'normal' check(priority in('urgent','high','normal')),
  priority_score int not null default 0 check(priority_score between 0 and 100),
  recommended_action text,
  tab text,
  lead_ids uuid[] not null default '{}',
  property_ids uuid[] not null default '{}',
  methodology_version text,
  status text not null default 'detected' check(status in(
    'detected','under_review','action_planned','in_progress','resolved','dismissed')),
  assigned_to uuid,
  follow_up_id uuid references follow_ups(id) on delete set null,
  first_detected_at timestamptz not null default now(),
  last_detected_at timestamptz not null default now(),
  detection_count int not null default 1,
  resolved_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(agency_id,dedupe_key)
);
create index if not exists market_opps_agency_status_idx
  on market_opportunities(agency_id,status,priority_score desc);
create index if not exists market_opps_assigned_idx
  on market_opportunities(agency_id,assigned_to) where assigned_to is not null;
-- One opportunity owns at most one created task (duplicate-task backstop).
create unique index if not exists market_opps_follow_up_unique_idx
  on market_opportunities(follow_up_id) where follow_up_id is not null;

alter table market_opportunities enable row level security;
-- Owners/managers see all agency opportunities; agents only assigned ones.
drop policy if exists market_opps_read on market_opportunities;
create policy market_opps_read on market_opportunities for select
  using(is_member(agency_id) and (
    has_role(agency_id,array['owner','manager']) or assigned_to=auth.uid()));
-- Detection writes are owner/manager (on-load refresh); agents read assigned.
drop policy if exists market_opps_insert on market_opportunities;
create policy market_opps_insert on market_opportunities for insert
  with check(has_role(agency_id,array['owner','manager']));
drop policy if exists market_opps_update on market_opportunities;
create policy market_opps_update on market_opportunities for update
  using(is_member(agency_id) and (
    has_role(agency_id,array['owner','manager']) or assigned_to=auth.uid()))
  with check(is_member(agency_id) and (
    has_role(agency_id,array['owner','manager']) or assigned_to=auth.uid()));
drop policy if exists market_opps_delete on market_opportunities;
create policy market_opps_delete on market_opportunities for delete
  using(has_role(agency_id,array['owner']));

-- Guard (P1-hardened): identity immutable for ALL roles; agents may change
-- only status (never resolve/dismiss); every referenced id must belong to
-- the same agency; reopening clears resolved/dismissed timestamps.
create or replace function guard_opportunity_change() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  -- Same-agency reference validation on insert and update (all roles).
  if new.assigned_to is not null and not exists(
    select 1 from members where agency_id=new.agency_id
      and user_id=new.assigned_to and status='active') then
    raise exception 'assigned_to is not an active member of this agency';
  end if;
  if new.follow_up_id is not null and not exists(
    select 1 from follow_ups where id=new.follow_up_id and agency_id=new.agency_id) then
    raise exception 'follow_up_id does not belong to this agency';
  end if;
  if exists(select 1 from unnest(new.lead_ids) lid
    where not exists(select 1 from leads where id=lid and agency_id=new.agency_id)) then
    raise exception 'lead_ids contains a lead outside this agency';
  end if;
  if exists(select 1 from unnest(new.property_ids) pid
    where not exists(select 1 from properties where id=pid and agency_id=new.agency_id)) then
    raise exception 'property_ids contains a property outside this agency';
  end if;
  if tg_op='INSERT' then return new; end if;

  new.updated_at=now();
  -- Identity immutable for everyone, including owner/manager.
  if new.id<>old.id or new.agency_id<>old.agency_id
     or new.dedupe_key<>old.dedupe_key
     or new.first_detected_at<>old.first_detected_at
     or new.created_at<>old.created_at then
    raise exception 'Opportunity identity is immutable';
  end if;
  -- Lifecycle timestamps follow status, incl. clearing on reopen.
  if new.status='resolved' and old.status<>'resolved' then new.resolved_at=now(); end if;
  if new.status='dismissed' and old.status<>'dismissed' then new.dismissed_at=now(); end if;
  if new.status<>'resolved' then new.resolved_at=null; end if;
  if new.status<>'dismissed' then new.dismissed_at=null; end if;

  if has_role(new.agency_id,array['owner','manager']) then return new; end if;

  -- Agent whitelist: status transitions only. Any other column change
  -- (evidence, title, counts, assignment, references...) is rejected.
  if new.category is distinct from old.category
     or new.title is distinct from old.title
     or new.evidence is distinct from old.evidence
     or new.counts is distinct from old.counts
     or new.evidence_strength is distinct from old.evidence_strength
     or new.priority is distinct from old.priority
     or new.priority_score is distinct from old.priority_score
     or new.recommended_action is distinct from old.recommended_action
     or new.tab is distinct from old.tab
     or new.lead_ids is distinct from old.lead_ids
     or new.property_ids is distinct from old.property_ids
     or new.methodology_version is distinct from old.methodology_version
     or new.assigned_to is distinct from old.assigned_to
     or new.follow_up_id is distinct from old.follow_up_id
     or new.last_detected_at is distinct from old.last_detected_at
     or new.detection_count is distinct from old.detection_count then
    raise exception 'Agents may only change opportunity status';
  end if;
  if new.status in('resolved','dismissed') and old.status<>new.status then
    raise exception 'Only owner or manager can resolve or dismiss opportunities';
  end if;
  return new;
end $$;
drop trigger if exists market_opps_guard on market_opportunities;
create trigger market_opps_guard before insert or update on market_opportunities
  for each row execute function guard_opportunity_change();

-- Atomic task creation: row lock + existing-task check + insert + link in
-- one transaction, so concurrent approvals cannot duplicate follow_ups
-- and a failure cannot leave an orphan task. Manager-only, same-agency
-- assignee and lead validated inside the transaction.
create or replace function create_opportunity_task(
  p_opportunity_id uuid, p_agency_id uuid, p_assignee uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  opp market_opportunities%rowtype;
  assignee uuid; lead uuid; task_id uuid;
begin
  if not has_role(p_agency_id,array['owner','manager']) then
    raise exception 'Only owner or manager can create opportunity tasks';
  end if;
  select * into opp from market_opportunities
    where id=p_opportunity_id and agency_id=p_agency_id for update;
  if not found then raise exception 'Opportunity not found'; end if;
  if opp.follow_up_id is not null then
    return jsonb_build_object('existing',true,'follow_up_id',opp.follow_up_id);
  end if;
  assignee:=coalesce(p_assignee,opp.assigned_to);
  if assignee is not null and not exists(
    select 1 from members where agency_id=p_agency_id
      and user_id=assignee and status='active') then
    raise exception 'Assignee is not an active member of this agency';
  end if;
  lead:=(opp.lead_ids)[1];
  if lead is not null and not exists(
    select 1 from leads where id=lead and agency_id=p_agency_id) then
    raise exception 'Linked lead does not belong to this agency';
  end if;
  insert into follow_ups(agency_id,lead_id,due_utc,message,assigned_agent_id)
  values(p_agency_id,lead,now()+interval '2 days',
    left('Market opportunity: '||opp.title||'. '||coalesce(opp.recommended_action,''),500),
    assignee)
  returning id into task_id;
  update market_opportunities set follow_up_id=task_id,assigned_to=assignee,
    status=case when status in('detected','under_review')
      then 'action_planned' else status end
    where id=opp.id;
  return jsonb_build_object('existing',false,'follow_up_id',task_id);
end $$;
revoke all on function create_opportunity_task(uuid,uuid,uuid) from public, anon;
grant execute on function create_opportunity_task(uuid,uuid,uuid) to authenticated;
-- Rollback: drop function create_opportunity_task(uuid,uuid,uuid);
--           drop table market_opportunities; drop function guard_opportunity_change();
