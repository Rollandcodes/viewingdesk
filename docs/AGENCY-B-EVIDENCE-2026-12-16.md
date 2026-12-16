# Agency B evidence — 16 Dec 2026 evening (partial)

Founder screenshots, production https://viewingdesk.vercel.app:

- Test user B signed in with no agency: Overview all zeros, no Agency A data visible (UI spot-check).
- Guided onboarding created **NoviStore** (slug `novistore`), owner role, market **Republic of Cyprus** (+357, Asia/Nicosia), enquiry link `/enquire/novistore` with QR shown.
- First-property step failed: `record "new" has no field "agent_id"` — root cause migration 009 `guard_assignment()` CASE dereferencing `new.agent_id` on property rows. Fixed by migration 011 (founder must run it, then retry Save property).
- Team invite step: invitation created for an agent role; UI honestly states no email provider configured — manual copy-link delivery only.
- Settings page loads for NoviStore: Republic of Cyprus market, EUR, Asia/Nicosia, notification preferences, export/closure/feedback actions present.

## Not yet verified
- Property creation after 011, enquiry → lead in NoviStore.
- Invitation acceptance / agent scope.
- **VD-01 database-level cross-agency CRUD/storage/invitation/notification tests — still outstanding.** UI zeros are not DB isolation proof.
