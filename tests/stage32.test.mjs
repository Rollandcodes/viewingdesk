import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {createTenantStore,can} from '../lib/domain.mjs';
import {invitationState,canInviteRole,canManageMember,canAssign,agentCanAccess,memberStats,filterTeam,initials,invitationDelivery,duplicateInvitation} from '../lib/team.mjs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const seed=()=>({
  members:[
    {agency_id:'A',user_id:'ownerA',role:'owner',email:'owner@a.com',status:'active'},
    {agency_id:'A',user_id:'mgrA',role:'manager',email:'mgr@a.com',status:'active'},
    {agency_id:'A',user_id:'agentA',role:'agent',email:'agent@a.com',status:'active'},
    {agency_id:'A',user_id:'agentA2',role:'agent',email:'agent2@a.com',status:'active'},
    {agency_id:'B',user_id:'ownerB',role:'owner',email:'owner@b.com',status:'active'},
    {agency_id:'B',user_id:'agentB',role:'agent',email:'agent@b.com',status:'active'}],
  leads:[{id:'la1',agency_id:'A',name:'Mine',phone:'+900000001',assigned_agent_id:'agentA'},
         {id:'la2',agency_id:'A',name:'Theirs',phone:'+900000002',assigned_agent_id:'agentA2'},
         {id:'lb1',agency_id:'B',name:'B lead',phone:'+357000001',assigned_agent_id:'agentB'}],
  properties:[{id:'pa1',agency_id:'A',title:'Mine',area:'Lefke',assigned_agent_id:'agentA'},
              {id:'pa2',agency_id:'A',title:'Theirs',area:'Girne',assigned_agent_id:'agentA2'}],
  viewings:[{id:'va1',agency_id:'A',lead_id:'la1',agent_id:'agentA',time_utc:'2027-01-01T09:00:00Z'}],
  follow_ups:[{id:'fa1',agency_id:'A',lead_id:'la1',assigned_agent_id:'agentA',due_utc:'2027-01-01T09:00:00Z'}],
  agency_invitations:[{id:'ia1',agency_id:'A',email:'new@a.com',role:'agent',token:'t1',expires_at:'2999-01-01T00:00:00Z'}],
});

test('roles: permissions matrix owner/manager/agent',()=>{
  assert.equal(can('owner','members:manage'),true);
  assert.equal(can('owner','billing:manage'),true);
  assert.equal(can('manager','members:invite'),true);
  assert.equal(can('manager','billing:manage'),false);
  assert.equal(can('agent','leads:write-assigned'),true);
  assert.equal(can('agent','members:manage'),false);
  assert.equal(canInviteRole('owner','manager'),true);
  assert.equal(canInviteRole('manager','agent'),true);
  assert.equal(canInviteRole('manager','manager'),false);
  assert.equal(canInviteRole('agent','agent'),false);
});

test('member management: no self/owner change, manager agents only',()=>{
  const owner={user_id:'o',role:'owner'},mgr={user_id:'m',role:'manager'},agent={user_id:'a',role:'agent'};
  assert.equal(canManageMember(owner,{user_id:'m',role:'manager'},'change-role','agent'),true);
  assert.equal(canManageMember(owner,{user_id:'o',role:'owner'},'remove'),false);
  assert.equal(canManageMember(owner,{user_id:'x',role:'owner'},'remove'),false);
  assert.equal(canManageMember(mgr,{user_id:'a',role:'agent'},'remove'),true);
  assert.equal(canManageMember(mgr,{user_id:'a',role:'agent'},'change-role','manager'),false);
  assert.equal(canManageMember(mgr,{user_id:'m',role:'manager'},'remove'),false);
  assert.equal(canManageMember(agent,{user_id:'b',role:'agent'},'remove'),false);
});

