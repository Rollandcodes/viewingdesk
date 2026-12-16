-- ViewingDesk 2.0, Stage 1: schema consistency. Run after 003.
-- NON-DESTRUCTIVE: only adds missing columns/indexes. No drops, no deletes, no data rewrites. Safe to re-run.
-- Cause of "column follow_ups.created_at does not exist": the generic CRUD list route orders every resource by
-- created_at, but follow_ups was created in 001 without that column and no later migration added it.
alter table follow_ups add column if not exists created_at timestamptz not null default now();
-- Same gap in three other tables (not queried by the CRUD route today, fixed so they cannot cause the same error later):
alter table agent_availability add column if not exists created_at timestamptz not null default now();
alter table consents add column if not exists created_at timestamptz not null default now();
alter table invoices add column if not exists created_at timestamptz not null default now();
create index if not exists followups_agency_created_idx on follow_ups(agency_id,created_at desc);
-- Existing rows receive the time this migration runs (true creation time is unknown). RLS is unchanged.
