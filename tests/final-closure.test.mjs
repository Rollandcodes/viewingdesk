import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {MARKETS,marketLabel,memberLabel,isFollowUpOpen,followUpState,cyprusLocalToUtc,defaultLocalTime,viewingNames,dashboardStats,createTenantStore} from '../lib/domain.mjs';
import {validateAgencyInput,MARKET_OPTIONS} from '../lib/agency.mjs';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('D1 markets distinct + validated',()=>{
  assert.equal(MARKET_OPTIONS.length,2);
  assert.notEqual(MARKETS.northern_cyprus.timezone,MARKETS.republic_of_cyprus.timezone);
  assert.equal(MARKETS.northern_cyprus.phonePrefix,'+90');
  assert.equal(MARKETS.republic_of_cyprus.phonePrefix,'+357');
  assert.equal(validateAgencyInput('Test Agency','','northern_cyprus').market,'northern_cyprus');
  assert.equal(validateAgencyInput('Test Agency','','republic_of_cyprus').ok,true);
  assert.equal(validateAgencyInput('Test Agency','','cyprus').ok,false);
  assert.match(marketLabel('republic_of_cyprus'),/Republic/);
  const ob=read('app/onboarding/page.tsx');
  assert.match(ob,/Choose your market/); assert.match(ob,/agency_market:market/);
});
test('D3 Cyprus wall time converts to UTC winter and summer',()=>{
  assert.equal(cyprusLocalToUtc('2026-12-17T09:00'),'2026-12-17T07:00:00.000Z');
  assert.equal(cyprusLocalToUtc('2026-07-17T09:00'),'2026-07-17T06:00:00.000Z');
  assert.equal(cyprusLocalToUtc('junk'),'');
  const d=defaultLocalTime(new Date('2026-12-16T18:00:00Z'),9);
  assert.ok(new Date(cyprusLocalToUtc(d))>new Date('2026-12-16T18:00:00Z'));
  assert.match(d,/T09:00$/);
});
test('D3 follow-up never silently completed; stats exclude completed',()=>{
  const now=new Date('2026-12-17T12:00:00Z');
  assert.equal(followUpState({due_utc:'2026-12-18T07:00:00Z',completed_at:null,sent_at:null},now),'due');
  assert.equal(followUpState({due_utc:'2026-12-16T07:00:00Z'},now),'overdue');
  assert.equal(followUpState({due_utc:'2026-12-16T07:00:00Z',completed_at:'2026-12-16T08:00:00Z'},now),'completed');
  assert.equal(isFollowUpOpen({completed_at:null,sent_at:null}),true);
  const s=dashboardStats({now,followUps:[{due_utc:'2026-12-16T07:00:00Z',completed_at:'2026-12-16T08:00:00Z'},{due_utc:'2026-12-16T07:00:00Z'}]});
  assert.equal(s.pendingFollowUps,1);
  const dash=read('app/dashboard/Dashboard.tsx');
  assert.match(dash,/completed_at:null,sent_at:null/);
  assert.match(dash,/Choose a future due date/);
});
test('D2 dashboard refreshes on tab/focus/visibility/poll, no-store',()=>{
  const dash=read('app/dashboard/Dashboard.tsx');
  assert.match(dash,/cache:'no-store'/);
  assert.match(dash,/addEventListener\('focus'/);
  assert.match(dash,/visibilitychange/);
  assert.match(dash,/setInterval/);
  assert.match(dash,/>Refresh</);
});
test('D4 viewing names + D5 human member labels, no raw ids',()=>{
  const n=viewingNames({lead_id:'l1',property_id:'p1'},[{id:'l1',name:'Amina'}],[{id:'p1',title:'2-bed Lefke'}]);
  assert.deepEqual(n,{lead:'Amina',property:'2-bed Lefke'});
  assert.equal(viewingNames({lead_id:'x'},[],[]).property,'No property linked');
  assert.match(memberLabel({user_id:'u1',role:'owner',email:'a@b.com'},{id:'u1',email:'a@b.com'}),/a@b\.com \(you\)/);
  assert.equal(memberLabel({user_id:'abcdef123',role:'agent'},null),'agent member · agent');
  const dash=read('app/dashboard/Dashboard.tsx');
  assert.ok(!dash.includes('String(m.user_id).slice'));
});
test('VD-01 tenant store isolation both directions, all core resources',()=>{
  const seed={members:[{agency_id:'A',user_id:'ua',role:'owner'},{agency_id:'B',user_id:'ub',role:'owner'},{agency_id:'A',user_id:'agentA',role:'agent'}],
    leads:[{id:'la',agency_id:'A',name:'A lead',phone:'+900000000'},{id:'lb',agency_id:'B',name:'B lead',phone:'+357000000'}],
    properties:[{id:'pa',agency_id:'A',title:'A',area:'Lefke'},{id:'pb',agency_id:'B',title:'B',area:'Limassol'}],
    viewings:[{id:'va',agency_id:'A',lead_id:'la',time_utc:'2027-01-01T09:00:00Z'},{id:'vb',agency_id:'B',lead_id:'lb',time_utc:'2027-01-01T09:00:00Z'}],
    follow_ups:[{id:'fa',agency_id:'A',lead_id:'la',due_utc:'2027-01-01T09:00:00Z'},{id:'fb',agency_id:'B',lead_id:'lb',due_utc:'2027-01-01T09:00:00Z'}],
    property_images:[{id:'ia',agency_id:'A',property_id:'pa',storage_path:'A/pa/x.jpg'},{id:'ib',agency_id:'B',property_id:'pb',storage_path:'B/pb/x.jpg'}],
    agency_invitations:[{id:'na',agency_id:'A',email:'x@y.com'},{id:'nb',agency_id:'B',email:'x@y.com'}]};
  const store=createTenantStore(seed);
  for(const [mine,other,me,otherId] of [['A','B','ua','lb'],['B','A','ub','la']]){
    for(const r of ['leads','properties','viewings','follow_ups','property_images','agency_invitations']){
      const rows=store.list(r,{agencyId:mine,userId:me});
      assert.ok(rows.every(x=>x.agency_id===mine),`${r} leak`);
      assert.throws(()=>store.list(r,{agencyId:other,userId:me}),/Not a member/);
      assert.throws(()=>store.update(r,rows[0].id,{agency_id:other},{agencyId:other,userId:me}),/Not a member/);
      assert.throws(()=>store.remove(r,rows[0].id,{agencyId:other,userId:me}),/Not a member/);
    }
    assert.throws(()=>store.create('leads',{agency_id:other,name:'x',phone:'+900000000'},{userId:me}),/Not a member/);
  }
  // role permissions: agent cannot invite or manage members
  assert.throws(()=>store.create('agency_invitations',{agency_id:'A',email:'z@y.com'},{userId:'agentA'}),/Role cannot/);
  assert.throws(()=>store.create('members',{agency_id:'A',user_id:'u9',role:'agent'},{userId:'agentA'}),/Role cannot/);
});
test('migration 007 market RPC, names, invite safety, RLS intact',()=>{
  const m=read('supabase/migrations/007_final_closure.sql');
  assert.match(m,/agency_market not in \('northern_cyprus','republic_of_cyprus'\)/);
  assert.match(m,/Asia\/Famagusta/); assert.match(m,/Asia\/Nicosia/);
  assert.match(m,/profiles_co_member_read/);
  assert.match(m,/invitation email does not match/);
  assert.match(m,/on conflict\(agency_id,user_id\) do nothing/);
  assert.ok(!/disable row level security/i.test(m));
  assert.match(m,/Rollback/);
});
