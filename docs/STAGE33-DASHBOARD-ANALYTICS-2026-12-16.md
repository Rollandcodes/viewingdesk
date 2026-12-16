# Stage 3.3 — Intelligent Dashboard & Operational Analytics (16 Dec 2026)
Branch `stage33/dashboard-analytics` from latest main (PR #6/#7 merged, migrations 008/009 live). No merge/deploy without founder approval. No migration needed: analytics derive from existing real records; activity timeline derives from record timestamps (audit_logs exists but is owner/manager-only, so derived timeline keeps agent view consistent and agency-scoped).

## Implemented
- Role-aware overview cards: owner (enquiries/properties/team/upcoming/overdue/conversion), manager (team enquiries/unassigned/upcoming/overdue/active team), agent (my leads/properties/viewings/follow-ups/new assigned).
- Action centre: new enquiries, unassigned, overdue/due-today follow-ups (agency timezone), viewing requests, upcoming, cancelled/no-show — each links to its tab. No fake alerts.
- Analytics: 7/30/90d, this year, custom, all time; enquiries over time, sources, lead status, enquiry→contact, enquiry→viewing, viewing completion, follow-up completion; definitions shown; percentages hidden below denominator 5 ("Not enough data yet (n/d)").
- Property performance incl. zero-enquiry properties, status/inventory, open link.
- Agent performance owner/manager only.
- Recent activity with human names (enquiry, assignment, property, viewing, follow-up, invitation for owner/manager).
- Data scoped client-side by role on top of server/RLS scoping (agent assigned/created only, no invitations/subscriptions).

## Evidence
- npm test 60/60 (9 new stage33: agent scope, manager/owner, date filters, small-sample, property, action centre, activity names, role cards, cross-agency store, UI wiring), tsc clean, build succeeds.
## Limitations / not live-verified
- Signed-in owner/manager/agent preview check, mobile, screenshots pending founder preview sign-in (deployment protection).
- Activity is derived, not a full audit trail (status-change history not stored); lead property_id only where enquiry linked a property.
- VD-01 live Agency A/B isolation still outstanding.
