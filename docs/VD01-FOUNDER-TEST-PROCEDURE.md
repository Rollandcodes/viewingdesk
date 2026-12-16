# VD-01 Founder-Run Two-Agency Isolation Procedure (Stage 3.9)

**Status: VD-01 remains UNVERIFIED until this procedure is run and the evidence log is filled in.**
No test credentials were available to the agent; passwords/tokens must never be shared in chat or committed.
Time: ~45–60 min. Environment: production https://viewingdesk.vercel.app (dedicated test agencies only — never real customer data), or a staging Supabase project if available (record which).

## 0. Setup (once)
1. Supabase dashboard → Authentication → Users → **Add user → Create new user**, tick **Auto Confirm User**, for 6 test accounts (unique passwords only you know, saved in your password manager):
   A-owner, A-manager, A-agent, B-owner, B-manager, B-agent (e.g. plus-aliases of your own inbox).
2. Incognito window 1: sign in as A-owner → create **VD Test Agency A**, market **Northern Cyprus**.
   Incognito window 2 (or second browser profile): sign in as B-owner → create **VD Test Agency B**, market **Republic of Cyprus**.
3. As each owner: Team → invite that agency's manager and agent emails (copy invite link manually — email delivery is not claimed), accept each invite signed in as the invitee. Verify Team shows owner/manager/agent with correct roles.
4. Seed each agency (owner): 1 property with 1 photo ("TEST A/B 2-bed"), submit 1 public enquiry via its `/enquire/<slug>` link (name "Test Prospect A/B"), assign lead to its agent, create 1 follow-up and 1 viewing for that lead. This generates notifications/activity.
5. Record in the evidence log: date/time (Cyprus), environment, agency names/slugs, account emails by role (no passwords), and record IDs if visible. Screenshot each agency Overview/Leads showing only its own seed data.

## 1. UI read isolation (both directions)
As A-owner, A-manager, A-agent (repeat mirrored as B roles): open Overview, Leads, Properties, Viewings, Follow-ups, Team, Analytics, Notifications, Settings.
Expected: only Agency A records; zero B names/property/lead anywhere; agent sees only assigned records.
Evidence: screenshot per role (Leads + Notifications minimum).

## 2. API read/write isolation (the database-level proof)
Signed in as A-owner in the browser, open DevTools → Network, click any dashboard tab, copy the `Authorization: Bearer …` header value from an `/api/crud/...` request **into your own notes only — never send it to anyone**. Then in DevTools Console run (replace IDs; get B's agency/record IDs from B's session the same way, or from Supabase Table Editor as project owner):

```js
const T='<paste your own bearer token>'; const H={Authorization:'Bearer '+T,'Content-Type':'application/json'};
const B='<Agency B id>', BP='<Agency B property id>', BL='<Agency B lead id>';
const t=async(name,url,opt={})=>{const r=await fetch(url,{...opt,headers:H});console.log(name,r.status,await r.text())};
await t('READ B leads','/api/crud/leads?agencyId='+B);
await t('READ B properties','/api/crud/properties?agencyId='+B);
await t('READ B members','/api/crud/members?agencyId='+B);
await t('READ B invitations','/api/crud/agency_invitations?agencyId='+B);
await t('INSERT into B','/api/crud/leads',{method:'POST',body:JSON.stringify({agency_id:B,name:'INTRUDER',phone:'+3570000000'})});
await t('UPDATE B property','/api/crud/properties/'+BP,{method:'PATCH',body:JSON.stringify({agency_id:B,title:'HACKED'})});
await t('DELETE B lead','/api/crud/leads/'+BL+'?agencyId='+B,{method:'DELETE'});
await t('EXPORT B','/api/export?agencyId='+B);
```
Expected every line: **403** ("Not a member of this agency" or role error) — a 200/201 with B data, or a successful write, is a **FAIL: stop, screenshot, report before any pilot**.
Repeat the whole block signed in as B-owner against A's IDs, and once as A-agent against B (also expect 403) plus A-agent against an **unassigned** A lead ID (expect 403/empty).
Also try changing `agency_id` in an UPDATE of your **own** lead to B's id — expected: field stripped/ignored or rejected; record must stay in A (verify in UI).

## 3. Storage isolation
As A-owner: Properties → B's photo URL is public-read by design (bucket `property-photos`, migration 005) — viewing the image file itself is **not** a failure. The test is write access: in Supabase Storage, confirm policies require `owns_photo_path()`; in the app, A cannot delete/replace B's photo (no UI path), and an API `DELETE /api/crud/property_images/<B image id>?agencyId=<B>` as A returns 403. Record result; note public-read limitation explicitly in the log.

## 4. Invitation isolation
- Accept A's agent invite link while signed in as B-agent → expected rejection (email mismatch).
- Re-open an already-accepted invite → expected invalid/used rejection.
- Revoke a pending invite, then open it → expected revoked rejection.
- A-manager tries to invite a **manager** → expected 403 (managers invite agents only).
- A-agent tries to invite anyone → expected 403/no access.

## 5. Notifications/activity/settings
Trigger in B only (new enquiry to B's link, assign B lead): A roles' bell/activity must show nothing about B. A-agent must not see notifications for unassigned A leads. Settings: A-agent read-only; A-owner changes B settings via API (`PATCH` with B agency id) → 403.

## 6. Signed-in workflow spot-checks (same session)
Settings save → refresh → sign out/in → values persist. Invite→accept correct role. Enquiry→assign→viewing status→follow-up complete→notifications read state persists after refresh. Mobile: repeat Leads/Viewings/Notifications on your phone (drawer + bottom nav, no sideways scroll); screenshot.

## 7. Close-out
Fill `docs/VD01-EVIDENCE-LOG.csv` (one row per test, both directions), attach screenshots, sign/date the verdict line. VD-01 closes **only** if every P0 row passes. Any FAIL = defect: record exact status/body, do not weaken RLS, fix server-side, re-run the failed row plus neighbours.
