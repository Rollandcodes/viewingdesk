-- Stage 3.1 agency settings. Non-destructive, safe to re-run. Run after 007.
-- 007 added members.display_name/email only; profile fields below were missing.
alter table agencies add column if not exists logo_url text;
alter table agencies add column if not exists description text;
alter table agencies add column if not exists contact_email text;
alter table agencies add column if not exists website text;
alter table agencies add column if not exists supported_languages text[] not null default array['en'];
-- Constraints (drop first so re-runs stay safe).
alter table agencies drop constraint if exists agencies_description_len;
alter table agencies add constraint agencies_description_len check(description is null or char_length(description)<=1000);
alter table agencies drop constraint if exists agencies_contact_email_fmt;
alter table agencies add constraint agencies_contact_email_fmt check(contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table agencies drop constraint if exists agencies_website_fmt;
alter table agencies add constraint agencies_website_fmt check(website is null or website ~ '^https?://');
alter table agencies drop constraint if exists agencies_logo_url_fmt;
alter table agencies add constraint agencies_logo_url_fmt check(logo_url is null or logo_url ~ '^https?://');
alter table agencies drop constraint if exists agencies_supported_languages_valid;
alter table agencies add constraint agencies_supported_languages_valid
  check(cardinality(supported_languages)>=1 and supported_languages <@ array['en','tr','ru','el']);
alter table agencies drop constraint if exists agencies_currency_valid;
alter table agencies add constraint agencies_currency_valid check(currency in ('EUR','TRY','GBP','USD'));
alter table agencies drop constraint if exists agencies_timezone_valid;
alter table agencies add constraint agencies_timezone_valid check(timezone in ('Asia/Famagusta','Asia/Nicosia'));
-- RLS unchanged: agency_read (members) + agency_update (owner/manager) from 002
-- already govern these columns. No policy is weakened or recreated here.
-- Rollback: drop the constraints above; columns are nullable/defaulted and can
-- be left in place with no data loss.
