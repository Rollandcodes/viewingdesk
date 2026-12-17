import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {canTransition,validateAction,mergeDetection,planTask,OPPORTUNITY_STATUSES}
  from '../lib/opportunity-lifecycle.mjs';
const opp={id:'o1',agency_id:'a1',status:'detected',assigned_to:'agent1',follow_up_id:null,
  title:'Rental demand in Girne',recommended_action:'Source listings.',lead_ids:['l1']};

test('lifecycle transitions incl reopen, no skipping to resolved from detected',()=>{
  assert.equal(OPPORTUNITY_STATUSES.length,6);
  assert.ok(canTransition('detected','under_review'));
  assert.ok(!canTransition('detected','resolved'));
  assert.ok(canTransition('in_progress','resolved'));
  assert.ok(canTransition('resolved','under_review'));
  assert.ok(canTransition('dismissed','under_review'));
});
test('permissions: manager all, agent assigned-only, no agent resolve/assign',()=>{
  assert.ok(validateAction({role:'manager',userId:'m',action:'transition',opportunity:{...opp,status:'in_progress'},to:'resolved'}).ok);
  assert.ok(!validateAction({role:'agent',userId:'agent1',action:'transition',opportunity:{...opp,status:'in_progress'},to:'resolved'}).ok);
  assert.ok(validateAction({role:'agent',userId:'agent1',action:'transition',opportunity:opp,to:'under_review'}).ok);
  assert.ok(!validateAction({role:'agent',userId:'other',action:'transition',opportunity:opp,to:'under_review'}).ok);
  assert.ok(!validateAction({role:'agent',userId:'agent1',action:'assign',opportunity:opp}).ok);
  assert.ok(!validateAction({role:'agent',userId:'agent1',action:'create_task',opportunity:opp}).ok);
});
test('re-detection preserves human status/assignment/task, refreshes evidence',()=>{
  const existing={...opp,status:'in_progress',detection_count:2,first_detected_at:'2026-12-01T00:00:00Z',follow_up_id:'f1'};
  const detected={agency_id:'a1',dedupeKey:'supply_shortage:Girne:rent',category:'supply_shortage',
    title:'Updated',evidence:{detail:'5 vs 0'},counts:{demand:5},evidenceStrength:'Moderate Evidence',
    priority:'high',priorityScore:65,recommendedAction:'Act',tab:'properties',leadIds:['l1','l2'],
    propertyIds:[],methodologyVersion:'4.7A.1'};
  const row=mergeDetection(existing,detected,new Date('2026-12-17T00:00:00Z'));
  assert.equal(row.status,'in_progress');assert.equal(row.assigned_to,'agent1');
  assert.equal(row.follow_up_id,'f1');assert.equal(row.detection_count,3);
  assert.equal(row.title,'Updated');assert.equal(row.first_detected_at,'2026-12-01T00:00:00Z');
  const fresh=mergeDetection(null,detected,new Date('2026-12-17T00:00:00Z'));
  assert.equal(fresh.status,'detected');assert.equal(fresh.detection_count,1);
});
test('task plan creates follow_up payload, idempotent when task exists',()=>{
  const p=planTask(opp,{assignee:'agent1',now:new Date('2026-12-17T00:00:00Z')});
  assert.equal(p.existing,false);assert.equal(p.payload.lead_id,'l1');
  assert.equal(p.payload.assigned_agent_id,'agent1');
  assert.ok(p.payload.message.includes('Market opportunity'));
  assert.equal(planTask({...opp,follow_up_id:'f9'}).existing,true);
});
test('migration 016: unique dedupe, RLS roles, guard trigger, statuses',()=>{
  const sql=fs.readFileSync(new URL('../supabase/migrations/016_market_opportunities.sql',import.meta.url),'utf8');
  for(const s of['unique(agency_id,dedupe_key)','enable row level security',
    "has_role(agency_id,array['owner','manager'])",'assigned_to=auth.uid()',
    'guard_opportunity_change','under_review','action_planned','in_progress',
    'resolved','dismissed','pipeline_opportunities'])
    assert.ok(sql.includes(s),s);
});
test('API: refresh detection, migration-pending honesty, no auto-send',()=>{
  const src=fs.readFileSync(new URL('../app/api/market-opportunities/route.ts',import.meta.url),'utf8');
  for(const s of['detectMarketOpportunities','mergeDetection','migrationPending',
    "onConflict:'agency_id,dedupe_key'",'create_task','validateAction'])
    assert.ok(src.includes(s),s);
  assert.ok(!/wa\.me|sendMessage|resend/i.test(src));
});
test('P1 hardening: atomic task RPC, agent whitelist, same-agency refs, identity',()=>{
  const sql=fs.readFileSync(new URL('../supabase/migrations/016_market_opportunities.sql',import.meta.url),'utf8');
  for(const s of['create_opportunity_task','for update','market_opps_follow_up_unique_idx',
    'Agents may only change opportunity status','Opportunity identity is immutable',
    'assigned_to is not an active member','follow_up_id does not belong',
    'lead_ids contains a lead outside','property_ids contains a property outside',
    "new.status<>'resolved' then new.resolved_at=null",
    "new.status<>'dismissed' then new.dismissed_at=null",
    'before insert or update','revoke all on function create_opportunity_task'])
    assert.ok(sql.includes(s),s);
  const src=fs.readFileSync(new URL('../app/api/market-opportunities/route.ts',import.meta.url),'utf8');
  assert.ok(src.includes("rpc('create_opportunity_task'"));
  assert.ok(src.includes('Assignee is not an active agency member'));
  assert.ok(src.includes('Linked lead does not belong to this agency'));
  assert.ok(!src.includes("from('follow_ups').insert"),'no non-atomic follow_up insert');
});
