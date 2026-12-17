# Stage 4.7B — Opportunity lifecycle

Branch PR only; not merged/deployed. Founder runs migration 016 before use.

## Built
- `supabase/migrations/016_market_opportunities.sql` — table, unique
  `(agency_id,dedupe_key)`, RLS (owner/manager all; agents assigned only;
  detection insert owner/manager; delete owner), guard trigger (only
  owner/manager assign/resolve/dismiss; identity immutable).
- `lib/opportunity-lifecycle.mjs` — statuses detected → under_review →
  action_planned → in_progress → resolved/dismissed (reopen to under_review),
  permission validation, re-detection merge preserving human
  status/assignment/task, task planning onto existing `follow_ups`.
- `app/api/market-opportunities/route.ts` — GET list; `?refresh=1`
  owner/manager on-load/manual detection (90-day window vs previous 90),
  idempotent upsert; POST transition/assign/create_task (idempotent task,
  assignee must be active member). Missing table → 503 `migrationPending`,
  never fake data. No communications are sent.

## Honest limits
- Detection writes require owner/manager (agent refresh reads assigned only).
- UI is Stage C; this stage is API + lifecycle only.
- Live RLS/isolation (VD-01 style) still needs signed-in founder test after
  migration 016; unit tests cover rules, not Postgres enforcement.

## P1 security hardening (audit 17 Dec 2026)
1. Duplicate tasks: `create_opportunity_task` RPC locks the opportunity row,
   returns the existing task if linked, else inserts + links in one
   transaction; unique partial index on `follow_up_id` as backstop.
2. `create_task` validates assignee (active same-agency member) and linked
   lead (same agency) in the API and again inside the RPC.
3. Agent tampering: guard trigger whitelists agent writes to status only;
   evidence/title/counts/assignment/references are manager-only at DB level.
4. References: trigger validates `assigned_to`, `follow_up_id`, every
   `lead_ids`/`property_ids` entry belongs to the same agency (insert+update).
5. Identity (`id`, `agency_id`, `dedupe_key`, `first_detected_at`,
   `created_at`) immutable for all roles; reopening clears
   `resolved_at`/`dismissed_at`.
Still not DB-proven: no staging database in this environment — run 016 on
staging with Agency A/B users and concurrent create_task before production.
