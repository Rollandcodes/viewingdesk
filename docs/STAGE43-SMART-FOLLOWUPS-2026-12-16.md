# Stage 4.3 Smart Follow-ups — 16 Dec 2026
By NorthStay Studio. Branch stage43/smart-followups, no merge/deploy, no paid AI calls, AI not live.
- Rule-based priority urgent/high/normal/low with reasons from CRM facts only; recommended time/next action; dashboard Smart follow-ups panel.
- Follow-up workspace: overdue/today/upcoming/completed/mine filters, lead+priority+reason, assign, open lead, reschedule +1 day, complete, reopen, add with future-date validation.
- AI drafts: 9 kinds via POST /api/ai/follow-up, Stage 4.1 credits reserve/settle/release idempotency, membership+agent scope, prompt-injection guard, editable, copy/WhatsApp click-to-chat, never auto-sent.
- Honest unavailable: provider_key_missing / credits_exhausted; rule-based reminders keep working. Notifications reuse existing centre (no duplicate system).
- No migration. Tests 106/106, tsc clean, lint ok, build succeeds.
- Blockers: real Anthropic test after key; VD-01 DB isolation outstanding; signed-in/mobile preview check.
