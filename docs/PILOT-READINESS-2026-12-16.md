# ViewingDesk Stage 2.5 — Pilot Readiness Report (16 Dec 2026)
Branch: stage25/pilot-readiness (from main 465a88a). No production deploy in this stage.
## Done
- VD-05/06: adaptive enquiry form (rent/buy/general, purchase vs monthly budget, move-in rent-only), property-specific enquiry links (?property=, server verifies property belongs to agency), property sale/rent + price, statuses available/reserved/rented/sold/unavailable/archived (+draft/published), copy property enquiry link.
- VD-07: viewing status 'proposed' added; request-viewing form (lead/property/Cyprus datetime, stored UTC); follow-up create/complete/overdue; email reminders labelled NOT active until Resend configured (no simulated delivery).
- VD-08: team invitations (migration 006 agency_invitations + accept_invitation RPC, email-match enforced, 14-day expiry), invite UI + /invite accept page, lead assignment to members.
- Migration 006_pilot_readiness.sql: non-destructive, re-runnable. FOUNDER MUST RUN IT in Supabase SQL Editor before merge/deploy (invitations/statuses depend on it).
- Tests: 29/29 pass (3 new: tenant isolation store, adaptive enquiry, statuses/migration), tsc clean, production build succeeds incl. /invite.
## Security / E2E evidence and limits (honest)
- Live Agency A/B test attempted 16 Dec: Supabase signup returned 429 over_email_send_rate_limit for both test accounts, so live cross-agency RLS proof is STILL OUTSTANDING. Tenant-store isolation tests pass and RLS policies were audited in migrations, but that is not live proof.
- Signed-in E2E (property→enquiry→lead→follow-up→viewing→outcome) not run: no test account available to the agent. Founder test: run 006, add property+photos, submit enquiry via link, assign, follow-up, viewing confirm/outcome.
- Deployment hygiene: authoritative repo is GitHub main; stale ~/workspace/viewingdesk-app should not be edited (its node_modules removed). Founder reports GitHub now connected to Vercel — PR preview to confirm.
## Pilot onboarding
1. Run migration 006. 2. Merge PR (founder). 3. Verify preview/prod. 4. Create agency, add properties/photos, share enquiry link/QR. 5. Invite agents by email. Known limits: WhatsApp manual wa.me, no online payments (manual invoice), AI drafts human-reviewed, Greek native review pending.
