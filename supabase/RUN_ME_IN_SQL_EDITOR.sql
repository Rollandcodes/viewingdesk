
create extension if not exists pgcrypto;
create table agencies(id uuid primary key default gen_random_uuid(),name text not null,slug text unique not null,qr_token text unique not null default encode(gen_random_bytes(12),'hex'),created_at timestamptz default now());
create table members(agency_id uuid references agencies(id) on delete cascade,user_id uuid not null,role text check(role in('owner','agent')),primary key(agency_id,user_id));
create table leads(id uuid primary key default gen_random_uuid(),agency_id uuid references agencies(id) on delete cascade,name text,phone text,area text,budget numeric,move_in date,language text check(language in('en','tr','ru','el')),source text,score int,score_reasons jsonb,status text default 'new' check(status in('new','contacted','viewing_booked','closed')),consent_at timestamptz,created_at timestamptz default now());
create table properties(id uuid primary key default gen_random_uuid(),agency_id uuid references agencies(id) on delete cascade,area text,rent numeric,bedrooms int,available boolean default true);
create table viewings(id uuid primary key default gen_random_uuid(),agency_id uuid references agencies(id) on delete cascade,lead_id uuid references leads(id),property_id uuid references properties(id),agent_id uuid,time_utc timestamptz,status text check(status in('requested','confirmed','completed','no-show','cancelled')));
create unique index no_double_agent on viewings(agent_id,time_utc) where status in('requested','confirmed');
create unique index no_double_property on viewings(property_id,time_utc) where status in('requested','confirmed');
create table follow_ups(id uuid primary key default gen_random_uuid(),agency_id uuid references agencies(id) on delete cascade,lead_id uuid references leads(id),due_utc timestamptz,message text,sent_at timestamptz);
create table activity_log(id uuid primary key default gen_random_uuid(),agency_id uuid references agencies(id) on delete cascade,actor uuid,action text,entity text,created_at timestamptz default now());
alter table agencies enable row level security; alter table members enable row level security; alter table leads enable row level security; alter table properties enable row level security; alter table viewings enable row level security; alter table follow_ups enable row level security; alter table activity_log enable row level security;
create or replace function is_member(a uuid) returns boolean language sql security definer as $$ select exists(select 1 from members where agency_id=a and user_id=auth.uid()) $$;
create policy agency_read on agencies for select using(is_member(id));
create policy members_read on members for select using(is_member(agency_id));
create policy leads_all on leads for all using(is_member(agency_id)) with check(is_member(agency_id));
create policy properties_all on properties for all using(is_member(agency_id)) with check(is_member(agency_id));
create policy viewings_all on viewings for all using(is_member(agency_id)) with check(is_member(agency_id));
create policy followups_all on follow_ups for all using(is_member(agency_id)) with check(is_member(agency_id));
create policy activity_read on activity_log for select using(is_member(agency_id));
-- sample (labelled sample)
insert into agencies(name,slug) values('Sample Agency (sample)','sample-agency') on conflict do nothing;
-- ViewingDesk Phase 1: expanded multi-tenant schema + RLS.
-- Run after 001_init.sql. Idempotent where practical. No secrets in this file.
create extension if not exists pgcrypto;

-- Extend existing tables -------------------------------------------------------
alter table agencies add column if not exists owner_id uuid;
alter table agencies add column if not exists default_language text not null default 'en' check(default_language in('en','tr','ru','el'));
alter table agencies add column if not exists timezone text not null default 'Asia/Nicosia';
alter table agencies add column if not exists updated_at timestamptz not null default now();
alter table agencies add column if not exists deleted_at timestamptz;

alter table members drop constraint if exists members_role_check;
alter table members add constraint members_role_check check(role in('owner','manager','agent'));
alter table members add column if not exists created_at timestamptz not null default now();

alter table leads add column if not exists email text;
alter table leads add column if not exists property_id uuid;
alter table leads add column if not exists assigned_agent_id uuid;
alter table leads add column if not exists preferred_contact text check(preferred_contact in('whatsapp','phone','email'));
alter table leads add column if not exists intent text check(intent in('rent','buy'));
alter table leads add column if not exists bedrooms int;
alter table leads add column if not exists preferred_viewing_time timestamptz;
alter table leads add column if not exists notes text;
alter table leads add column if not exists priority text check(priority in('high','medium','needs_information'));
alter table leads add column if not exists updated_at timestamptz not null default now();
alter table leads add column if not exists deleted_at timestamptz;

