# Stage 3.8 — Security closure & supervised pilot prep (16 Dec 2026)
Branch stage38/security-closure from main 40194c4 (PRs #6–#11 merged, migrations 001–010). No merge/deploy in this stage.
## VD-01 evidence verification — UNVERIFIED in supplied evidence
Founder reports VD-01 passed, but no test evidence was supplied in chat/repo. Every repo doc (FINAL-CLOSURE, STAGE32–36, Stage 3.7 audit) records VD-01 partial/blocked: Agency B never created, UI spot-check only. Therefore cross-agency read/insert/update/delete, storage, invitation, notification, activity and RBAC database-level tests are all marked **unverified** here — not claimed closed. To close: attach dated Agency A/B authenticated test log (method, accounts by role not passwords, each operation result) to this doc.
## Implemented
- Export: GET /api/export?agencyId= owner/manager only, JWT+RLS+explicit agency_id scope, JSON attachment, tokens/credentials stripped, members metadata only. Settings download button.
- Closure: POST /api/export owner-only + exact slug confirmation, records activity/audit request, manual verified deletion (honest, not automated); DELETE returns 405 explanation. Settings button.
- Terms page /terms + footer link; Privacy rewritten (Supabase storage, markets distinct, WhatsApp/email/AI limits, export/closure). Legal review flagged.
- Lint: `npm run lint` lightweight no-dep check (secret patterns, stale claim). Not full ESLint.
- Pilot guide docs/PILOT-GUIDE.md; feedback WhatsApp link in Settings; integration status in lib/export.mjs + Settings copy.
## Integrations
WhatsApp manual wa.me only; Resend/Anthropic configured-but-not-tested (keys unknown); payments/Google Calendar not implemented. Nothing shown connected.
## Signed-in/mobile/Greek
Not live-verified in this stage (no test credentials; passwords must not be requested). Greek native review pending.
## Verdict
Ready for supervised pilot prep / founder-supported pilot **only if** founder supplies VD-01 evidence or accepts the open gate in writing. Not unsupervised pilot on current evidence.
