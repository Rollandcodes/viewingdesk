-- Stage 2.5 pilot readiness. Non-destructive, safe to re-run. Run after 005.
alter table properties add column if not exists price numeric;
alter table properties drop constraint if exists properties_status_check;
alter table properties add constraint properties_status_check check(status in('draft','published','available','reserved','rented','sold','unavailable','archived'));
alter table leads drop constraint if exists leads_intent_check;
alter table leads add constraint leads_intent_check check(intent is null or intent in('rent','buy','general'));
alter table viewings drop constraint if exists viewings_status_check;
alter table viewings add constraint viewings_status_check check(status in('requested','proposed','pending_confirmation','confirmed','completed','cancelled','rescheduled','no-show'));
alter table follow_ups add column if not exists assigned_agent_id uuid;
alter table follow_ups add column if not exists completed_at timestamptz;
create table if not exists agency_invitations(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  email text not null, role text not null default 'agent' check(role in('manager','agent')),
  token text not null unique default encode(gen_random_bytes(24),'hex'),
  invited_by uuid, accepted_at timestamptz, expires_at timestamptz not null default now()+interval '14 days',
  created_at timestamptz not null default now());
alter table agency_invitations enable row level security;
drop policy if exists invitations_owner on agency_invitations;
create policy invitations_owner on agency_invitations for all
  using(has_role(agency_id,array['owner','manager'])) with check(has_role(agency_id,array['owner','manager']));
-- Accept invitation: signed-in user whose email matches becomes a member.
create or replace function accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path=public as $$
declare inv agency_invitations; my_email text;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select email into my_email from auth.users where id=auth.uid();
  select * into inv from agency_invitations where token=invite_token and accepted_at is null and expires_at>now();
  if inv.id is null then raise exception 'invitation invalid or expired'; end if;
  if lower(inv.email)<>lower(coalesce(my_email,'')) then raise exception 'invitation email does not match your account'; end if;
  insert into members(agency_id,user_id,role) values(inv.agency_id,auth.uid(),inv.role)
    on conflict(agency_id,user_id) do update set role=excluded.role;
  update agency_invitations set accepted_at=now() where id=inv.id;
  return inv.agency_id;
end $$;
revoke all on function accept_invitation(text) from public;
grant execute on function accept_invitation(text) to authenticated;
