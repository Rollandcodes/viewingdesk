import test from 'node:test';import assert from 'node:assert/strict';
import {aiConfig,createOpenAiProvider,resendConfig} from '../lib/ai-core.mjs';
test('AI_API alias selects OpenAI',()=>{const c=aiConfig({AI_API:'x'});assert.equal(c.provider,'openai');assert.equal(c.configured,true);assert.equal(c.model,'gpt-4o-mini');});
test('mocked OpenAI provider (mock, not real)',async()=>{const p=createOpenAiProvider({apiKey:'t',model:'gpt-4o-mini',fetchImpl:async(url,o)=>{assert.match(url,/api\.openai\.com/);assert.ok(o.headers.Authorization.startsWith('Bearer '));return {ok:true,json:async()=>({model:'gpt-4o-mini',choices:[{message:{content:'Draft'}}],usage:{prompt_tokens:10,completion_tokens:5}})};}});const out=await p.generate({system:'s',prompt:'p',maxOutputTokens:50});assert.equal(out.text,'Draft');assert.equal(out.provider,'openai');});
test('RESEND_KEY alias',()=>{const c=resendConfig({RESEND_KEY:'x'});assert.equal(c.configured,true);assert.equal(c.usingTestSender,true);});
