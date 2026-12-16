# ViewingDesk Phase 1 — foundation
## Implemented
- Auth UI: sign-in, sign-up, magic link, password reset (`/login`), callback (`/auth/callback`), agency onboarding via `create_agency` RPC (`/onboarding`), sign-out in dashboard.
- Dashboard CRUD (demo-mode local store, labelled sample; RLS API ready): overview stats from records, leads search/status filter/add/status/delete + wa.me, properties add/publish/archive/delete, viewings request/status/delete, follow-ups due/mark sent.
- API: `GET/POST /api/crud/[resource]`, `PATCH/DELETE /api/crud/[resource]/[id]`, `GET /api/me`. Allowlisted resources: properties, leads, viewings, follow_ups, conversations, messages, notifications, members, subscriptions. Caller JWT -> Supabase client -> RLS scopes rows; tenant (`agency_id`) cannot be moved on PATCH; lead score recomputed server-side; audit log on create.
- Schema `002_phase1.sql`: profiles, property_images, lead_events, conversations, messages, agent_availability, notifications, consents, subscriptions, invoices, integrations, audit_logs; extended agencies/members(owner/manager/agent)/leads/properties/viewings; indexes; double-booking unique indexes; auth->profile trigger; `create_agency` RPC (owner + starter trial); RLS on every table; role policies (members/subscriptions owner-write, integrations owner/manager, audit owner/manager read, platform admin via profiles.is_platform_admin).
- Scoring: 35 budget / 25 move-in / 25 viewing readiness / 15 completeness; high ≥80, medium 50–79, needs_information <50. No personal traits.
## Simulated / blocked on env
- No Supabase project/env connected: Auth, RPC, CRUD API return demo/501, dashboard uses labelled sample local data. RLS not yet live-tested against a real project — tenant isolation is unit-tested in the domain store and policy-tested by schema assertions.
- Dashboard remote CRUD wiring (agency picker -> API) pending first real agency; `/api/me` already returns memberships.
- No payments (manual invoice), no WhatsApp Business API (wa.me manual), Claude/email fallback without keys, Greek needs native review.
## Setup
1. Create Supabase project. 2. Run migrations 001 then 002. 3. Auth: enable email, set redirect URL `<origin>/auth/callback`. 4. Fill `.env.local` from `.env.example` (service key server-only). 5. `npm test && npm run build && npm run dev`. 6. Sign up -> create agency -> verify Agency B cannot read Agency A via API. 7. Only then deploy Next app to Vercel with env; do not overwrite live static site before that.
