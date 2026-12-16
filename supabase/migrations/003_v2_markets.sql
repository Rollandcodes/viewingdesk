-- ViewingDesk 2.0: both Cyprus markets, configurable per agency. Run after 002.
alter table agencies add column if not exists market text not null default 'northern_cyprus' check(market in('republic_of_cyprus','northern_cyprus','other'));
alter table agencies add column if not exists location text;
alter table agencies add column if not exists address text;
alter table agencies add column if not exists phone text;
alter table agencies add column if not exists currency text not null default 'EUR';
alter table agencies add column if not exists operating_hours jsonb not null default '{}';
alter table properties add column if not exists bathrooms int;
alter table properties add column if not exists currency text not null default 'EUR';
alter table leads add column if not exists market text check(market in('republic_of_cyprus','northern_cyprus','other'));
-- RLS unchanged: existing agency policies cover new columns. Never disable RLS.
