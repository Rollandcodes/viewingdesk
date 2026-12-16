# ViewingDesk — Stage 2.5 Final Closure Sprint (16 Dec 2026)
Branch `stage25/final-closure` from production main `d70e126`. No production
deploy, no production data changed/deleted, RLS not weakened, no secrets added.
Founder evidence baseline: Agency A E2E verified live (property → enquiry →
lead score 28 → contacted/assigned → follow-up → viewing completed); second
test user saw zeros/no Agency A data; founder stopped before creating Agency B.

## VD-01 tenant isolation — PARTIAL, still P0 blocker for unsupervised pilot
No test credentials were available to this sprint (passwords must not be asked
for, stored or reused), and Agency B does not exist yet, so authenticated
database-level cross-agency tests could NOT be run live. Not fabricated.
Evidence that does exist:
- Founder UI spot-check: user B (no agency) saw all zeros, no Agency A records.
- Automated tenant-store isolation tests both directions (new): A cannot
  list/update/delete B's leads, properties, viewings, follow_ups,
  property_images or agency_invitations, and vice versa; cross-agency insert
  rejected; agent role cannot create invitations or manage members.
- RLS policy audit: every agency table policy is `is_member(agency_id)`;
  members write owner-only; invitations owner/manager; storage writes scoped
  by first path folder = agency_id (migration 005); profiles now co-member
  read only (migration 007).
- Anon REST `[]` results from earlier audit are NOT counted as proof.
Remaining to close VD-01 (founder, ~10 min): create Agency B as user B, add a
property/lead in B, confirm A sees none of B and B sees none of A in
Leads/Properties/Viewings/Follow-ups/Team; try opening A's property enquiry
link data from B (should show only public form); invite B's email into A as
agent, accept, confirm role; remove. Screenshot each. Only then mark verified.

## Defects D1–D5
- D1 market selection: FIXED in code. Onboarding requires Northern Cyprus or
  Republic of Cyprus (distinct timezone Asia/Famagusta +90 vs Asia/Nicosia
  +357, EUR both); Settings shows/edits market (owner/manager); banner shows
  market; `/api/me` returns market/currency/timezone. Works before migration
  007 via owner RLS update fallback; 007 makes it atomic in the RPC.
  Live verification pending preview/founder run.
- D2 live lead updates: FIXED in code. Root cause: dashboard fetched once on
  mount; tab switches/focus never refetched. Now refetch (cache:no-store) on
  tab change, window focus, visibility return, 30s poll while visible, plus a
  Refresh button. No realtime channel added (not justified yet).
- D3 follow-up dates/completion: FIXED in code. Defaults are now tomorrow
  09:00 Cyprus wall time (viewings 11:00); datetime-local is interpreted as
  Cyprus time and converted to UTC correctly winter/summer (tested); past due
  dates are rejected with a clear message; new follow-ups explicitly start
  open (completed_at/sent_at null); Mark complete sets completed_at only;
  pending stats exclude completed; list shows lead name + OVERDUE/due/completed.
  Note: founder's "completed" follow-up was consistent with his guided
  mark-complete step; no DB default completes follow-ups.
- D4 viewing names: FIXED. Viewing cards show lead — property, Cyprus time,
  status. Follow-up cards show lead name.
- D5 human agent names: FIXED in code. Assignment/team show name/email + role,
  "(you)" for self, never raw ID fragments. Migration 007 adds
  members.display_name/email, backfills from profiles, populates on agency
  creation and invitation acceptance; co-member profile read policy added.

## Invitations (Objective 5) — PARTIAL, delivery not claimed
Code: create invitation (owner/manager), copy link, `/invite` accept with
email-match + expiry enforced in RPC; 007 prevents role downgrade on accept.
Delivery is manual copy-link only — no email is sent and none is claimed.
Acceptance/role assignment not live-tested (needs Agency B / second user).

## VD-01–VD-14 status
|ID|Status|
|---|---|
|VD-01 isolation|Partial — UI spot-check + automated/policy evidence; live DB cross-agency outstanding (blocker)|
|VD-02 signed-in E2E|Verified Agency A live; Agency B not run|
|VD-03 Vercel Git/previews|Verified deployments; this branch PR preview to confirm|
|VD-04 stale local copy|Resolved — authoritative viewingdesk-repo; viewingdesk-app untouched|
|VD-05 adaptive enquiry|Verified live|
|VD-06 property statuses|Create/list/status verified live; edit/archive/photo upload unexercised live|
|VD-07 viewings/follow-ups|Lifecycle verified live; D3/D4 fixes in this branch, preview verification pending; reminders labelled inactive|
|VD-08 team invitations|Code + migration 006 live; accept flow not live-tested|
|VD-09 WhatsApp/email/AI|Outstanding, correctly labelled manual/planned|
|VD-10 Greek review|Outstanding|
|VD-11 Terms/branding|Outstanding|
|VD-12 Mobile/help|Outstanding (dashboard mobile untested)|
|VD-13 Billing|Outstanding (manual invoice)|
|VD-14 Export/delete/audit|Outstanding|

## Tests / files / migration
- `npm test`: 36/36 pass (7 new final-closure tests). `npx tsc --noEmit`: clean.
  `npm run build`: succeeds, all routes.
- Changed: app/dashboard/Dashboard.tsx, app/onboarding/page.tsx,
  app/api/me/route.ts, lib/domain.mjs, lib/agency.mjs,
  tests/final-closure.test.mjs, docs/FINAL-CLOSURE-2026-12-16.md.
- Migration: supabase/migrations/007_final_closure.sql (non-destructive,
  re-runnable; founder must run in Supabase SQL Editor before/with merge for
  atomic market RPC + member-name backfill; app degrades gracefully without
  it). Rollback notes are in the file; no data loss.

## Verdict
Cleared for founder demo and supervised pilot preparation once this branch's
preview is checked and migration 007 is run. NOT cleared for unsupervised
external pilot until VD-01 live cross-agency tests and invitation acceptance
pass with Agency B. Remaining blockers: VD-01 live proof, VD-08 live accept,
VD-09–VD-14 as above.

## Production merge update (16 Dec 2026 evening)
- Founder ran migration 007 and approved merge.
- PR #5 merged to main: c8912d7061663b792d993278dfc31c8f7017a518.
- Vercel production deployment dpl_J1JLVKUrPCFjtJmxKXKtynWV9BaM READY, target production, built from main c8912d7, aliased viewingdesk.vercel.app.
- Live verified HTTP 200: homepage, /dashboard, /enquire/vd-test-agency-a.
- D1-D5 fixes are live in production. VD-01 remains PARTIAL: database-level cross-agency CRUD/storage/invitation tests with Agency B still outstanding; not unsupervised-pilot-ready.
