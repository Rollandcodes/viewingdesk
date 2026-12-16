# ViewingDesk Stage 3.1 — Agency settings (16 Dec 2026)

Branch `stage31/agency-settings`, PR preview only. No production deploy.

## Migration 007 inspection
007 added only `members.display_name` + `members.email`, replaced
`create_agency(name,slug,market)` (market validated northern/republic,
timezone Asia/Famagusta vs Asia/Nicosia), added co-member profile read
policy, and hardened `accept_invitation` (email match, no downgrade).
It did NOT add agency profile fields. Existing agency columns before 008:
name, slug, owner_id, default_language, timezone, market, location,
address, phone, currency, operating_hours, updated_at, deleted_at.
RLS: `agency_read` members/platform-admin; `agency_update` owner/manager
(002) — already governs settings writes, unchanged.

## Migration 008 (founder must run before merge)
`supabase/migrations/008_agency_settings.sql` — non-destructive, re-runnable:
adds `logo_url`, `description` (<=1000), `contact_email` (format check),
`website`/`logo_url` (http(s) check), `supported_languages text[]`
default {en}, subset of en/tr/ru/el, at least one; currency EUR/TRY/GBP/USD;
timezone Asia/Famagusta/Asia/Nicosia. No RLS change. Rollback notes inside.
App degrades gracefully pre-008: /api/me falls back to basic fields and
flags `settingsMigrationPending`; save shows a run-008 message.

## Settings experience
Dashboard → Settings: Profile (name, location, address, website,
description, logo URL + preview + upload via existing agency-scoped
property-photos bucket), Contact (email, phone with market prefix hint,
read-only public enquiry URL, operating hours), Market & regional
(operating market north/south distinct — changing it resets timezone/
currency defaults, phone prefix shown; currency, timezone, default
language, supported-language checkboxes). Save/Cancel, field validation
errors, saving state, success feedback, unsaved-changes pill +
beforeunload + tab-switch confirm, owner/manager-only editing (agents
read-only), subscription summary retained. Slug shown, not editable here
(enquiry link stability).

## Verification
- npm test 41/41 (5 new: north/south validation, rejection cases,
  round-trip, migration 008 shape/no-RLS-weakening, UI/API wiring)
- npx tsc --noEmit clean; npm run build succeeds (15 routes)
- NOT live-verified: signed-in save/refresh persistence, agent read-only,
  cross-agency settings access, logo upload, mobile — needs founder to
  run 008, open PR preview signed in, save, refresh, screenshot.
  RLS agency_update owner/manager + agency_read member-only is the
  database evidence available without test credentials; not claimed live.

## Files
app/dashboard/Dashboard.tsx, app/dashboard/dashboard.css,
app/api/me/route.ts, lib/agency.mjs, supabase/migrations/008_agency_settings.sql,
tests/agency-settings.test.mjs, this doc (+ prior FINAL-CLOSURE doc update).
