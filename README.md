# ViewingDesk
Next.js + TypeScript + Supabase + Vercel. WhatsApp lead-to-viewing, Cyprus. EN/TR/RU/EL (Greek + all translations flagged for native-speaker review).

## Setup
1. `npm install`
2. Create Supabase project, run `supabase/migrations/001_init.sql` in SQL editor (or `supabase db push`).
3. Copy `.env.example` to `.env.local`, fill Supabase URL/anon/service keys (service server-only), optional ANTHROPIC_API_KEY (model claude-haiku-5-5), RESEND_API_KEY.
4. `npm test`  5. `npm run dev`  6. Deploy: `vercel --prod` (set env vars in Vercel).

## Behaviour
Public form → `/api/enquiry` server route only, validation, honeypot, rate limit, consent timestamp, fixed-rule scoring (budget fit/move-in/completeness; never personal traits). Dashboard wa.me links: person presses send, not automatic. Viewing booked only after agency confirms. Claude drafts reviewed by agent, template fallback, per-agency cap. Email alerts via Resend or stub log. Times UTC stored, Cyprus displayed. Unique agency slug/QR token in schema (QR rendering TODO). Export/delete route stub until auth wiring verified.

## Simulated / not yet
- Without Supabase env, enquiry returns simulated:true and stores nothing.
- Login/dashboard pages are shells until Supabase Auth env + project connected.
- Email stub without RESEND_API_KEY. Claude fallback without ANTHROPIC_API_KEY.
- No payments, no WhatsApp Business API. Invoice pilots manually.
- Greek translation needs native review; demo.html is previous static demo patched to Manrope (full Greek in Next templates/API).

## Phase 1 (16 Dec 2026)
Auth/onboarding/dashboard CRUD + expanded schema in `supabase/migrations/002_phase1.sql`; see `docs/PHASE1.md`. Tests: 14 passing. Live static site untouched; Next app not prod-deployed without Supabase env.

## Live status 16 Dec 2026
Next app deployed production https://viewingdesk.vercel.app (dpl_6mPkHttcNyX6jT6aLgZJdn2VkEii READY), landing preserved at / via rewrite to public/landing.html, /dashboard /login 200, public Supabase env vars set in Vercel. Migrations 001+002 run successfully by Rolland ~01:07 Cyprus 16 Dec 2026 (verified: agencies table exists, empty; Supabase reachable). Still pending: SUPABASE_SERVICE_ROLE_KEY in Vercel env + redeploy, Supabase Auth redirect https://viewingdesk.vercel.app/auth/callback, then Agency A/B RLS live test + sign-up/create-agency test. Until then enquiry storage/Auth/CRUD and RLS are not live-proven (unit tests 14/14).

## ViewingDesk 2.0 (16 Dec 2026)
Simulated public demo removed. Premium public site, both Cyprus markets, real Supabase dashboard routes. See docs/V2.md. Migration 003 to run in Supabase SQL Editor. Tests 20/20.
