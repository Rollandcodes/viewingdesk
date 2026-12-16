# Stage 3.6 — Notifications, Activity Centre & Workflow Alerts (16 Dec 2026)

Branch `stage36/notifications` from latest main (PR #6–#10 merged, migrations 001–009 live).
**No merge, no production deploy.**

## Implemented
- Bell with unread count + dropdown panel; full Notification centre tab (`/dashboard/notifications`):
  categories (enquiries/assignments/viewings/follow-ups/team), read/unread, mark one/all read,
  archive, relative + full agency-timezone timestamps, click-through to the relevant tab/record,
  empty/loading states, API pagination (limit/offset, max 100).
- Events (server-side only, from CRUD/enquiry/settings/invite-accept — never client claims):
  new enquiry (public form + manual), lead assigned/reassigned/status changed, viewing
  requested/proposed/confirmed/rescheduled/cancelled/completed/no-show, follow-up
  created/reassigned/completed, invitation created/accepted, member role changed,
  property status changed, agency settings changed.
- Role-aware recipients: owner/managers agency-wide; agents only when assigned/targeted;
  actor never self-notifies; suspended members excluded. Preferences per user/agency filter delivery.
- Reminders generated idempotently on notification fetch (dedupe key per record per agency-local day):
  unanswered enquiry >24h, viewing within 24h, follow-up due within 24h / overdue.
  Agency timezone used for day bucketing; instants compared in UTC. No cron infrastructure exists,
  so reminders materialise when a member loads the dashboard/notifications (30s polling refresh,
  focus/visibility refresh already in place). Supabase Realtime not added — polling is justified
  at pilot scale and avoids a new channel/RLS surface.
- Activity timeline: `activity_events` with actor + readable text, merged with derived timeline;
  agents scoped to records visible to them. Audit logs unchanged.
- Preferences in Settings (5 categories). External delivery honest: in-app only unless
  Resend configured; SMS/WhatsApp notifications not active and labelled as such.
- Notification/activity creation failures are swallowed — they never break the CRM action,
  and the app degrades gracefully before migration 010 (migration-pending message in UI).

## Migration 010 (founder must run before merge)
`supabase/migrations/010_notifications.sql` — non-destructive, re-runnable, rollback notes inside.
Extends existing `notifications` (category/entity/entity_id/actor_id/link_tab/dedupe_key/archived_at),
unique dedupe index, `notification_preferences` + `activity_events` tables with RLS,
recipient-only notification read/update/delete, insert only by active same-agency member as
themselves to an active same-agency member, invitation-accept notifications/activity.

## Evidence
- `npm test` 78/78 pass (8 new: recipients/RBAC, dedupe/preferences, read/archive, reminders+tz,
  activity scoping, delivery honesty, migration RLS, server/UI wiring).
- `npx tsc --noEmit` clean; `npm run build` succeeds incl. `/api/notifications`.

## Outstanding / honest blockers
- Founder runs migration 010, then signed-in preview test: enquiry → bell unread → open record;
  assign lead → agent notified, other agent not; viewing/follow-up reminders; preferences off/on;
  cross-agency notification access rejected. Not live-verified yet.
- VD-01 database-level Agency A/B isolation still outstanding — not claimed resolved.
  D1–D5 remain fixed in production (PR #5); this stage does not regress them (full suite passes).
- No scheduled-job infrastructure: reminders are generated on dashboard load, not pushed at exact times.
