# Stage 4.5 — AI Communication Assistant + AI hub (2026-12-16)

Branch `stage45/ai-communication-assistant` from main `f7c3227`. No merge, no
production deploy, no paid provider calls, no messages sent.

## Founder request: visible AI tab
- New **AI** tab in dashboard sidebar (second item, Sparkles icon) and in the
  mobile bottom quick-nav (now 6 items: Overview, Leads, AI, Properties,
  Viewings, Follow-ups). Route: `/dashboard/ai`.
- AI hub shows provider status honestly (`provider key missing` banner when
  unconfigured), credits remaining/used/allowance/estimated cost/by-feature,
  and cards linking AI Lead Assistant (Leads), Smart Follow-ups, Property
  Matching (Leads) and Communication Assistant (Inbox).

## Communication workspace (Inbox)
- Unified timeline from real conversations/messages: incoming / outgoing /
  internal-note labels, channel, timestamp (agency timezone), agent, related
  property/viewing, AI-generated flag, search + channel + direction filters.
- Honest delivery labels: draft = not sent; manual link = delivery not
  confirmed; recorded_sent = agent-recorded, no provider confirmation.
  No fabricated history or delivery.
- Composer: lead, 11 message kinds (initial response → re-engagement),
  tones professional/friendly/concise/formal, language EN/TR/EL/RU
  (explicitly selected or lead's recorded language — never inferred).
- AI draft / conversation summary / AI translation via
  `POST /api/ai/communication`, Stage 4.1 credits
  (`communication_assistant`, reserve/settle/release, idempotency).
  Summary separates requested / agency communicated / unanswered /
  commitments actually recorded / status / next action.
  Translation preserves names/prices/dates; deterministic preserved-value
  warnings shown when numbers/prices may be missing.
- Human approval: editable draft, copy approved draft, WhatsApp manual
  wa.me "Open WhatsApp with draft (you press send)". Never auto-sent.
  Email delivery not claimed unless configured/verified.
- Log to timeline: internal note, incoming message, save draft,
  record-as-sent-by-me (confirm prompt, no provider claim).

## Security
- Server-side membership + agency-scoped lead/property/viewing/messages;
  agents only assigned/created leads. Context minimised (no name/phone/email
  to provider); customer text untrusted (prompt-injection guard); rules
  forbid invented availability/prices/commitments/delivery.
- Unavailable states: `provider_key_missing` / `credits_exhausted`;
  history + manual drafting keep working. No fake AI output.

## Database
- Migration `014_communication_assistant.sql` (founder runs before merge):
  messages property_id/viewing_id/ai_generated/approved_at, internal
  direction/channel, delivery states internal_note/recorded_sent/failed.
  Non-destructive, RLS policies preserved. UI degrades with a clear
  migration-014 message for internal notes pre-migration.

## Evidence
- Tests 121/121 pass (7 new Stage 4.5; provider mocked/not called).
- `tsc --noEmit` clean, lint ok, production build succeeds
  incl. `/api/ai/communication`.
- No real Anthropic request tested — AI is not claimed live until
  `ANTHROPIC_API_KEY` is set in Vercel and a signed-in draft test passes.
- Remaining: founder runs 014, signed-in/mobile check of AI tab + inbox,
  VD-01 database-level Agency A/B isolation still outstanding.
