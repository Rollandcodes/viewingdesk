-- Stage 3.6 notifications, activity centre & workflow alerts.
-- Non-destructive, safe to re-run. Run after 009. RLS never disabled.
-- Existing notifications table (002) gains recipient-scoped fields; user_id is the recipient.
alter table notifications add column if not exists category text not null default 'enquiries';
alter table notifications add column if not exists entity text;
alter table notifications add column if not exists entity_id uuid;
alter table notifications add column if not exists actor_id uuid;
alter table notifications add column if not exists link_tab text not null default 'overview';
alter table notifications add column if not exists dedupe_key text;
alter table notifications add column if not exists archived_at timestamptz;
alter table notifications drop constraint if exists notifications_category_check;
alter table notifications add constraint notifications_category_check
  check(category in('enquiries','assignments','viewings','follow_ups','team'));
create unique index if not exists notifications_dedupe_idx
  on notifications(agency_id,user_id,dedupe_key) where dedupe_key is not null;
create index if not exists notifications_recipient_idx
  on notifications(agency_id,user_id,archived_at,read_at,created_at desc);

create table if not exists notification_preferences(
  agency_id uuid not null references agencies(id) on delete cascade,
  user_id uuid not null,
  enquiries boolean not null default true,
  assignments boolean not null default true,
  viewings boolean not null default true,
  follow_ups boolean not null default true,
  team boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key(agency_id,user_id));
alter table notification_preferences enable row level security;
drop policy if exists notif_prefs_own on notification_preferences;
create policy notif_prefs_own on notification_preferences for all
  using(user_id=auth.uid() and is_member(agency_id))
  with check(user_id=auth.uid() and is_member(agency_id));

create table if not exists activity_events(
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  actor uuid, action text not null, entity text, entity_id uuid,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now());
alter table activity_events enable row level security;
create index if not exists activity_events_agency_idx on activity_events(agency_id,created_at desc);
drop policy if exists activity_events_read on activity_events;
-- Members read their agency activity; the API/UI further scopes agents to assigned records.
create policy activity_events_read on activity_events for select using(is_member(agency_id));
drop policy if exists activity_events_insert on activity_events;
create policy activity_events_insert on activity_events for insert
  with check(is_member(agency_id) and (actor=auth.uid() or actor is null));

-- Notifications: recipient-only read/update; insert only by an active member of the
-- same agency, as themselves (actor), to an active member of that agency.
-- Service-role inserts (public enquiry route) bypass RLS server-side only.
drop policy if exists notifications_all on notifications;
drop policy if exists notifications_read on notifications;
create policy notifications_read on notifications for select
  using(user_id=auth.uid() and is_member(agency_id));
drop policy if exists notifications_insert on notifications;
create policy notifications_insert on notifications for insert
  with check(is_member(agency_id) and actor_id=auth.uid()
    and exists(select 1 from members m where m.agency_id=notifications.agency_id
      and m.user_id=notifications.user_id and m.status='active'));
drop policy if exists notifications_update on notifications;
create policy notifications_update on notifications for update
  using(user_id=auth.uid() and is_member(agency_id))
  with check(user_id=auth.uid() and is_member(agency_id));
drop policy if exists notifications_delete on notifications;
create policy notifications_delete on notifications for delete
  using(user_id=auth.uid() and is_member(agency_id));

-- Invitation acceptance notifies owner/managers and records activity (single-use kept from 009).
create or replace function accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path=public as $$
declare inv agency_invitations; my_email text; p profiles; m record;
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
  begin
    insert into activity_events(agency_id,actor,action,entity,entity_id,detail)
      values(inv.agency_id,auth.uid(),'invitation.accepted','agency_invitations',inv.id,
        jsonb_build_object('text',coalesce(p.full_name,my_email)||' accepted their invitation'));
    for m in select user_id from members where agency_id=inv.agency_id and status='active'
      and role in('owner','manager') and user_id<>auth.uid() loop
      insert into notifications(agency_id,user_id,kind,category,title,body,entity,entity_id,actor_id,link_tab,dedupe_key)
        values(inv.agency_id,m.user_id,'invitation.accepted','team','Invitation accepted',
          coalesce(p.full_name,my_email)||' joined the agency as '||inv.role||'.',
          'agency_invitations',inv.id,auth.uid(),'team','invite-accepted:'||inv.id||':'||m.user_id)
        on conflict do nothing;
    end loop;
  exception when others then null; -- notification failure never blocks joining
  end;
  return inv.agency_id;
end $$;
revoke all on function accept_invitation(text) from public;
grant execute on function accept_invitation(text) to authenticated;

-- Rollback: restore notifications_all is_member policy from 002 and accept_invitation
-- from 009; drop notification_preferences/activity_events and dedupe index.
-- Added columns are nullable/defaulted and can be left in place (no data loss).
