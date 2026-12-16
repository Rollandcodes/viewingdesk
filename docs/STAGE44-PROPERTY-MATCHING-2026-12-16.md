# Stage 4.4 — AI Property Matching & Recommendations (16 Dec 2026)

ViewingDesk by NorthStay Studio. Branch `stage44/property-matching` from main `0ade338` (Stage 4.3 merged). No merge, no production deploy, no paid AI calls.

## Implemented
- Deterministic explainable matching (`lib/property-matching.mjs`): known/missing criteria, hard requirements (availability status, rent/sale intent, budget incl. currency mismatch, bedrooms, bathrooms) separated from soft preferences (area, property type). Score % with satisfied / not-satisfied / missing per property. Strong vs near matches separated; no-strong explanation with blockers and relax-optional-preferences guidance; hard requirements never silently relaxed.
- Cross-agency properties excluded in engine and server query; availability only from database status.
- Lead card **Property matches** panel: strong/near cards (price, currency, status, beds/baths, reasons), open property, save candidate / feedback (relevant, not suitable, shared, rejected, more info), create follow-up, request viewing (existing workflow prefilled). Nothing auto-sent or auto-booked.
- Saved candidates/feedback: migration `013_property_candidates.sql` (`lead_property_candidates`, unique lead+property, RLS member-only with lead/property agency checks). Founder must run 013 before merge; dashboard degrades gracefully without it. Feedback adjusts ranking (relevant +5, not suitable/rejected −25) without altering lead requirements.
- Property workspace search/filters: query, rent/sale, status, max price, min bedrooms (engine also supports area/type/bathrooms/min price).
- AI explanations via Stage 4.1 credits (`POST /api/ai/property-matching`, feature `property_matching`, reserve/settle/release + idempotency): explanation, trade-offs, clarifying questions, editable recommendation draft. Membership + agent assigned/created scope enforced server-side. Prompt minimises data (no phone/email/customer text), forbids invented availability/prices/features/slots.
- Honest unavailable: `provider_key_missing` / `credits_exhausted` states; deterministic matching works without AI or credits. **No real Anthropic request tested — AI is not claimed live.**

## Evidence
- Tests **114/114 pass** (8 new Stage 4.4: exact/partial/hard-fail/currency/cross-agency/near/missing/feedback/search/prompt/parse/candidate isolation/UI-API wiring; provider mocked/not called).
- `tsc --noEmit` clean, lint ok, production build succeeds incl. `/api/ai/property-matching`.

## Remaining
- Founder runs migration 013, signed-in/mobile preview check (save candidate, feedback, shared, follow-up, viewing prefill).
- Real AI test after `ANTHROPIC_API_KEY` set in Vercel.
- VD-01 database-level Agency A/B isolation still outstanding.
