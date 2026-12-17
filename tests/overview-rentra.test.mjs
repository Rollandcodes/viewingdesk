import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {marketIntelligence,normaliseTown,sparkline} from '../lib/market-intelligence.mjs';
const now=Date.now(), range={start:now-30*864e5,end:now};
const lead=(area,intent,budget,extra={})=>({area,intent,budget,currency:'EUR',status:'new',created_at:new Date(now-864e5).toISOString(),...extra});
test('town normalisation stays in agency market, aliases work',()=>{
  assert.equal(normaliseTown('Kyrenia','northern_cyprus'),'Girne');
  assert.equal(normaliseTown('Limassol','northern_cyprus'),null);
  assert.equal(normaliseTown('','republic_of_cyprus'),null);});
test('MI: counts, shares hidden <5, unrecognised kept, shortage + opportunity',()=>{
  const leads=[lead('Girne','rent',600),lead('Girne','rent',800),lead('Lefke','buy',150000),lead('Nowhere','general',null)];
  const props=[{id:'p1',area:'Lefke',status:'available',available:true,property_type:'apartment'}];
  const mi=marketIntelligence({leads,properties:props,market:'northern_cyprus',range});
  assert.equal(mi.total,4); assert.equal(mi.townRows[0].label,'Girne');
  assert.equal(mi.townRows[0].share,null);
  assert.ok(mi.townRows.some(r=>r.unrecognised&&r.count===1));
  assert.equal(mi.intentRows.find(r=>r.key==='general').count,1);
  assert.equal(mi.budget.rent.bands[1].count,1);
  assert.equal(mi.budget.buy.bands[1].count,1);
  assert.ok(mi.paired.find(r=>r.label==='Girne').shortage);
  assert.ok(mi.opportunities.some(o=>/Girne/.test(o.title)&&o.evidence&&o.confidence));
  assert.ok(mi.typeRows.some(r=>r.label==='Type not recorded'));});
test('MI: shares shown at >=5, sparkline real buckets only',()=>{
  const leads=Array.from({length:6},()=>lead('Limassol','rent',900));
  const mi=marketIntelligence({leads,properties:[],market:'republic_of_cyprus',range});
  assert.equal(mi.townRows[0].share,100);
  assert.equal(sparkline(leads,range).reduce((a,b)=>a+b,0),6);
  assert.deepEqual(sparkline(leads,{start:null,end:now}),[]);});
test('overview RENTRA: no map, MI + AI briefing present, palette',()=>{
  const dash=fs.readFileSync(new URL('../app/dashboard/Dashboard.tsx',import.meta.url),'utf8');
  const css=fs.readFileSync(new URL('../app/dashboard/dashboard.css',import.meta.url),'utf8');
  assert.match(dash,/Market Intelligence/); assert.match(dash,/AI briefing/);
  assert.doesNotMatch(dash,/Demand Map|heatmap/i);
  assert.match(css,/#F7F6F1/i); assert.match(css,/#F3D98A/i);});
