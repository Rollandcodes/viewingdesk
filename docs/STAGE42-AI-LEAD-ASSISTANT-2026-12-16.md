# Stage 4.2 — AI Lead Assistant (ViewingDesk by NorthStay Studio)

Branch `stage42/ai-lead-assistant`, from main `56b21ca`. No merge/deploy/paid provider call.

## Implemented
- Leads tab **AI assistant** panel per lead: summary, stated requirements, qualification missing-info, suggested next action, editable reply draft (6 kinds), same-agency property suggestions with reasons, regenerate, copy approved draft / WhatsApp click-to-chat (agent presses send; never auto-sent).
- `POST /api/ai/lead-assistant`: auth + active membership, lead fetched scoped to agency, agents only assigned/created leads, related properties/viewings/follow-ups/messages scoped to agency.
- One credit-metered operation (`lead_assistant`) via Stage 4.1 reserve → provider → settle/release, idempotency key per request, structured JSON output validated.
- Deterministic (non-AI) missing-information check and property matching (available/published, same agency, explicit criteria, explained). No sensitive-trait scoring, no auto-reject.
- Prompt-injection guard: customer text labelled untrusted data; phone/email minimised out of provider context; system rules forbid inventing availability/prices/confirmations.
- Honest unavailable states: `provider_key_missing`, `credits_exhausted`, provider errors release reservation; CRM unaffected. Template output is not presented as AI.

## Provider status
Anthropic integration code present via Stage 4.1; **no real provider request tested** (no authorised key/spend). Automated provider behaviour is mocked in Stage 4.1 tests; Stage 4.2 tests cover deterministic logic, prompt guard, parsing and API/UI wiring.

## Credit consumption
1 credit per ≤1,000 total tokens (Stage 4.1 policy), reserved before provider call, settled on actual usage, released on failure.

## Outstanding
- Founder: set `ANTHROPIC_API_KEY` in Vercel, merge approval, one authorised real draft test signed in.
- VD-01 database-level Agency A/B isolation still outstanding (not claimed resolved).
