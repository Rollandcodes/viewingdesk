import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildExport,canExport,validateClosureRequest,INTEGRATION_STATUS} from '../lib/export.mjs';
test('export scoped sanitized, agent cannot export',()=>{
 assert.equal(canExport('owner'),true);assert.equal(canExport('manager'),true);assert.equal(canExport('agent'),false);
 const e=buildExport({agency:{id:'A',slug:'a',qr_token:'x'},members:[{user_id:'u',role:'owner',token:'t'}],tables:{leads:[{id:'1',agency_id:'A'}],properties:[]}});
 assert.equal(e.agency.qr_token,undefined);assert.equal(e.members[0].token,undefined);assert.equal(e.data.leads.length,1);assert.deepEqual(e.data.viewings,[]);});
test('closure owner + exact slug only',()=>{
 assert.match(validateClosureRequest({role:'manager',agency:{slug:'a'},confirmation:'a'}),/Only the agency owner/);
 assert.match(validateClosureRequest({role:'owner',agency:{slug:'a'},confirmation:'no'}),/exactly/);
 assert.equal(validateClosureRequest({role:'owner',agency:{slug:'a'},confirmation:'a'}),null);});
test('terms/privacy/export route honest, no 501 stub',()=>{
 const priv=readFileSync('app/privacy/page.tsx','utf8'),terms=readFileSync('app/terms/page.tsx','utf8'),route=readFileSync('app/api/export/route.ts','utf8');
 assert.doesNotMatch(priv,/Demo data stays in browser/);assert.match(priv,/Supabase/);assert.match(terms,/legal review/);
 assert.match(route,/canExport/);assert.match(route,/closure_requested/);assert.doesNotMatch(route,/stub returns 501/);});
test('integration status honest',()=>{assert.ok(INTEGRATION_STATUS.every(([,s])=>s!=='Connected and tested'));assert.match(INTEGRATION_STATUS[0][1],/Manual/);});
