import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import {aiConfig,validateAiInput,creditsForTokens,estimateCostUsd,createAnthropicProvider,parseStructured,summariseUsage} from '../lib/ai-core.mjs';
test('missing key is honest, not simulated AI',()=>{const c=aiConfig({});assert.equal(c.configured,false);assert.equal(c.status,'provider_key_missing');});
test('input validation rejects secrets and oversize',()=>{assert.equal(validateAiInput('my api_key is x').ok,false);assert.equal(validateAiInput('x'.repeat(7000)).ok,false);assert.equal(validateAiInput('hello').ok,true);});
test('credits and estimated cost',()=>{assert.equal(creditsForTokens(100,100),1);assert.equal(creditsForTokens(1500,600),3);
  assert.equal(estimateCostUsd(1000,1000,{inputCostPer1k:1,outputCostPer1k:2}),3);});
test('mocked provider success + rate limit (mock, not real Anthropic)',async()=>{
  const ok=createAnthropicProvider({apiKey:'test',model:'m',fetchImpl:async()=>({ok:true,json:async()=>({model:'m',content:[{type:'text',text:'Draft'}],usage:{input_tokens:10,output_tokens:5}})})});
  const out=await ok.generate({system:'s',prompt:'p',maxOutputTokens:10});assert.equal(out.text,'Draft');assert.equal(out.inputTokens,10);
  const limited=createAnthropicProvider({apiKey:'test',model:'m',fetchImpl:async()=>({ok:false,status:429})});
  await assert.rejects(()=>limited.generate({system:'s',prompt:'p',maxOutputTokens:10}),/rate limited/);});
test('structured parse + usage summary isolation fields',()=>{assert.equal(parseStructured('{"a":1}').ok,true);assert.equal(parseStructured('nope').ok,false);
  const s=summariseUsage([{status:'completed',feature:'suggested_reply',user_id:'u1',provider:'anthropic',model:'m',credits_consumed:2,estimated_cost_usd:0.01}],{monthly_allowance:200,additional_balance:0,reserved_credits:1});
  assert.equal(s.remaining,197);assert.equal(s.byFeature.suggested_reply,2);});
test('migration atomic idempotent RLS, no direct writes',()=>{const sql=fs.readFileSync('supabase/migrations/012_ai_foundation.sql','utf8');
  for(const x of ['for update','unique(agency_id,idempotency_key)','enable row level security','is_member(agency_id)','is_platform_admin()','AI credits exhausted','adjust_ai_credits']) assert.ok(sql.includes(x),x);
  assert.ok(!/create policy .* for (insert|update|delete)/i.test(sql));});
test('draft route verifies membership, never auto-sends, no client secret',()=>{const route=fs.readFileSync('app/api/draft/route.ts','utf8');
  assert.ok(route.includes("from('members')"));assert.ok(!route.includes('ANTHROPIC_API_KEY'));
  const ai=fs.readFileSync('lib/ai.ts','utf8');assert.ok(ai.includes('requiresApproval:true'));assert.ok(ai.includes('reserve_ai_credits'));});
test('AI feature names: migration015 widens check, legacy fallback, widget+status',()=>{
 const m=fs.readFileSync('supabase/migrations/015_ai_feature_names.sql','utf8');
 for(const f of ['lead_assistant','smart_followup','communication_assistant','agency_insights','ai_widget']) assert.ok(m.includes(f),f);
 const ai=fs.readFileSync('lib/ai.ts','utf8');assert.ok(ai.includes('LEGACY_FEATURE'));assert.ok(ai.includes('generateWidgetDraft'));
 const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');assert.ok(dash.includes('ai-widget-fab'));
 assert.ok(fs.existsSync('app/api/ai/status/route.ts'));assert.ok(fs.existsSync('app/api/ai/widget/route.ts'));});
