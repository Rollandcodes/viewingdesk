# Stage 4.6 — AI Platform Intelligence & Agency Insights (17 Dec 2026)

Branch `stage46/ai-insights` from main `8a5033f`. No merge, no production deploy,
no paid AI calls, no real customer records changed. AI is **not** claimed live:
no real Anthropic request has been tested.

## Implemented
- **Agency insights in the AI tab** (`/dashboard/ai`): daily/weekly/monthly
  periods with previous-period comparison, verified metric cards, attention
  signals, evidence-backed recommendations, property performance, team
  insights, AI usage & estimated cost.
- **Metrics** (`lib/insights.mjs`, server-aggregated via `GET /api/ai/insights`):
  enquiry volume/trend, unanswered, first-response median (recorded outbound
  messages only, drafts excluded), enquiry→viewing, viewing completion and
  cancellation, overdue follow-ups, awaiting-confirmation, leads without next
  action, lead status distribution/progression, property enquiries/viewings/
  conversion/photos/description, per-agent assigned/response/follow-ups/
  viewings/outcomes. Percentages hide below a denominator of 5
  ("Not enough data yet (n/d)").
- **Attention signals (rule-based)**: unanswered enquiries, overdue follow-ups,
  viewings awaiting confirmation, high-enquiry/zero-viewing properties
  (≥5 enquiries), leads with no next action — each with evidence, severity and
  a link to the relevant tab. Works without AI or credits.
- **Recommendations**: rule-based, each with evidence, reason, suggested action
  and record-tab link; listing-improvement checks flag missing photos/short
  descriptions without claiming a proven cause. No CRM records are altered.
- **AI summaries** (`POST /api/ai/insights`, kinds daily/weekly/monthly/
  operational/property/team): Stage 4.1 credits (`agency_insights`,
  reserve/settle/release + idempotency). Prompt contains aggregates only — no
  names, phones, emails or customer text. Output is validated: any number not
  present in the verified metrics rejects the summary rather than displaying an
  unsupported claim. Missing key / exhausted credits degrade honestly;
  verified metrics and rule-based insights keep working.
- **Team fairness**: contextual activity only, explicitly "not a ranking of
  employee quality". Agents see only their own scoped records/team row;
  owners/managers see agency-wide.
- **AI usage & cost**: requests, failed, credits used/remaining, by-feature
  credits/requests, estimated cost labelled not-invoiced. Platform-admin global
  usage remains `/api/ai/usage?scope=global` (existing Stage 4.1).

## Security / isolation
- Membership + suspended check server-side; every table queried with
  `agency_id` filter; `scopeData` role scoping for agents; no cross-agency
  data; provider keys never exposed; no sensitive-trait ranking/prediction.

## Database
- No migration needed (uses existing leads/viewings/follow_ups/messages/
  members/ai_usage_events/ai_credit_accounts).

## Evidence
- Tests **127/127 pass** (6 new Stage 4.6; provider mocked/not called),
  `tsc --noEmit` clean, lint ok, production build succeeds incl.
  `/api/ai/insights`.

## Remaining
- Signed-in/mobile preview check; real AI summary test only after
  `ANTHROPIC_API_KEY` is set in Vercel and authorised; VD-01 database-level
  Agency A/B isolation still outstanding.
