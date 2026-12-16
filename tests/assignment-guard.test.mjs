import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
// Regression: onboarding first property failed with
// record "new" has no field "agent_id" (migration 009 guard_assignment CASE).
const sql=readFileSync('supabase/migrations/011_fix_assignment_guard.sql','utf8').split('\n').filter(l=>!l.trim().startsWith('--')).join('\n');
test('011 guard never dereferences new.agent_id / new.assigned_agent_id directly',()=>{
 assert.doesNotMatch(sql,/new\.agent_id/);
 assert.doesNotMatch(sql,/new\.assigned_agent_id/);
 assert.doesNotMatch(sql,/new\.agency_id/);
 assert.match(sql,/to_jsonb\(new\)/);
 assert.match(sql,/row_json->>'agent_id'/);
 assert.match(sql,/row_json->>'assigned_agent_id'/);});
test('011 reattaches guard to all assignment tables, keeps active-member check',()=>{
 for(const t of ['leads','properties','viewings','follow_ups'])assert.match(sql,new RegExp(`'${t}'`));
 assert.match(sql,/status = 'active'/);
 assert.match(sql,/assignee is not an active member/);});
test('assignee selection: property row without agent_id resolves assigned_agent_id',()=>{
 // Mirrors the SQL jsonb logic: missing key -> null, never an error.
 const pick=(table,row)=>table==='viewings'?(row.agent_id??null):(row.assigned_agent_id??null);
 assert.equal(pick('properties',{title:'mac',area:'limassol',assigned_agent_id:null}),null);
 assert.equal(pick('properties',{assigned_agent_id:'u1'}),'u1');
 assert.equal(pick('viewings',{agent_id:'u2'}),'u2');
 assert.equal(pick('leads',{assigned_agent_id:'u3'}),'u3');});
