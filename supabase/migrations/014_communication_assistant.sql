-- Stage 4.5 communication workspace: internal notes, honest delivery states,
-- optional property/viewing links, AI-draft flag. Non-destructive, re-runnable.
-- Existing messages/RLS policies are preserved; only check constraints widen.
alter table messages add column if not exists property_id uuid references properties(id) on delete set null;
alter table messages add column if not exists viewing_id uuid references viewings(id) on delete set null;
alter table messages add column if not exists ai_generated boolean not null default false;
alter table messages add column if not exists approved_at timestamptz;
alter table conversations drop constraint if exists conversations_channel_check;
alter table conversations add constraint conversations_channel_check
  check(channel in('whatsapp_manual','whatsapp_api','email','form','internal'));
alter table messages drop constraint if exists messages_direction_check;
alter table messages add constraint messages_direction_check
  check(direction in('inbound','outbound','internal'));
alter table messages drop constraint if exists messages_delivery_check;
alter table messages add constraint messages_delivery_check
  check(delivery in('manual_link','api_sent','api_delivered','email_sent','draft','internal_note','recorded_sent','failed'));
create index if not exists messages_agency_created_idx on messages(agency_id,created_at desc);
-- Rollback: drop the added columns and restore the 002 check constraints.