alter table properties add column if not exists title text not null default 'Untitled property';
alter table properties add column if not exists description text;
alter table properties add column if not exists listing_type text not null default 'rent' check(listing_type in('rent','sale'));
alter table properties add column if not exists property_type text;
alter table properties add column if not exists status text not null default 'draft' check(status in('draft','published','archived'));
alter table properties add column if not exists created_at timestamptz not null default now();
alter table properties add column if not exists updated_at timestamptz not null default now();
alter table properties add column if not exists deleted_at timestamptz;

alter table viewings drop constraint if exists viewings_status_check;
alter table viewings add constraint viewings_status_check check(status in('requested','pending_confirmation','confirmed','completed','cancelled','rescheduled','no-show'));
alter table viewings add column if not exists notes text;
alter table viewings add column if not exists created_at timestamptz not null default now();
alter table viewings add column if not exists updated_at timestamptz not null default now();
drop index if exists no_double_agent; drop index if exists no_double_property;
create unique index if not exists no_double_agent on viewings(agent_id,time_utc) where status in('requested','pending_confirmation','confirmed','rescheduled') and agent_id is not null;
create unique index if not exists no_double_property on viewings(property_id,time_utc) where status in('requested','pending_confirmation','confirmed','rescheduled') and property_id is not null;

-- New tables -------------------------------------------------------------------
create table if not exists profiles(
  id uuid primary key, email text, full_name text,
  is_platform_admin boolean not null default false,
  preferred_language text not null default 'en' check(preferred_language in('en','tr','ru','el')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists property_images(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade, storage_path text not null,
  alt_text text, sort_order int not null default 0, created_at timestamptz not null default now());
create table if not exists lead_events(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade, actor uuid, event_type text not null,
  detail jsonb not null default '{}', created_at timestamptz not null default now());
create table if not exists conversations(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade, channel text not null default 'whatsapp_manual'
    check(channel in('whatsapp_manual','whatsapp_api','email','form')),
  status text not null default 'open' check(status in('open','human_handover','closed')),
  last_message_at timestamptz, created_at timestamptz not null default now());
create table if not exists messages(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  direction text not null check(direction in('inbound','outbound')), body text not null, language text check(language in('en','tr','ru','el')),
  delivery text not null default 'manual_link' check(delivery in('manual_link','api_sent','api_delivered','email_sent','draft')),
  sent_by uuid, created_at timestamptz not null default now());
create table if not exists agent_availability(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  agent_id uuid not null, weekday int not null check(weekday between 0 and 6),
  starts_at time not null, ends_at time not null, timezone text not null default 'Asia/Nicosia',
  check(ends_at>starts_at));
create table if not exists notifications(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  user_id uuid, kind text not null, title text not null, body text, read_at timestamptz,
  created_at timestamptz not null default now());
create table if not exists consents(
  id uuid primary key default gen_random_uuid(), agency_id uuid references agencies(id) on delete cascade,
  lead_id uuid references leads(id) on delete cascade, purpose text not null, granted boolean not null,
  policy_version text, recorded_at timestamptz not null default now());
create table if not exists subscriptions(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  plan text not null check(plan in('starter','growth','onboarding')),
  status text not null default 'trial' check(status in('trial','active','past_due','cancelled','manual_invoice')),
  provider text, provider_customer_id text, current_period_end timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists invoices(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  subscription_id uuid references subscriptions(id), amount_eur numeric not null, status text not null default 'draft'
    check(status in('draft','sent','paid','void')), issued_at timestamptz, paid_at timestamptz);
create table if not exists integrations(
  id uuid primary key default gen_random_uuid(), agency_id uuid not null references agencies(id) on delete cascade,
  kind text not null, status text not null default 'not_configured', config jsonb not null default '{}',
  created_at timestamptz not null default now(), unique(agency_id,kind));
create table if not exists audit_logs(
  id uuid primary key default gen_random_uuid(), agency_id uuid references agencies(id) on delete cascade,
  actor uuid, action text not null, entity text, entity_id uuid, detail jsonb not null default '{}',
  created_at timestamptz not null default now());

create index if not exists leads_agency_status_idx on leads(agency_id,status,created_at desc);
create index if not exists leads_agency_score_idx on leads(agency_id,score desc);
create index if not exists properties_agency_status_idx on properties(agency_id,status);
create index if not exists viewings_agency_time_idx on viewings(agency_id,time_utc);
create index if not exists followups_due_idx on follow_ups(agency_id,due_utc) where sent_at is null;
create index if not exists messages_conversation_idx on messages(conversation_id,created_at);
create index if not exists notifications_agency_idx on notifications(agency_id,created_at desc);

-- Helpers (security definer, fixed search_path) --------------------------------
create or replace function is_member(a uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from members where agency_id=a and user_id=auth.uid()) $$;
create or replace function has_role(a uuid, roles text[]) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from members where agency_id=a and user_id=auth.uid() and role=any(roles)) $$;
create or replace function is_platform_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and is_platform_admin) $$;

-- Auth -> profile trigger
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,email) values(new.id,new.email) on conflict(id) do update set email=excluded.email; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Agency creation RPC: authenticated user becomes owner atomically
create or replace function create_agency(agency_name text, agency_slug text)
returns agencies language plpgsql security definer set search_path=public as $$
declare a agencies;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  insert into agencies(name,slug,owner_id) values(agency_name,agency_slug,auth.uid()) returning * into a;
  insert into members(agency_id,user_id,role) values(a.id,auth.uid(),'owner');
  insert into subscriptions(agency_id,plan,status) values(a.id,'starter','trial');
  insert into audit_logs(agency_id,actor,action,entity,entity_id) values(a.id,auth.uid(),'agency.created','agencies',a.id);
  return a;
