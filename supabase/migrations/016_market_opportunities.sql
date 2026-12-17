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

-- Guard: only owner/manager may assign, dismiss or resolve; agents managing
-- assigned work may move detected/under_review/action_planned/in_progress.
create or replace function guard_opportunity_change() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  new.updated_at=now();
  if has_role(new.agency_id,array['owner','manager']) then
    if new.status='resolved' and old.status<>'resolved' then new.resolved_at=now(); end if;
    if new.status='dismissed' and old.status<>'dismissed' then new.dismissed_at=now(); end if;
    return new;
  end if;
  if new.assigned_to is distinct from old.assigned_to then
    raise exception 'Only owner or manager can assign opportunities';
  end if;
  if new.status in('resolved','dismissed') and old.status<>new.status then
    raise exception 'Only owner or manager can resolve or dismiss opportunities';
  end if;
  if new.agency_id<>old.agency_id or new.dedupe_key<>old.dedupe_key then
    raise exception 'Opportunity identity is immutable';
  end if;
  return new;
end $$;
drop trigger if exists market_opps_guard on market_opportunities;
create trigger market_opps_guard before update on market_opportunities
  for each row execute function guard_opportunity_change();
-- Rollback: drop table market_opportunities; drop function guard_opportunity_change();
