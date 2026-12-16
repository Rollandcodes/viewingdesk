-- Stage 3.2 team management, invitations & RBAC. Non-destructive, safe to re-run. Run after 008.
-- Rollback notes at the end. RLS is never disabled; no service-role use.
create extension if not exists pgcrypto;

-- Columns ---------------------------------------------------------------------
alter table members add column if not exists status text not null default 'active';
alter table members drop constraint if exists members_status_check;
alter table members add constraint members_status_check check(status in('active','suspended'));
alter table members add column if not exists last_active_at timestamptz;
alter table profiles add column if not exists avatar_url text;
alter table properties add column if not exists assigned_agent_id uuid;
alter table leads add column if not exists created_by uuid default auth.uid();
alter table properties add column if not exists created_by uuid default auth.uid();
alter table viewings add column if not exists created_by uuid default auth.uid();
alter table follow_ups add column if not exists created_by uuid default auth.uid();
alter table property_images add column if not exists created_by uuid default auth.uid();
alter table agency_invitations add column if not exists revoked_at timestamptz;
alter table agency_invitations add column if not exists resent_at timestamptz;
alter table agency_invitations add column if not exists resend_count int not null default 0;
alter table agency_invitations add column if not exists updated_at timestamptz not null default now();

-- Revoke older duplicate pending invitations (keeps newest) so the unique index can be created.
update agency_invitations i set revoked_at=now()
where i.accepted_at is null and i.revoked_at is null and i.expires_at>now()
  and exists(select 1 from agency_invitations j
    where j.agency_id=i.agency_id and lower(j.email)=lower(i.email)
      and j.accepted_at is null and j.revoked_at is null and j.expires_at>now()
      and (j.created_at>i.created_at or (j.created_at=i.created_at and j.id>i.id)));
create unique index if not exists invitations_one_pending_per_email
  on agency_invitations(agency_id,lower(email))
  where accepted_at is null and revoked_at is null;
create index if not exists leads_assigned_idx on leads(agency_id,assigned_agent_id);
create index if not exists properties_assigned_idx on properties(agency_id,assigned_agent_id);
create index if not exists viewings_agent_idx on viewings(agency_id,agent_id);
create index if not exists followups_assigned_idx on follow_ups(agency_id,assigned_agent_id);

-- Helpers ---------------------------------------------------------------------
-- Suspended members lose agency access everywhere is_member/has_role are used.
create or replace function is_member(a uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from members where agency_id=a and user_id=auth.uid() and status='active') $$;
create or replace function has_role(a uuid, roles text[]) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from members where agency_id=a and user_id=auth.uid() and status='active' and role=any(roles)) $$;
create or replace function member_role(a uuid) returns text language sql stable security definer set search_path=public as
$$ select role from members where agency_id=a and user_id=auth.uid() and status='active' $$;

-- Activity heartbeat: a user may only touch their own memberships.
create or replace function touch_member_activity() returns void language plpgsql security definer set search_path=public as
$$ begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  update members set last_active_at=now() where user_id=auth.uid() and status='active';
end $$;
revoke all on function touch_member_activity() from public;
grant execute on function touch_member_activity() to authenticated;

-- Privilege guard: no self-promotion, manager manages agents only, owner protected.
create or replace function guard_member_change() returns trigger language plpgsql security definer set search_path=public as $$
declare actor_role text;
begin
  if tg_op='DELETE' then
    if old.user_id=auth.uid() then raise exception 'you cannot remove yourself'; end if;
    if old.role='owner' then raise exception 'the agency owner cannot be removed'; end if;
    actor_role:=member_role(old.agency_id);
    if actor_role='manager' and old.role<>'agent' then raise exception 'managers can only remove agents'; end if;
    if actor_role not in('owner','manager') then raise exception 'not allowed to remove members'; end if;
    return old;
  end if;
  if new.role is distinct from old.role or new.status is distinct from old.status then
    if old.user_id=auth.uid() then raise exception 'you cannot change your own role or status'; end if;
    if old.role='owner' or new.role='owner' then raise exception 'ownership transfer is not supported'; end if;
    actor_role:=member_role(old.agency_id);
    if actor_role='manager' and (old.role<>'agent' or new.role<>'agent') then
      raise exception 'managers can only manage agents'; end if;
    if actor_role not in('owner','manager') then raise exception 'not allowed to change members'; end if;
  end if;
  return new;
end $$;
drop trigger if exists members_guard_update on members;
create trigger members_guard_update before update on members for each row execute function guard_member_change();
drop trigger if exists members_guard_delete on members;
create trigger members_guard_delete before delete on members for each row execute function guard_member_change();