test('invitation states + duplicate + honest delivery',()=>{
  const now=new Date('2026-12-16T12:00:00Z');
  assert.equal(invitationState({expires_at:'2026-12-20T00:00:00Z'},now),'pending');
  assert.equal(invitationState({expires_at:'2026-12-01T00:00:00Z'},now),'expired');
  assert.equal(invitationState({accepted_at:'2026-12-10T00:00:00Z'},now),'accepted');
  assert.equal(invitationState({revoked_at:'2026-12-10T00:00:00Z'},now),'revoked');
  assert.ok(duplicateInvitation([{agency_id:'A',email:'New@A.com',expires_at:'2999-01-01'}],'A','new@a.com',now));
  assert.equal(invitationDelivery({}).mode,'manual');
  assert.match(invitationDelivery({}).label,/copy the invite link/);
  assert.equal(invitationDelivery({RESEND_API_KEY:'x'}).mode,'manual');
  assert.equal(invitationDelivery({RESEND_API_KEY:'x',ALERT_FROM_EMAIL:'a@b.com'}).mode,'email');
});

test('agent scope: assigned only, cross-agency blocked both directions',()=>{
  const store=createTenantStore(seed());
  assert.deepEqual(store.list('leads',{agencyId:'A',userId:'agentA'}).map(l=>l.id),['la1']);
  assert.deepEqual(store.list('properties',{agencyId:'A',userId:'agentA'}).map(p=>p.id),['pa1']);
  assert.equal(store.list('leads',{agencyId:'A',userId:'mgrA'}).length,2);
  assert.throws(()=>store.list('leads',{agencyId:'B',userId:'agentA'}),/Not a member/);
  assert.throws(()=>store.list('leads',{agencyId:'A',userId:'agentB'}),/Not a member/);
  assert.throws(()=>store.update('leads','la2',{status:'contacted'},{agencyId:'A',userId:'agentA'}),/assigned to them/);
  assert.throws(()=>store.update('leads','la1',{assigned_agent_id:'agentA2'},{agencyId:'A',userId:'agentA'}),/only assign themselves/);
  assert.throws(()=>store.remove('leads','la1',{agencyId:'A',userId:'agentA'}),/cannot delete/);
  assert.throws(()=>store.list('agency_invitations',{agencyId:'A',userId:'agentA'}),/cannot access invitations/);
  assert.equal(agentCanAccess('viewings',{agent_id:'agentA'},'agentA'),true);
  assert.equal(agentCanAccess('viewings',{agent_id:'agentA2'},'agentA'),false);
});

test('assignments must be active same-agency members',()=>{
  const store=createTenantStore(seed());
  const lead=store.create('leads',{agency_id:'A',name:'New',phone:'+900000009',assigned_agent_id:'agentA2'},{userId:'mgrA'});
  assert.equal(lead.assigned_agent_id,'agentA2');
  assert.throws(()=>store.create('leads',{agency_id:'A',name:'X',phone:'+900000009',assigned_agent_id:'agentB'},{userId:'ownerA'}),/active member/);
  assert.throws(()=>store.update('properties','pa1',{assigned_agent_id:'ownerB'},{agencyId:'A',userId:'ownerA'}),/active member/);
  const mine=store.create('properties',{agency_id:'A',title:'Agent listing',area:'Lefke'},{userId:'agentA'});
  assert.equal(mine.assigned_agent_id,'agentA');
  assert.equal(canAssign('manager','mgrA','agentA',seed().members.filter(m=>m.agency_id==='A')),true);
});

test('invitation workflow in store: create/duplicate/revoke/resend/expired',()=>{
  const store=createTenantStore(seed());
  assert.throws(()=>store.create('agency_invitations',{agency_id:'A',email:'new@a.com',role:'agent'},{userId:'ownerA'}),/pending invitation already/);
  assert.throws(()=>store.create('agency_invitations',{agency_id:'A',email:'mgr2@a.com',role:'manager'},{userId:'mgrA'}),/cannot invite/);
  assert.throws(()=>store.create('agency_invitations',{agency_id:'A',email:'agent@a.com',role:'agent'},{userId:'ownerA'}),/already a member/);
  const inv=store.create('agency_invitations',{agency_id:'A',email:'Fresh@A.com',role:'agent'},{userId:'mgrA'});
  assert.equal(inv.email,'fresh@a.com'); assert.ok(inv.token); assert.ok(new Date(inv.expires_at)>new Date());
  const oldToken=inv.token; const resent=store.update('agency_invitations',inv.id,{action:'resend'},{agencyId:'A',userId:'ownerA'});
  assert.notEqual(resent.token,oldToken); assert.equal(resent.resend_count,1);
  const revoked=store.update('agency_invitations',inv.id,{action:'revoke'},{agencyId:'A',userId:'ownerA'});
  assert.equal(invitationState(revoked),'revoked');
  assert.throws(()=>store.update('agency_invitations',inv.id,{action:'resend'},{agencyId:'A',userId:'ownerA'}),/revoked/);
  // after revoke, a fresh invitation for the same email is allowed
  assert.ok(store.create('agency_invitations',{agency_id:'A',email:'fresh@a.com',role:'agent'},{userId:'ownerA'}));
});

