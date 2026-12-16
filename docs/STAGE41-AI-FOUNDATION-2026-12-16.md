# ViewingDesk by NorthStay Studio — Stage 4.1 AI Foundation
Branch stage41/ai-foundation from main 8ae9f59. No merge, no production deploy, no paid API calls.
## Architecture
- lib/ai-core.mjs pure logic: config status, input/secret validation, credits (1 per ≤1000 tokens), estimated cost, structured parse, Anthropic adapter with injected fetch + timeout, usage summary.
- lib/ai.ts server-only service: reserve → provider → settle/release. Drafts only, requiresApproval, never auto-sends, never invents availability (system prompt).
- /api/draft now verifies agency membership server-side (client agencyId no longer trusted alone).
- /api/ai/usage agency-scoped summary; ?scope=global platform-admin only.
- Dashboard Settings: AI credits & usage panel (remaining/used/allowance/est. cost/provider status/by-feature/exhausted note).
## Migration 012 (founder must run)
ai_plan_entitlements (starter 200, growth 1000, onboarding 200 credits/month, configurable), ai_credit_accounts, ai_usage_events (unique agency+idempotency), ai_credit_adjustments. RLS select member/admin only, no direct client writes. RPCs reserve (row lock, period reset, exhausted check, idempotent replay), settle (idempotent), release on failure, adjust (platform admin + audit).
## Honest status
ANTHROPIC_API_KEY presence in Vercel not verified; no real Anthropic request tested. Missing key → provider_key_missing + labelled template fallback, CRM unaffected. Estimated cost is not invoiced cost; rates default 0 until AI_INPUT/OUTPUT_COST_PER_1K_USD set.
## Env (server-only)
ANTHROPIC_API_KEY, AI_PROVIDER=anthropic, AI_MODEL, AI_MAX_INPUT_CHARS, AI_MAX_OUTPUT_TOKENS, AI_INPUT_COST_PER_1K_USD, AI_OUTPUT_COST_PER_1K_USD. Never NEXT_PUBLIC_.
## Evidence
Tests 89/89 (7 new, provider mocked and labelled), tsc clean, lint ok, production build succeeds.
## Remaining
Run migration 012, set key in Vercel, one authorised real draft test, signed-in usage panel check, VD-01 still open.