-- Assignment guard: assignee must be an active member of the same agency.
create or replace function guard_assignment() returns trigger language plpgsql security definer set search_path=public as $$
declare assignee uuid;
begin
  assignee:=case tg_table_name when 'viewings' then new.agent_id else new.assigned_agent_id end;
  if assignee is not null and not exists(
    select 1 from members where agency_id=new.agency_id and user_id=assignee and status='active') then
    raise exception 'assignee is not an active member of this agency';
  end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['leads','properties','viewings','follow_ups'] loop
    execute format('drop trigger if exists %I on %I',t||'_assignment_guard',t);
    execute format('create trigger %I before insert or update on %I for each row execute function guard_assignment()',t||'_assignment_guard',t);
  end loop;
end $$;

-- Members RLS: directory readable by active members; writes owner/manager (trigger narrows).
drop policy if exists members_write on members;
drop policy if exists members_update on members;
create policy members_update on members for update
  using(has_role(agency_id,array['owner','manager']))
  with check(has_role(agency_id,array['owner','manager']));
drop policy if exists members_delete on members;
create policy members_delete on members for delete
  using(has_role(agency_id,array['owner','manager']));
-- No direct INSERT policy: members join via create_agency / accept_invitation RPCs only.

-- Invitations RLS: owner invites manager/agent; manager invites agents only.
drop policy if exists invitations_owner on agency_invitations;
drop policy if exists invitations_read on agency_invitations;
create policy invitations_read on agency_invitations for select
  using(has_role(agency_id,array['owner','manager']) or is_platform_admin());
drop policy if exists invitations_insert on agency_invitations;
create policy invitations_insert on agency_invitations for insert
  with check((member_role(agency_id)='owner' and role in('manager','agent'))
          or (member_role(agency_id)='manager' and role='agent'));
drop policy if exists invitations_update on agency_invitations;
create policy invitations_update on agency_invitations for update
  using(has_role(agency_id,array['owner','manager']))
  with check((member_role(agency_id)='owner' and role in('manager','agent'))
          or (member_role(agency_id)='manager' and role='agent'));
drop policy if exists invitations_delete on agency_invitations;
create policy invitations_delete on agency_invitations for delete
  using(has_role(agency_id,array['owner','manager']));

-- Accept invitation: revoked/expired/accepted tokens cannot be reused; email must match.
create or replace function accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path=public as $$
declare inv agency_invitations; my_email text; p profiles;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select email into my_email from auth.users where id=auth.uid();
  select * into inv from agency_invitations
    where token=invite_token and accepted_at is null and revoked_at is null and expires_at>now();
  if inv.id is null then raise exception 'invitation invalid, expired or revoked'; end if;
  if lower(inv.email)<>lower(coalesce(my_email,'')) then raise exception 'invitation email does not match your account'; end if;
  select * into p from profiles where id=auth.uid();
  insert into members(agency_id,user_id,role,display_name,email,status)
    values(inv.agency_id,auth.uid(),inv.role,coalesce(p.full_name,my_email),my_email,'active')
    on conflict(agency_id,user_id) do nothing;
  update agency_invitations set accepted_at=now(),updated_at=now() where id=inv.id;
  return inv.agency_id;
end $$;
revoke all on function accept_invitation(text) from public;
grant execute on function accept_invitation(text) to authenticated;

-- Operational records: owner/manager agency-wide; agent assigned/created only; agent cannot delete.
do $$ declare t text; mine text; begin
  foreach t in array array['leads','properties','follow_ups'] loop
    mine:='(assigned_agent_id=auth.uid() or created_by=auth.uid())';
    execute format('drop policy if exists %I on %I',t||'_all',t);
    execute format('drop policy if exists %I on %I',t||'_select',t);
    execute format('create policy %I on %I for select using(has_role(agency_id,array[''owner'',''manager'']) or (member_role(agency_id)=''agent'' and %s))',t||'_select',t,mine);
    execute format('drop policy if exists %I on %I',t||'_insert',t);
    execute format('create policy %I on %I for insert with check(has_role(agency_id,array[''owner'',''manager'']) or (member_role(agency_id)=''agent'' and %s and (assigned_agent_id is null or assigned_agent_id=auth.uid())))',t||'_insert',t,mine);
    execute format('drop policy if exists %I on %I',t||'_update',t);
    execute format('create policy %I on %I for update using(has_role(agency_id,array[''owner'',''manager'']) or (member_role(agency_id)=''agent'' and %s)) with check(has_role(agency_id,array[''owner'',''manager'']) or (member_role(agency_id)=''agent'' and %s and (assigned_agent_id is null or assigned_agent_id=auth.uid())))',t||'_update',t,mine,mine);
    execute format('drop policy if exists %I on %I',t||'_delete',t);
    execute format('create policy %I on %I for delete using(has_role(agency_id,array[''owner'',''manager'']))',t||'_delete',t);
  end loop;