test('member role/remove via store respects hierarchy',()=>{
  const store=createTenantStore(seed());
  assert.equal(store.update('members','agentA',{role:'agent',status:'suspended'},{agencyId:'A',userId:'mgrA'}).status,'suspended');
  assert.throws(()=>store.list('leads',{agencyId:'A',userId:'agentA'}),/Not a member/);
  assert.throws(()=>store.update('members','mgrA',{role:'agent'},{agencyId:'A',userId:'mgrA'}),/cannot change/);
  assert.throws(()=>store.remove('members','ownerA',{agencyId:'A',userId:'mgrA'}),/cannot remove/);
  assert.equal(store.remove('members','agentA2',{agencyId:'A',userId:'ownerA'}).user_id,'agentA2');
  assert.throws(()=>store.create('members',{agency_id:'A',user_id:'u9',role:'agent'},{userId:'ownerA'}),/invitation/);
});

test('team stats/search/initials',()=>{
  const s=seed();
  assert.deepEqual(memberStats({user_id:'agentA'},s),{leads:1,properties:1,viewings:1,followUps:1});
  assert.equal(filterTeam(s.members,{query:'mgr@'}).length,1);
  assert.equal(filterTeam(s.members,{role:'agent'}).length,3);
  assert.equal(initials({display_name:'Rolland Muhanguzi'}),'RM');
  assert.equal(initials({email:'agent@a.com'}),'AA');
});

test('migration 009 RBAC/RLS/invitations, no weakening',()=>{
  const m=read('supabase/migrations/009_team_rbac.sql');
  for(const needle of [/members add column if not exists status/,/last_active_at/,/properties add column if not exists assigned_agent_id/,
    /agency_invitations add column if not exists revoked_at/,/invitations_one_pending_per_email/,
    /guard_member_change/,/you cannot change your own role/,/managers can only manage agents/,
    /guard_assignment/,/assignee is not an active member/,
    /revoked_at is null and expires_at>now\(\)/,/invitation email does not match/,
    /member_role\(agency_id\)='agent'/,/touch_member_activity/,/Rollback/]) assert.match(m,needle);
  assert.ok(!/disable row level security/i.test(m));
  assert.ok(!/service_role/i.test(m.replace(/no service-role use/,'')));
});

test('API + UI enforce server-side, honest delivery, assignments',()=>{
  const post=read('app/api/crud/[resource]/route.ts');
  const patch=read('app/api/crud/[resource]/[id]/route.ts');
  const shared=read('app/api/crud/_shared.ts');
  const dash=read('app/dashboard/Dashboard.tsx');
  const invite=read('app/invite/page.tsx');
  assert.match(post,/requireMember/); assert.match(post,/canInviteRole/); assert.match(post,/pending invitation already/);
  assert.match(patch,/canManageMember/); assert.match(patch,/action==='revoke'/); assert.match(patch,/action==='resend'/);
  assert.match(patch,/Agents cannot delete/); assert.match(shared,/manual_copy_link/); assert.match(shared,/email_sent/);
  assert.match(dash,/Search team/); assert.match(dash,/Copy invite link/); assert.match(dash,/Resend \(new link\)/);
  assert.match(dash,/nothing is emailed/i); assert.match(dash,/assignSelect\('properties'/);
  assert.match(dash,/assignSelect\('viewings'/); assert.match(dash,/assignSelect\('follow_ups'/);
  assert.match(invite,/expired or revoked/); assert.match(invite,/different email/);
});
