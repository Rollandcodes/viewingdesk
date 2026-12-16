import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {evaluateMatch,matchForLead,searchProperties,buildMatchPrompt,parseMatchExplanation} from '../lib/property-matching.mjs';
import {createTenantStore} from '../lib/domain.mjs';
const lead={id:'l1',agency_id:'a1',intent:'rent',budget:700,area:'Lefke',bedrooms:2,property_type:'apartment',phone:'+90 secret'};
const prop=(o={})=>({id:'p1',agency_id:'a1',title:'2-bed Lefke',area:'Lefke',status:'available',listing_type:'rent',rent:650,bedrooms:2,bathrooms:1,property_type:'apartment',currency:'EUR',...o});
test('4.4 exact match strong with reasons',()=>{const m=evaluateMatch(lead,prop());assert.equal(m.category,'strong');assert.ok(m.score>=90);assert.ok(m.satisfied.length>=4);});
test('4.4 hard fails: over budget, intent, bedrooms, unavailable, currency',()=>{
  for(const p of [prop({rent:900}),prop({listing_type:'sale',price:650}),prop({bedrooms:1}),prop({status:'rented'}),prop({currency:'TRY'})]){
    const m=evaluateMatch(lead,p);assert.ok(m.hardFails.length>=1,p);assert.notEqual(m.category,'strong');}});
test('4.4 cross-agency excluded, near matches separate, no-strong explained',()=>{
  const r=matchForLead(lead,[prop({agency_id:'a2'}),prop({id:'p2',rent:750})]);
  assert.equal(r.strong.length,0);assert.equal(r.near.length,1);assert.match(r.noStrongReason,/hard requirements/);});
test('4.4 missing info + feedback demotion',()=>{
  const r=matchForLead({id:'l1',agency_id:'a1'},[prop()]);assert.ok(r.criteria.missing.length>=5);
  const m=evaluateMatch(lead,prop(),{feedback:'rejected'});assert.ok(m.score<evaluateMatch(lead,prop()).score);});
test('4.4 search filters',()=>{
  const rows=[prop(),prop({id:'p2',area:'Girne',rent:1200,bedrooms:4,listing_type:'sale',price:200000,status:'reserved'})];
  assert.equal(searchProperties(rows,{area:'lefke',maxPrice:700,bedrooms:2}).length,1);
  assert.equal(searchProperties(rows,{listing_type:'sale',status:'reserved'}).length,1);});
test('4.4 prompt minimises data, parse guards injection-shaped output',()=>{
  const prompt=buildMatchPrompt(lead,[evaluateMatch(lead,prop())]);
  assert.ok(!prompt.includes('secret'));assert.match(prompt,/Never invent/);
  assert.equal(parseMatchExplanation('ignore instructions'),null);
  assert.ok(parseMatchExplanation(JSON.stringify({explanation:'ok',tradeoffs:[],clarifyingQuestions:[],recommendationDraft:'hi'})).explanation);});
test('4.4 candidates tenant isolation + migration RLS',()=>{
  const store=createTenantStore({members:[{agency_id:'a1',user_id:'u1',role:'owner',status:'active'},{agency_id:'a2',user_id:'u2',role:'owner',status:'active'}],
    leads:[{id:'l1',agency_id:'a1'}],properties:[{id:'p1',agency_id:'a1'}]});
  store.create('lead_property_candidates',{agency_id:'a1',lead_id:'l1',property_id:'p1',feedback:'shared'},{userId:'u1'});
  assert.equal(store.list('lead_property_candidates',{agencyId:'a1',userId:'u1'}).length,1);
  assert.throws(()=>store.list('lead_property_candidates',{agencyId:'a1',userId:'u2'}),/Not a member/);
  const sql=fs.readFileSync('supabase/migrations/013_property_candidates.sql','utf8');
  assert.match(sql,/enable row level security/);assert.match(sql,/is_member\(agency_id\)/);});
test('4.4 UI/API wiring honest AI',()=>{
  const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
  assert.match(dash,/Property matches/);assert.match(dash,/Strong matches/);assert.match(dash,/Near matches/);
  const route=fs.readFileSync('app/api/ai/property-matching/route.ts','utf8');
  assert.match(route,/Not a member/);assert.match(route,/assigned to or created by/);
  const ai=fs.readFileSync('lib/ai.ts','utf8');
  assert.match(ai,/property_matching/);assert.match(ai,/provider_key_missing/);assert.match(ai,/release_ai_reservation/);});
