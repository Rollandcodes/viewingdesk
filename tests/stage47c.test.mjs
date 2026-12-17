import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CATEGORY_LABELS,filterOpportunities,briefingStats,allowedTransitions,canManageOpportunity,buildBriefingPrompt,parseBriefing} from '../lib/opportunity-ui.mjs';
import {validateAction,mergeDetection} from '../lib/opportunity-lifecycle.mjs';

const opp=(o={})=>({id:'o1',category:'supply_shortage',title:'Rental demand in Girne with no available inventory',
  status:'detected',priority:'high',priority_score:65,evidence_strength:'Moderate Evidence',
  evidence:{explicit:'5 enquiries stated Girne',missing:'1 excluded',detail:'5 enquiries vs 0 available'},
  counts:{demand:5,available:0,sample:5},recommended_action:'Source listings',assigned_to:null,lead_ids:['l1'],property_ids:[],...o});
const pipe=(basis,amt)=>opp({id:basis,category:'pipeline_opportunities',title:'Recorded Budget at Risk',
  counts:{stalled:2,recordedBudget:amt,currency:'EUR',basis,sample:2}});

test('all six categories labelled, pipeline never revenue',()=>{
  assert.equal(Object.keys(CATEGORY_LABELS).length,6);
  assert.equal(CATEGORY_LABELS.pipeline_opportunities,'Pipeline Opportunities');
  assert.ok(!JSON.stringify(CATEGORY_LABELS).toLowerCase().includes('revenue'));
});
test('filters: category/status groups/evidence/priority/query',()=>{
  const list=[opp(),opp({id:'o2',category:'budget_gap',status:'resolved',priority:'urgent',evidence_strength:'Strong Evidence',title:'Budget gap Lefke'}),
    opp({id:'o3',status:'in_progress',assigned_to:'agent1'})];
  assert.equal(filterOpportunities(list,{status:'open'}).length,2);
  assert.equal(filterOpportunities(list,{status:'closed'}).length,1);
  assert.equal(filterOpportunities(list,{category:'budget_gap'})[0].id,'o2');
  assert.equal(filterOpportunities(list,{evidence:'Strong Evidence'}).length,1);
  assert.equal(filterOpportunities(list,{priority:'urgent'}).length,1);
  assert.equal(filterOpportunities(list,{query:'girne'}).length,2);
  assert.equal(filterOpportunities(list,{query:'nothing'}).length,0);
  assert.equal(filterOpportunities([],{status:'open'}).length,0);
});
test('briefing stats split Recorded Budget at Risk, open only',()=>{
  const s=briefingStats([opp(),pipe('monthly',900),pipe('total',120000),
    opp({id:'x',status:'dismissed',priority:'urgent'})]);
  assert.equal(s.open,3); assert.equal(s.budget.rentMonthly,900);
  assert.equal(s.budget.buyTotal,120000); assert.equal(s.unassigned,3);
  assert.equal(s.byCategory.pipeline_opportunities,2);
});
test('role transitions: agent assigned only, cannot resolve/dismiss/assign',()=>{
  const mine=opp({assigned_to:'agent1',status:'under_review'});
  assert.deepEqual(allowedTransitions('agent','agent1',mine),['action_planned','in_progress']);
  assert.deepEqual(allowedTransitions('agent','other',mine),[]);
  assert.ok(allowedTransitions('manager','m',mine).includes('resolved'));
  assert.equal(canManageOpportunity('agent','other',mine),false);
  assert.equal(validateAction({role:'agent',userId:'agent1',action:'assign',opportunity:mine}).ok,false);
  assert.equal(validateAction({role:'agent',userId:'agent1',action:'create_task',opportunity:mine}).ok,false);
  assert.equal(validateAction({role:'owner',userId:'o',action:'create_task',opportunity:mine}).ok,true);
});
test('re-detection preserves human status/assignment/task (duplicate prevention)',()=>{
  const existing={...opp({status:'in_progress',assigned_to:'agent1',follow_up_id:'f1',detection_count:2,first_detected_at:'2026-12-01'})};
  const merged=mergeDetection(existing,{agency_id:'a',dedupeKey:'k',category:'supply_shortage',title:'t2',
    evidence:{},counts:{},evidenceStrength:'Strong Evidence',priority:'urgent',priorityScore:80,
    recommendedAction:'x',tab:'leads',leadIds:[],propertyIds:[],methodologyVersion:'4.7A.1'});
  assert.equal(merged.status,'in_progress'); assert.equal(merged.assigned_to,'agent1');
  assert.equal(merged.follow_up_id,'f1'); assert.equal(merged.detection_count,3);
});
test('AI briefing prompt has verified evidence only, no ids/names',()=>{
  const prompt=buildBriefingPrompt([opp({lead_ids:['secret-lead-id']})]);
  assert.ok(prompt.includes('5 enquiries')); assert.ok(!prompt.includes('secret-lead-id'));
  assert.ok(prompt.includes('never revenue'));
});
test('AI briefing parse rejects invented numbers, accepts verified',()=>{
  const list=[opp()];
  assert.ok(parseBriefing(JSON.stringify({summary:'5 enquiries in Girne need inventory.',priorities:[],caveats:[]}),list));
  assert.equal(parseBriefing(JSON.stringify({summary:'Demand grew 47% to 900 enquiries.',priorities:[]}),list),null);
  assert.equal(parseBriefing('not json',list),null);
});
test('UI/API wiring: states, credits, isolation, no auto-send/map',()=>{
  const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
  const api=fs.readFileSync('app/api/ai/market-opportunities/route.ts','utf8');
  const ai=fs.readFileSync('lib/ai.ts','utf8');
  for(const t of ['Market Opportunities','AI Briefing','Evidence Strength','Recorded Budget at Risk',
    'No market opportunities detected yet','Loading market opportunities','Refresh detection',
    'Create follow-up task','no duplicate created','Limited Evidence'])assert.ok(dash.includes(t),t);
  assert.ok(api.includes("eq('agency_id',agencyId)")); // agency isolation + RLS
  assert.ok(api.includes('Not a member of this agency'));
  assert.ok(ai.includes("p_feature:'market_opportunities'")); // existing credit accounting
  assert.ok(ai.includes('release_ai_reservation')); // AI failure releases credits
  assert.ok(ai.includes('provider_key_missing'));
  assert.ok(!/demand map|heatmap/i.test(dash.slice(dash.indexOf('opp-rentra'),dash.indexOf('insights-rentra'))));
});
test('mobile consolidation: no duplicate nav/actions/empty cards',()=>{
  const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
  const css=fs.readFileSync('app/dashboard/dashboard.css','utf8');
  assert.ok(dash.includes("'dup-mobile'")&&css.includes('.dup-mobile{display:none}'));
  assert.ok(dash.includes("{navOpen?'Close':'More'}"));
  assert.ok(dash.includes("{session&&<div className='top-actions'>")); // signed-out: banner CTA only
  assert.ok(dash.includes("{session&&!agency&&<a href='/onboarding'>Create agency</a>}"));
  assert.ok(!dash.includes("empty('No enquiries in this period yet.')"));
  assert.ok(dash.includes("smartRecs.length>0&&<section className='panel' aria-label='Smart follow-up"));
  assert.ok(dash.includes('Nothing needs action right now.</p>'));
});
