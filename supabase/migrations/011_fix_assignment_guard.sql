-- Fix: record "new" has no field "agent_id" on property creation.
-- Migration 009 guard_assignment() used:
--   case tg_table_name when 'viewings' then new.agent_id else new.assigned_agent_id end
-- PL/pgSQL resolves every field reference in that expression against the
-- trigger row type, so inserts into leads/properties/follow_ups (which have
-- assigned_agent_id, not agent_id) fail before the CASE can branch.
-- Read fields via to_jsonb(new) so missing keys return null instead.
-- Non-destructive, safe to re-run. Run after 010. RLS unchanged.
create or replace function guard_assignment() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  row_json jsonb := to_jsonb(new);
  assignee uuid;
begin
  if tg_table_name = 'viewings' then
    assignee := nullif(row_json->>'agent_id','')::uuid;
  else
    assignee := nullif(row_json->>'assigned_agent_id','')::uuid;
  end if;
  if assignee is not null and not exists(
    select 1 from members
    where agency_id = (row_json->>'agency_id')::uuid
      and user_id = assignee and status = 'active') then
    raise exception 'assignee is not an active member of this agency';
  end if;
  return new;
end $$;

-- Re-attach idempotently to every assignment-bearing table.
do $$ declare t text; begin
  foreach t in array array['leads','properties','viewings','follow_ups'] loop
    execute format('drop trigger if exists %I on %I', t||'_assignment_guard', t);
    execute format(
      'create trigger %I before insert or update on %I for each row execute function guard_assignment()',
      t||'_assignment_guard', t);
  end loop;
end $$;

-- Rollback: re-run the guard_assignment() definition from 009 (not recommended:
-- it reintroduces the property-creation failure). No columns/data changed.
