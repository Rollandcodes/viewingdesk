# ViewingDesk Stage 3.2 — Team, Invitations & RBAC (16 Dec 2026)

Branch `stage32/team-rbac` from merged main (Stage 3.1 PR #6, migration 008 live).
**No merge, no production deploy.** Founder must run migration 009 before merge.

## Implemented
- **Team page**: search + role filter, initials avatar, name/email, role, status
  (active/suspended), joined date, last activity (`last_active_at` heartbeat),
  assigned counts (leads/properties/viewings/open follow-ups), member detail,
  role change / suspend / reactivate / remove with confirmation dialogs.
- **Roles**: owner full control incl. team + billing; manager agency-wide
  operations, manages agents only, cannot transfer ownership/delete agency;
  agent assigned/created records only, completes own follow-ups, cannot manage
  settings/team, cannot delete records. Nobody can change their own role/status;
  owner cannot be removed/demoted (ownership transfer not in 3.2).
- **Invitations**: owner invites manager/agent, manager invites agents only;
  pending/accepted/expired/revoked states; duplicate pending blocked (API 409 +
  partial unique index); revoke; resend rotates token + extends 14 days;
  token single-use, email-match enforced, revoked/expired rejected in RPC.
  **Delivery is honest**: email only attempted when `RESEND_API_KEY` +
  `ALERT_FROM_EMAIL` are configured (`email_sent`/`email_failed_copy_link`);
  otherwise `manual_copy_link` — copy link and send it yourself, nothing emailed.
- **Assignments**: leads (existing), properties (new `assigned_agent_id`),
  viewings (`agent_id`), follow-ups (`assigned_agent_id`) — UI selects on
  list + create forms; assignee must be an active member of the same agency
  (API check + DB trigger); agents can only assign themselves.
- **Server enforcement**: CRUD routes now verify membership + write role +
  agent scope + assignment + member/invitation rules server-side
  (`app/api/crud/_shared.ts`), on top of RLS. Direct member creation blocked.
- **Invite page**: sign-in/create-account return flow (`/login?next=/invite…`,
  internal paths only), clear expired/revoked/wrong-email messages.

## Migration 009 (`supabase/migrations/009_team_rbac.sql`)
Non-destructive, re-runnable, rollback notes inside. Founder runs it in
Supabase SQL Editor before merge; app degrades with a run-009 message where
new columns are required.
- Columns: `members.status/last_active_at`, `profiles.avatar_url`,
  `properties.assigned_agent_id`, `created_by` on leads/properties/viewings/
  follow_ups/property_images, invitation `revoked_at/resent_at/resend_count/updated_at`.
- Duplicate pending invitations: older duplicates revoked, newest kept, then
  partial unique index (agency, lower(email)) for pending invitations.
- RLS: suspended members lose access (`is_member`/`has_role` check status);
  members update/delete owner+manager with privilege-guard trigger;
  no direct member INSERT (RPC join only); invitations owner/manager with
  manager-agent-only insert/update; operational tables owner/manager
  agency-wide, agent assigned/created only, agent no delete;
  conversations/messages/photos follow linked lead/property assignment;
  subscriptions read owner/manager, write owner; audit append own rows.
- Triggers: member privilege guard, assignment guard. RPCs:
  `touch_member_activity`, hardened `accept_invitation`.

## Evidence
- `npm test` — **51/51 pass** (10 new Stage 3.2 tests: permission matrix,
  member hierarchy, invitation states/duplicate/delivery honesty, agent
  assigned-only + cross-agency both directions, assignment membership,
  invitation create/duplicate/revoke/resend, suspend/remove, stats/search,
  migration 009 assertions, API/UI enforcement assertions).
- `npx tsc --noEmit` clean. `npm run build` succeeds (all routes incl. /invite, /dashboard/team).
- Tenant-store tests are **not** live DB proof. Live verification still needed
  after 009: owner invites agent (copy link) → agent accepts with invited
  email → agent sees only assigned records → manager cannot invite manager →
  cross-agency attempts rejected → revoke/resend/expired behaviour.

## Remaining blockers / defects
- Migration 009 not yet run by founder; PR preview signed-in test pending.
- VD-01 database-level Agency A/B isolation still not live-proven (unchanged).
- Invitation email delivery unconfigured unless Resend env is set — manual
  copy-link is the honest default; do not claim email delivery.
- Ownership transfer, agency deletion, profile avatar upload UI: not in 3.2
  (avatar_url column ready; initials shown).
- Agent visibility change: after 009, agents no longer see unassigned leads —
  owner/manager must assign enquiries for agents to work them. Intended RBAC,
  but pilot agencies must be told.
