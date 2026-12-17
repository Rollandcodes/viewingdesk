# Stage 4.7C — Market Opportunities UI + AI Briefing

Branch `stage47c/market-opportunities-ui` from main `bedcc13` (PR #30 merged, migration 016 live). PR only — not merged/deployed.

## Built
- AI tab → Market Opportunities panel (RENTRA ivory/cream/champagne): deterministic briefing header (open/urgent/unassigned/Recorded Budget at Risk split rent-monthly vs buy-total/Limited Evidence), top-3 deterministic briefing, filters (category/status open-closed/Evidence Strength/priority/search), opportunity cards with explicit/inferred/missing evidence, recommended action, detection count, linked record counts.
- Lifecycle: allowed transition buttons per role (agent assigned-only, cannot resolve/dismiss), owner/manager assign select + Create follow-up task (existing atomic RPC; duplicate returns existing, no duplicate), Open records deep-link. On-load detection refresh for owner/manager + manual Refresh; human status/assignment preserved by Stage B merge.
- AI Briefing: `POST /api/ai/market-opportunities` reads only RLS-permitted opportunities for the member's agency, explains verified evidence via existing reserve/settle/release credits (feature `market_opportunities`, legacy fallback `summarise`). Unsupported numbers in AI output are rejected. Provider missing/credits exhausted/failure states keep deterministic panel working. Nothing auto-sent; no map.
- States: loading, error/migration-pending, empty (no opportunities), no filter matches, Limited Evidence labelling, AI unavailable.

## Verified
- Tests 167/167 pass (8 new Stage C: categories, filters, budget split, role transitions, re-detection preservation, prompt privacy, invented-number rejection, wiring/isolation/credits/no-map).
- `tsc --noEmit` clean, lint ok, `next build` succeeds (new route in build output).
- Layout mocks (illustrative sample data, no headless browser/signed-in session here): `docs/stage47c/desktop-1440.svg`, `tablet-820.svg`, `mobile-390.svg`. Signed-in visual check on Vercel preview still needed.

## Limitations / risks
- Cross-agency/agent isolation relies on Stage B RLS + API membership checks (DB-verified in Stage B staging); not re-executed against production data here.
- AI briefing live generation needs founder signed-in click to confirm credits settle in production.
- Detection refresh runs on AI-tab load for owner/manager (idempotent); agents see assigned only and cannot refresh.
