-- Stage 4.4 saved property candidates + agent feedback. Non-destructive, re-runnable.
create table if not exists lead_property_candidates(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  feedback text not null default 'candidate'
    check(feedback in ('candidate','relevant','not_suitable','shared','rejected','more_info')),
  shared_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(lead_id,property_id)
);
create index if not exists lead_property_candidates_agency_idx on lead_property_candidates(agency_id,lead_id);
alter table lead_property_candidates enable row level security;
drop policy if exists candidates_read on lead_property_candidates;
create policy candidates_read on lead_property_candidates for select using(is_member(agency_id));
drop policy if exists candidates_insert on lead_property_candidates;
create policy candidates_insert on lead_property_candidates for insert
  with check(is_member(agency_id) and (created_by=auth.uid() or created_by is null)
    and exists(select 1 from leads l where l.id=lead_id and l.agency_id=agency_id)
    and exists(select 1 from properties p where p.id=property_id and p.agency_id=agency_id));
drop policy if exists candidates_update on lead_property_candidates;
create policy candidates_update on lead_property_candidates for update
  using(is_member(agency_id))
  with check(is_member(agency_id)
    and exists(select 1 from leads l where l.id=lead_id and l.agency_id=agency_id)
    and exists(select 1 from properties p where p.id=property_id and p.agency_id=agency_id));
drop policy if exists candidates_delete on lead_property_candidates;
create policy candidates_delete on lead_property_candidates for delete using(is_member(agency_id));
-- Rollback: drop table lead_property_candidates; (removes saved candidates only)
