-- READ-ONLY diagnostics. Paste into the Supabase SQL Editor and send me the results. Changes nothing.
-- 1) Does follow_ups exist, and what are its real columns?
select table_schema, table_name, column_name, data_type from information_schema.columns where table_name='follow_ups' order by ordinal_position;
-- 2) Which public tables have no created_at?
select t.table_name from information_schema.tables t
where t.table_schema='public' and t.table_type='BASE TABLE'
  and not exists(select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=t.table_name and c.column_name='created_at');
-- 3) Is RLS enabled on every public table?
select relname as table, relrowsecurity as rls_enabled from pg_class where relnamespace='public'::regnamespace and relkind='r' order by relname;
-- 4) Policies in force
select tablename, policyname, cmd from pg_policies where schemaname='public' order by tablename, policyname;
-- 5) What role values are allowed in members, and which migrations ran?
select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.members'::regclass and contype='c';
select column_name from information_schema.columns where table_name='agencies' and column_name in ('market','currency','operating_hours');
-- 6) Storage buckets (property photos, logos, avatars)
select id, name, public from storage.buckets;
