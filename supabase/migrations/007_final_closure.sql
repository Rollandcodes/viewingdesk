-- Stage 2.5 final closure. Non-destructive, safe to re-run. Run after 006.
-- D1: market-aware agency creation (markets stay distinct). D5: human member names.
alter table members add column if not exists display_name text;
alter table members add column if not exists email text;
update members m set email=coalesce(m.email,p.email),
  display_name=coalesce(m.display_name,p.full_name,p.email)
  from profiles p where p.id=m.user_id and (m.email is null or m.display_name is null);

create or replace function create_agency(agency_name text, agency_slug text, agency_market text)
returns agencies language plpgsql security definer set search_path=public as $$
declare a agencies; p profiles;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if agency_market not in ('northern_cyprus','republic_of_cyprus') then
    raise exception 'market must be northern_cyprus or republic_of_cyprus'; end if;
  insert into agencies(name,slug,owner_id,market,timezone,currency)
    values(agency_name,agency_slug,auth.uid(),agency_market,
      case agency_market when 'northern_cyprus' then 'Asia/Famagusta' else 'Asia/Nicosia' end,'EUR')
    returning * into a;
  select * into p from profiles where id=auth.uid();
  insert into members(agency_id,user_id,role,display_name,email)
    values(a.id,auth.uid(),'owner',coalesce(p.full_name,p.email),p.email);
  insert into subscriptions(agency_id,plan,status) values(a.id,'starter','trial');
  insert into audit_logs(agency_id,actor,action,entity,entity_id) values(a.id,auth.uid(),'agency.created','agencies',a.id);
  return a;
end $$;
revoke all on function create_agency(text,text,text) from public;
grant execute on function create_agency(text,text,text) to authenticated;

-- Co-members may read each other's profile name/email (same agency only).
drop policy if exists profiles_co_member_read on profiles;
create policy profiles_co_member_read on profiles for select
  using(id=auth.uid() or is_platform_admin() or exists(
    select 1 from members mine join members theirs on theirs.agency_id=mine.agency_id
    where mine.user_id=auth.uid() and theirs.user_id=profiles.id));

-- Invitation acceptance: email match enforced; never downgrade an existing member.
create or replace function accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path=public as $$
declare inv agency_invitations; my_email text; p profiles;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  select email into my_email from auth.users where id=auth.uid();
  select * into inv from agency_invitations where token=invite_token and accepted_at is null and expires_at>now();
  if inv.id is null then raise exception 'invitation invalid or expired'; end if;
  if lower(inv.email)<>lower(coalesce(my_email,'')) then raise exception 'invitation email does not match your account'; end if;
  select * into p from profiles where id=auth.uid();
  insert into members(agency_id,user_id,role,display_name,email)
    values(inv.agency_id,auth.uid(),inv.role,coalesce(p.full_name,my_email),my_email)
    on conflict(agency_id,user_id) do nothing;
  update agency_invitations set accepted_at=now() where id=inv.id;
  return inv.agency_id;
end $$;
revoke all on function accept_invitation(text) from public;
grant execute on function accept_invitation(text) to authenticated;
-- Rollback: drop function create_agency(text,text,text); drop policy
-- profiles_co_member_read on profiles; members.display_name/email are nullable
-- and can be left in place (no data loss). RLS is never disabled.
