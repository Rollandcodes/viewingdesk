# Stage 3.5 — Agency Onboarding, Activation & Guided Setup (16 Dec 2026)

Branch `stage35/onboarding` from latest main incl. merged PR #6–#9. No merge/production deploy without approval. No new migration.

## Implemented
- Guided wizard `/onboarding`: Agency (name, distinct Northern/Republic Cyprus market with phone/timezone, slug) → Profile (location/contact/website/description/logo/currency/timezone/languages, saved to Supabase via existing settings validation/RLS) → First property (type, rent/sale, amount/currency, area, bed/bath, description, status, photo upload after save) → Team invite (reuses Stage 3.2 API; delivery only claimed if provider accepts, else copy link in Team) → Enquiry link (copy, QR, preview; warns not to submit fake test enquiry into production, use dedicated test agency) → Done.
- Registration/first login: unauthenticated users directed to sign in/create account with email-confirmation guidance; existing members detected via `/api/me`, directed to existing workspace, duplicate agency creation blocked in UI (busy/agency guard) plus existing slug uniqueness.
- Resume: step + skipped steps persisted per agency in localStorage; profile/property/invite persist in Supabase. Optional steps skippable.
- Dashboard checklist on Overview until complete: profile, market, first property, invite, enquiry link, first enquiry workflow — computed from actual persisted records (`lib/onboarding.mjs`), with Open actions + Resume guided setup.
- No sample/demo data created or mixed. Mobile: 48px targets, 16px inputs, single-column forms ≤640px, checklist stacks.

## Evidence
- `npm test` 70/70 pass (5 new Stage 3.5: checklist actual-data, property validation, resume state, wizard wiring/honesty, dashboard/mobile).
- `npx tsc --noEmit` clean; `npm run build` succeeds (`/onboarding` 5.28 kB).

## Limitations / not live-verified
- Signed-in new-user journey, profile save→refresh, property+photo, invite acceptance, mobile screenshots: require founder preview test with a dedicated test account/agency.
- Progress step/skips are device-local (localStorage); underlying records persist server-side and checklist recomputes from them.
- VD-01 live Agency A/B isolation still outstanding.
