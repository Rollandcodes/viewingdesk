import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {computeInsights,attentionSignals,usageInsights,buildInsightsPrompt,parseInsightsSummary,validateSummaryRequest,insightRange} from '../lib/insights.mjs';
const now=new Date('2026-12-17T12:00:00Z');
const iso=d=>new Date(now.getTime()-d*864e5).toISOString();
const data={leads:[
 {id:'l1',name:'A',status:'new',created_at:iso(1),property_id:'p1',assigned_agent_id:'u1'},
 {id:'l2',name:'B',status:'contacted',created_at:iso(2),property_id:'p1',assigned_agent_id:'u1'},
 {id:'l3',name:'C',status:'closed',created_at:iso(20),assigned_agent_id:'u2'}],
 properties:[{id:'p1',title:'Lefke flat',status:'available',description:''}],
 property_images:[],
 viewings:[{id:'v1',lead_id:'l2',property_id:'p1',agent_id:'u1',status:'completed',created_at:iso(1)},
  {id:'v2',lead_id:'l1',property_id:'p1',agent_id:'u1',status:'requested',created_at:iso(0)}],
 follow_ups:[{id:'f1',lead_id:'l2',assigned_agent_id:'u1',status:'open',due_utc:iso(1),created_at:iso(3)}],
 conversations:[{id:'c1',lead_id:'l2'}],
 messages:[{id:'m1',conversation_id:'c1',direction:'outbound',delivery:'recorded_sent',created_at:new Date(Date.parse(iso(2))+2*36e5).toISOString()},
  {id:'m2',conversation_id:'c1',direction:'outbound',delivery:'draft',created_at:iso(2)}],
 members:[{user_id:'u1',role:'agent',display_name:'Agent A',status:'active'},{user_id:'u2',role:'owner',display_name:'Owner',status:'active'}]};
test('4.6 metrics, comparison, first response excludes drafts, insufficient data',()=>{
  const i=computeInsights(data,'weekly',now,'owner','u2');
  assert.equal(i.current.enquiries,2); assert.equal(i.previous.enquiries,0); assert.equal(i.enquiryTrend,2);
  assert.equal(i.current.unanswered,1); assert.equal(i.current.firstResponse.medianHours,2);
  assert.match(i.current.enquiryToViewing,/Not enough data/);
  assert.equal(i.overdueFollowUps,1); assert.equal(i.awaitingConfirmation,1);
  assert.equal(insightRange('daily',now).days,1); assert.equal(insightRange('bogus',now).period,'weekly');});
test('4.6 attention signals + recommendations evidence, rule-based',()=>{
  const i=computeInsights(data,'weekly',now,'owner','u2');
  const kinds=i.signals.map(s=>s.kind);
  assert.ok(kinds.includes('unanswered_enquiry')&&kinds.includes('overdue_followup')&&kinds.includes('viewing_awaiting_confirmation'));
  assert.ok(i.recommendations.every(r=>r.evidence&&r.reason&&r.action&&r.source==='rule-based'));
  assert.ok(attentionSignals(data,now).every(s=>s.source==='rule-based'));});
test('4.6 agent sees only own team row; fair team metrics',()=>{
  const i=computeInsights(data,'weekly',now,'agent','u1');
  assert.equal(i.team.length,1); assert.equal(i.team[0].user_id,'u1');
  assert.equal(i.team[0].followUpsOverdue,1);});
test('4.6 usage aggregation, failed, estimated cost honesty',()=>{
  const u=usageInsights([
   {status:'completed',feature:'agency_insights',provider:'anthropic',model:'m',agency_id:'a1',credits_consumed:2,estimated_cost_usd:0.01,created_at:iso(0)},
   {status:'failed',feature:'lead_assistant',provider:'anthropic',model:'m',agency_id:'a1',credits_consumed:0,estimated_cost_usd:0,created_at:iso(0)}],
   {monthly_allowance:200,additional_balance:0,reserved_credits:1});
  assert.equal(u.requests,1); assert.equal(u.failed,1); assert.equal(u.remaining,197);
  assert.match(u.costNote,/not an invoiced/); assert.equal(u.byFeature.agency_insights.credits,2);});
test('4.6 prompt aggregates only, no personal data; unsupported claims rejected',()=>{
  const i=computeInsights(data,'weekly',now,'owner','u2');
  const prompt=buildInsightsPrompt(i,'weekly');
  assert.ok(!prompt.includes('Agent A')); assert.match(prompt,/never invent statistics/i);
  assert.ok(parseInsightsSummary(JSON.stringify({summary:'2 enquiries, 1 unanswered.',interpretation:'',actions:['Reply'],caveats:[]}),i));
  assert.equal(parseInsightsSummary(JSON.stringify({summary:'Revenue grew 999 percent.',actions:[]}),i),null);
  assert.equal(validateSummaryRequest({kind:'team',period:'monthly'}).kind,'team');});
test('4.6 API isolation/roles/credits + AI tab UI wiring',()=>{
  const route=fs.readFileSync('app/api/ai/insights/route.ts','utf8');
  assert.match(route,/Not a member/); assert.match(route,/scopeData/); assert.match(route,/eq\('agency_id',agencyId\)/);
  const ai=fs.readFileSync('lib/ai.ts','utf8');
  assert.match(ai,/agency_insights/); assert.match(ai,/provider_key_missing/); assert.match(ai,/release_ai_reservation/);
  const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
  assert.match(dash,/Agency insights/); assert.match(dash,/Attention signals \(rule-based\)/);
  assert.match(dash,/Generate AI summary/); assert.match(dash,/not a ranking of employee quality/);
  assert.match(dash,/AI usage & cost/);});