end $$;
drop policy if exists viewings_all on viewings;
drop policy if exists viewings_select on viewings;
create policy viewings_select on viewings for select
  using(has_role(agency_id,array['owner','manager']) or (member_role(agency_id)='agent' and (agent_id=auth.uid() or created_by=auth.uid())));
drop policy if exists viewings_insert on viewings;
create policy viewings_insert on viewings for insert
  with check(has_role(agency_id,array['owner','manager']) or (member_role(agency_id)='agent' and (agent_id=auth.uid() or created_by=auth.uid()) and (agent_id is null or agent_id=auth.uid())));
drop policy if exists viewings_update on viewings;
create policy viewings_update on viewings for update
  using(has_role(agency_id,array['owner','manager']) or (member_role(agency_id)='agent' and (agent_id=auth.uid() or created_by=auth.uid())))
  with check(has_role(agency_id,array['owner','manager']) or (member_role(agency_id)='agent' and (agent_id=auth.uid() or created_by=auth.uid()) and (agent_id is null or agent_id=auth.uid())));
drop policy if exists viewings_delete on viewings;
create policy viewings_delete on viewings for delete using(has_role(agency_id,array['owner','manager']));

-- Conversations/messages/photos follow the linked lead/property assignment for agents.
drop policy if exists conversations_all on conversations;
drop policy if exists conversations_select on conversations;
create policy conversations_select on conversations for select
  using(has_role(agency_id,array['owner','manager']) or exists(
    select 1 from leads l where l.id=lead_id and l.agency_id=conversations.agency_id
      and (l.assigned_agent_id=auth.uid() or l.created_by=auth.uid())));
drop policy if exists conversations_write on conversations;
create policy conversations_write on conversations for all
  using(has_role(agency_id,array['owner','manager']) or exists(
    select 1 from leads l where l.id=lead_id and l.agency_id=conversations.agency_id
      and (l.assigned_agent_id=auth.uid() or l.created_by=auth.uid())))
  with check(has_role(agency_id,array['owner','manager']) or exists(
    select 1 from leads l where l.id=lead_id and l.agency_id=conversations.agency_id
      and (l.assigned_agent_id=auth.uid() or l.created_by=auth.uid())));
drop policy if exists messages_all on messages;
drop policy if exists messages_select on messages;
create policy messages_select on messages for select
  using(has_role(agency_id,array['owner','manager']) or sent_by=auth.uid() or exists(
    select 1 from conversations c join leads l on l.id=c.lead_id
    where c.id=conversation_id and c.agency_id=messages.agency_id
      and (l.assigned_agent_id=auth.uid() or l.created_by=auth.uid())));
drop policy if exists messages_write on messages;
create policy messages_write on messages for all
  using(has_role(agency_id,array['owner','manager']) or sent_by=auth.uid())
  with check(has_role(agency_id,array['owner','manager']) or sent_by=auth.uid());
drop policy if exists property_images_all on property_images;
drop policy if exists property_images_select on property_images;
create policy property_images_select on property_images for select
  using(has_role(agency_id,array['owner','manager']) or created_by=auth.uid() or exists(
    select 1 from properties p where p.id=property_id and p.agency_id=property_images.agency_id
      and (p.assigned_agent_id=auth.uid() or p.created_by=auth.uid())));
drop policy if exists property_images_write on property_images;
create policy property_images_write on property_images for all
  using(has_role(agency_id,array['owner','manager']) or created_by=auth.uid() or exists(
    select 1 from properties p where p.id=property_id and p.agency_id=property_images.agency_id
      and (p.assigned_agent_id=auth.uid() or p.created_by=auth.uid())))
  with check(has_role(agency_id,array['owner','manager']) or created_by=auth.uid() or exists(
    select 1 from properties p where p.id=property_id and p.agency_id=property_images.agency_id
      and (p.assigned_agent_id=auth.uid() or p.created_by=auth.uid())));

-- Billing/audit: owner writes billing; owner/manager read; members may append own audit rows.
drop policy if exists subscriptions_read on subscriptions;
create policy subscriptions_read on subscriptions for select
  using(has_role(agency_id,array['owner','manager']) or is_platform_admin());
drop policy if exists audit_insert on audit_logs;
create policy audit_insert on audit_logs for insert
  with check(agency_id is not null and is_member(agency_id) and actor=auth.uid());

-- Rollback: restore *_all is_member policies from 002, invitations_owner from 006,
-- members_write owner-only from 002, accept_invitation from 007, is_member/has_role
-- without status from 002; drop guard triggers/functions and the partial unique index.
-- Added columns are nullable/defaulted and can be left in place (no data loss).
