# Stage 3.9 — Multi-tenant security verification & supervised pilot clearance (16 Dec 2026)
Baseline: main/production 8ae9f59 (PRs #6–#12 merged, migrations 001–010). Branch stage39/vd01-verification, docs only. No merge/deploy, no prod data changed, no credentials requested/stored.
## VD-01 verdict: UNVERIFIED (P0 gate open)
No authenticated test credentials or Agency B exist for the agent, and passwords must not be shared. Live database-level cross-agency CRUD/storage/invitation/notification/activity isolation was therefore **not executed** and is not claimed. Automated tenant tests + founder UI spot-check (Agency A workflow, user B saw zeros) remain supporting evidence only.
Deliverables to close it: `docs/VD01-FOUNDER-TEST-PROCEDURE.md` (6 accounts owner/manager/agent × A north/B south, seed data, UI + API console tests both directions with expected 403s, storage/invitation/notification/settings/mobile checks, ~45–60 min) and `docs/VD01-EVIDENCE-LOG.csv` (25 rows + verdict line; VD-01 passes only if every P0 row passes).
Known limitation recorded in procedure: property-photos bucket is public-read (005) — image URL viewing is not isolation failure; write/delete isolation is the test.
## Signed-in/mobile/Greek
Signed-in invite/settings/notification/agent-scope and physical-device mobile checks: not live-verified (same credential blocker); included as procedure §6. Greek: `docs/GREEK-REVIEW-PACK.md` — only language label + one reply template exist; UI is not translated to Greek; native review pending, sign-off table included.
## Checks on integrated main
npm test 82/82 pass; tsc --noEmit clean; npm run lint ok (lightweight); production build succeeds. Mocked/unit tests are not live isolation proof.
## Pilot verdict
Supervised pilot **preparation**: ready. Supervised pilot with a real agency: only after founder runs VD-01 procedure with all P0 rows passing (or accepts open gate in writing). Unsupervised external pilot: **not cleared**.
Remaining: P0 VD-01 evidence; P1 signed-in/mobile live checks, Greek native review, legal review; P2 full ESLint, reminder cron, avatar/ownership transfer.
