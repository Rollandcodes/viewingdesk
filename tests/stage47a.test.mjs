import test from 'node:test';import assert from 'node:assert/strict';
import {detectMarketOpportunities,evidenceStrength,priorityScore,OPPORTUNITY_CATEGORIES} from '../lib/market-opportunities.mjs';
const NOW=Date.parse('2026-12-17T12:00:00Z');const DAY=864e5;
const range={start:NOW-30*DAY,end:NOW};
const lead=(id,over={})=>({id,area:'Girne',intent:'rent',budget:600,currency:'EUR',status:'contacted',created_at:new Date(NOW-2*DAY).toISOString(),...over});
const prop=(id,over={})=>({id,title:id,area:'Girne',listing_type:'rent',rent:600,price:null,currency:'EUR',status:'available',property_type:'apartment',created_at:new Date(NOW-5*DAY).toISOString(),...over});
const run=(over={})=>detectMarketOpportunities({market:'northern_cyprus',range,now:NOW,...over});
const cat=(r,c)=>r.opportunities.filter(o=>o.category===c);

test('zero data: no opportunities, insufficient flagged, no fabrication',()=>{
  const r=run();assert.equal(r.opportunities.length,0);assert.equal(r.insufficient,true);
  assert.deepEqual(Object.keys(r.summary),OPPORTUNITY_CATEGORIES);});
test('supply shortage zero inventory',()=>{
  const r=run({leads:[lead('a'),lead('b'),lead('c')]});
  const [o]=cat(r,'supply_shortage');assert.ok(o);assert.equal(o.counts.available,0);
  assert.equal(o.evidenceStrength,'Limited Evidence');assert.match(o.dedupeKey,/Girne:rent/);});
test('supply shortage limited inventory ratio+gap, not when balanced',()=>{
  const leads=Array.from({length:6},(_,i)=>lead('l'+i));
  assert.equal(cat(run({leads,properties:[prop('p1')]}),'supply_shortage').length,1);
  assert.equal(cat(run({leads,properties:[prop('p1'),prop('p2'),prop('p3')]}),'supply_shortage').length,0);});
test('rent and sales never combined',()=>{
  const r=run({leads:[lead('a'),lead('b',{intent:'buy',budget:150000}),lead('c',{intent:'buy',budget:160000})]});
  assert.equal(cat(r,'supply_shortage').length,1);
  assert.match(cat(r,'supply_shortage')[0].dedupeKey,/buy/);});
test('south market towns only, north area excluded',()=>{
  const r=detectMarketOpportunities({market:'republic_of_cyprus',range,now:NOW,
    leads:[lead('a',{area:'Limassol'}),lead('b',{area:'Limassol'}),lead('c',{area:'Girne'}),lead('d',{area:'Girne'})]});
  const s=cat(r,'supply_shortage');assert.equal(s.length,1);assert.match(s[0].title,/Limassol/);
  assert.equal(r.missing.area,2);});
test('budget gap separate bands, currency mismatch excluded',()=>{
  const leads=[lead('a',{budget:500}),lead('b',{budget:550}),lead('c',{budget:500,currency:'TRY'})];
  const r=run({leads,properties:[prop('p',{rent:1400})]});
  const g=cat(r,'budget_gap');assert.equal(g.length,1);assert.equal(g[0].counts.demand,2);});
test('property type is inferred, missing kept visible',()=>{
  const leads=[lead('a',{property_id:'p1'}),lead('b',{property_id:'p1'}),lead('c')];
  const r=run({leads,properties:[prop('p1',{status:'archived'})]});
  const [o]=cat(r,'property_type_demand');assert.ok(o);
  assert.equal(o.evidence.explicit,null);assert.match(o.evidence.inferred,/not a stated preference/);
  assert.match(o.evidence.missing,/1 enquiries/);});
test('intent shift needs denominators >=5 and >=15pp',()=>{
  const prev={start:NOW-60*DAY,end:NOW-30*DAY};
  const old=Array.from({length:10},(_,i)=>lead('o'+i,{intent:i<2?'buy':'rent',created_at:new Date(NOW-40*DAY).toISOString()}));
  const cur=Array.from({length:10},(_,i)=>lead('c'+i,{intent:i<8?'buy':'rent',budget:i<8?150000:600}));
  const r=run({leads:[...old,...cur],previousRange:prev});
  assert.ok(cat(r,'buyer_rental_demand').length>=1);
  const small=run({leads:cur.slice(0,4),previousRange:prev});
  assert.equal(cat(small,'buyer_rental_demand').length,0);});
test('inventory performance stale only, linked interest excludes',()=>{
  const old=prop('old',{created_at:new Date(NOW-40*DAY).toISOString()});
  const fresh=prop('fresh');
  const r=run({properties:[old,fresh]});assert.equal(cat(r,'inventory_performance')[0].counts.stale,1);
  const r2=run({properties:[old],leads:[lead('a',{property_id:'old'})]});
  assert.equal(cat(r2,'inventory_performance').length,0);});
test('pipeline recorded budget at risk, never revenue, follow-up excludes',()=>{
  const stalled=lead('a',{status:'new',budget:700,created_at:new Date(NOW-3*DAY).toISOString()});
  const r=run({leads:[stalled]});
  const [o]=cat(r,'pipeline_opportunities');assert.ok(o);
  assert.match(o.title,/Recorded Budget at Risk/);assert.match(o.evidence.detail,/never actual or forecast revenue/);
  assert.equal(o.counts.recordedBudget,700);assert.equal(o.counts.basis,'monthly');
  const r2=run({leads:[stalled],followUps:[{lead_id:'a',status:'open'}]});
  assert.equal(cat(r2,'pipeline_opportunities').length,0);});
test('buy pipeline basis total, closed leads excluded',()=>{
  const b=lead('a',{intent:'buy',budget:200000,status:'contacted',created_at:new Date(NOW-4*DAY).toISOString()});
  const closed=lead('b',{intent:'buy',budget:300000,status:'closed',created_at:new Date(NOW-4*DAY).toISOString()});
  const [o]=cat(run({leads:[b,closed]}),'pipeline_opportunities');
  assert.equal(o.counts.recordedBudget,200000);assert.equal(o.counts.basis,'total');});
test('evidence strength labels are quality not probability',()=>{
  assert.equal(evidenceStrength(10),'Strong Evidence');
  assert.equal(evidenceStrength(5),'Moderate Evidence');
  assert.equal(evidenceStrength(1),'Limited Evidence');});
test('priority formula capped and deterministic dedupe keys',()=>{
  assert.ok(priorityScore('supply_shortage',100)<=100);
  const leads=[lead('a'),lead('b')];
  assert.deepEqual(run({leads}).opportunities.map(o=>o.dedupeKey),
    run({leads}).opportunities.map(o=>o.dedupeKey));});
test('invalid dates and missing fields do not crash or invent',()=>{
  const r=run({leads:[{id:'x',created_at:'nope'},lead('a')],properties:[{id:'p'}]});
  assert.ok(Array.isArray(r.opportunities));});
