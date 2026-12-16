import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import {can,validateRecord,filterLeads,dashboardStats,createTenantStore,CRUD_RESOURCES} from '../lib/domain.mjs';
import {scoreLead} from '../lib/core.mjs';

test('scoring weights 35/25/25/15, categories, explainable',()=>{
  const s=scoreLead({name:'A B',phone:'+90533',area:'Lefke',budget:400,moveIn:new Date(Date.now()+3*864e5).toISOString(),language:'en',preferredViewingTime:'tomorrow 11:00'});
  assert.equal(s.score,100); assert.equal(s.priority,'high'); assert.equal(s.band,'hot');
  const mid=scoreLead({name:'A',phone:'+1',area:'Lefke',budget:300,moveIn:new Date(Date.now()+30*864e5).toISOString(),language:'tr'});
  assert.equal(mid.priority,'medium');
  assert.ok(s.reasons.join(' ').includes('+35'));
});
test('role permissions',()=>{
  assert.ok(can('owner','billing:manage')); assert.ok(can('manager','analytics:read'));
  assert.ok(!can('agent','billing:manage')); assert.ok(!can('agent','members:manage')); assert.ok(can('super_admin','platform:manage'));
});
test('CRUD validation per resource',()=>{
  assert.ok(validateRecord('properties',{agency_id:'a'}).title);
  assert.equal(Object.keys(validateRecord('properties',{agency_id:'a',title:'Flat',area:'Lefke',rent:350,bedrooms:2})).length,0);
  assert.ok(validateRecord('viewings',{agency_id:'a',lead_id:'l',time_utc:'nope'}).time_utc);
  assert.ok(validateRecord('nope',{}).resource);
});
test('tenant isolation: agency A cannot list/update/delete agency B rows',()=>{
  const store=createTenantStore({members:[
    {agency_id:'A',user_id:'u1',role:'owner'},{agency_id:'B',user_id:'u2',role:'owner'}]});
  const mine=store.create('properties',{agency_id:'A',title:'Mine',area:'Lefke'},{userId:'u1'});
  store.create('properties',{agency_id:'B',title:'Theirs',area:'Girne'},{userId:'u2'});
  assert.deepEqual(store.list('properties',{agencyId:'A',userId:'u1'}).map(p=>p.title),['Mine']);
  assert.throws(()=>store.list('properties',{agencyId:'B',userId:'u1'}),/Not a member/);
  assert.throws(()=>store.update('properties',mine.id,{title:'x'},{agencyId:'B',userId:'u2'}),/Not found/);
  assert.throws(()=>store.remove('properties',mine.id,{agencyId:'B',userId:'u2'}),/Not found/);
  assert.throws(()=>store.create('members',{agency_id:'A',user_id:'u9',role:'agent'},{userId:'u2'}),/Not a member/);
});
test('agent cannot manage members/subscriptions, owner can',()=>{
  const store=createTenantStore({members:[{agency_id:'A',user_id:'agent1',role:'agent'},{agency_id:'A',user_id:'owner1',role:'owner'}]});
  assert.throws(()=>store.create('subscriptions',{agency_id:'A',plan:'starter'},{userId:'agent1'}),/Role cannot/);
  assert.ok(store.create('subscriptions',{agency_id:'A',plan:'starter'},{userId:'owner1'}).id);
});
test('dashboard stats + lead filtering from real records',()=>{
  const leads=[{name:'Amina',phone:'1',area:'Lefke',status:'new',score:90},{name:'Deniz',phone:'2',area:'Girne',status:'closed',score:40}];
  const stats=dashboardStats({leads,viewings:[{status:'confirmed'},{status:'requested'}],followUps:[{due_utc:new Date(Date.now()-1000).toISOString()}]});
  assert.equal(stats.highPriority,1); assert.equal(stats.pendingFollowUps,1); assert.equal(stats.viewingConversion,50);
  assert.equal(filterLeads(leads,{query:'amina'}).length,1);
  assert.equal(filterLeads(leads,{status:'closed'}).length,1);
});
test('expanded schema: tables, RLS, roles, RPC, no secrets',()=>{
  const sql=fs.readFileSync(new URL('../supabase/migrations/002_phase1.sql',import.meta.url),'utf8')+fs.readFileSync(new URL('../supabase/migrations/006_pilot_readiness.sql',import.meta.url),'utf8')+fs.readFileSync(new URL('../supabase/migrations/013_property_candidates.sql',import.meta.url),'utf8');
  for(const t of ['profiles','property_images','lead_events','conversations','messages','agent_availability','notifications','consents','subscriptions','invoices','integrations','audit_logs'])
    assert.match(sql,new RegExp(`create table if not exists ${t}`),t);
  assert.match(sql,/enable row level security/);
  assert.match(sql,/has_role\(agency_id,array\['owner'\]\)/);
  assert.match(sql,/create or replace function create_agency/);
  assert.match(sql,/on_auth_user_created/);
  assert.match(sql,/is_platform_admin/);
  assert.doesNotMatch(sql,/(service_role|sk-ant|AKIA|password\s*=)/i);
  for(const r of Object.keys(CRUD_RESOURCES)) assert.ok(sql.includes(r)||r==='members',r);
});
test('API routes require bearer + RLS client, no service key in CRUD',()=>{
  for(const f of ['../app/api/crud/[resource]/route.ts','../app/api/crud/[resource]/[id]/route.ts','../app/api/crud/_shared.ts','../app/api/me/route.ts']){
    const s=fs.readFileSync(new URL(f,import.meta.url),'utf8');
    assert.match(s,/userClient|requireMember/); assert.doesNotMatch(s,/serviceClient|SERVICE_ROLE/);
  }
});
