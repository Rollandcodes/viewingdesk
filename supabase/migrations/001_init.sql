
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