end $$;
revoke all on function create_agency(text,text) from public;
grant execute on function create_agency(text,text) to authenticated;

-- RLS ---------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['profiles','property_images','lead_events','conversations','messages','agent_availability','notifications','consents','subscriptions','invoices','integrations','audit_logs']
  loop execute format('alter table %I enable row level security',t); end loop;
end $$;

drop policy if exists profiles_self on profiles;
create policy profiles_self on profiles for all using(id=auth.uid() or is_platform_admin()) with check(id=auth.uid());
drop policy if exists agency_read on agencies;
create policy agency_read on agencies for select using(is_member(id) or is_platform_admin());
drop policy if exists agency_update on agencies;
create policy agency_update on agencies for update using(has_role(id,array['owner','manager'])) with check(has_role(id,array['owner','manager']));
drop policy if exists members_read on members;
create policy members_read on members for select using(is_member(agency_id) or is_platform_admin());
drop policy if exists members_write on members;
create policy members_write on members for all using(has_role(agency_id,array['owner'])) with check(has_role(agency_id,array['owner']));

-- Agency-scoped CRUD for member-writable tables
do $$ declare t text; begin
  foreach t in array array['leads','properties','viewings','follow_ups','property_images','lead_events','conversations','messages','agent_availability']
  loop
    execute format('drop policy if exists %I on %I',t||'_all',t);
    execute format('create policy %I on %I for all using(is_member(agency_id)) with check(is_member(agency_id))',t||'_all',t);
  end loop;
end $$;
drop policy if exists notifications_all on notifications;
create policy notifications_all on notifications for all using(is_member(agency_id)) with check(is_member(agency_id));
drop policy if exists consents_all on consents;
create policy consents_all on consents for all using(agency_id is not null and is_member(agency_id)) with check(agency_id is not null and is_member(agency_id));
drop policy if exists subscriptions_read on subscriptions;
create policy subscriptions_read on subscriptions for select using(is_member(agency_id) or is_platform_admin());
drop policy if exists subscriptions_write on subscriptions;
create policy subscriptions_write on subscriptions for all using(has_role(agency_id,array['owner'])) with check(has_role(agency_id,array['owner']));
drop policy if exists invoices_read on invoices;
create policy invoices_read on invoices for select using(is_member(agency_id) or is_platform_admin());
drop policy if exists integrations_all on integrations;
create policy integrations_all on integrations for all using(has_role(agency_id,array['owner','manager'])) with check(has_role(agency_id,array['owner','manager']));
drop policy if exists audit_read on audit_logs;
create policy audit_read on audit_logs for select using((agency_id is not null and has_role(agency_id,array['owner','manager'])) or is_platform_admin());
drop policy if exists activity_read on activity_log;
create policy activity_read on activity_log for select using(is_member(agency_id));

-- ===== 004_schema_consistency.sql =====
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
