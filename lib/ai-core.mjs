
// Pure AI foundation logic (unit-testable, no secrets, no network by default).
export const AI_FEATURES=['suggested_reply','summarise','language_assist','structured_extract'];
export const DEFAULT_PLAN_CREDITS={starter:200,growth:1000,onboarding:200};
export function aiConfig(env=process.env){
  const openaiKey=env.OPENAI_API_KEY||env.AI_API;
  const provider=(env.AI_PROVIDER||(openaiKey?'openai':'anthropic')).toLowerCase();
  const model=env.AI_MODEL||(provider==='openai'?(env.OPENAI_MODEL||'gpt-4o-mini'):(env.CLAUDE_MODEL||'claude-haiku-5-5'));
  const key=provider==='openai'?openaiKey:provider==='anthropic'?env.ANTHROPIC_API_KEY:null;
  return {provider,model,configured:Boolean(key),status:key?'configured_not_tested':'provider_key_missing',
    maxInputChars:Math.min(12000,Math.max(500,Number(env.AI_MAX_INPUT_CHARS||6000))),
    maxOutputTokens:Math.min(2000,Math.max(64,Number(env.AI_MAX_OUTPUT_TOKENS||500))),
    inputCostPer1k:Number(env.AI_INPUT_COST_PER_1K_USD||(model==='gpt-4o-mini'?0.00015:0)),outputCostPer1k:Number(env.AI_OUTPUT_COST_PER_1K_USD||(model==='gpt-4o-mini'?0.0006:0))};
}
export function validateAiInput(text,cfg=aiConfig()){
  const t=String(text||'').trim();
  if(!t) return {ok:false,error:'Input is required'};
  if(t.length>cfg.maxInputChars) return {ok:false,error:`Input exceeds ${cfg.maxInputChars} characters`};
  if(/(password|api[_-]?key|service[_-]?role|bearer\s+[a-z0-9._-]{20,})/i.test(t)) return {ok:false,error:'Input appears to contain a secret and was not sent'};
  return {ok:true,text:t};
}
// 1 credit = up to 1,000 total tokens, minimum 1. Configurable policy, not a provider charge.
export function creditsForTokens(input=0,output=0){return Math.max(1,Math.ceil((Number(input||0)+Number(output||0))/1000));}
export function estimateCostUsd(input=0,output=0,cfg=aiConfig()){
  return Number(((Number(input||0)/1000)*cfg.inputCostPer1k+(Number(output||0)/1000)*cfg.outputCostPer1k).toFixed(6));
}
export function reserveEstimate(inputChars,maxOutputTokens){return creditsForTokens(Math.ceil(inputChars/4),maxOutputTokens);}
export function parseStructured(text){
  try{const j=JSON.parse(text); return typeof j==='object'&&j!==null?{ok:true,value:j}:{ok:false,error:'Structured output was not an object'};}
  catch{return {ok:false,error:'Structured output was not valid JSON'};}
}
// Provider adapter: fetch is injected in tests (mocked). Real calls only from server code with a key.
export function createAnthropicProvider({apiKey,model,fetchImpl=fetch,timeoutMs=20000}={}){
  return {name:'anthropic',model,async generate({system,prompt,maxOutputTokens}){
    if(!apiKey) {const e=new Error('AI provider key missing'); e.code='provider_key_missing'; throw e;}
    const ctl=new AbortController(); const timer=setTimeout(()=>ctl.abort(),timeoutMs);
    try{
      const r=await fetchImpl('https://api.anthropic.com/v1/messages',{method:'POST',signal:ctl.signal,
        headers:{'x-api-key':apiKey,'anthropic-version':'2023-06-01','content-type':'application/json'},
        body:JSON.stringify({model,max_tokens:maxOutputTokens,system,messages:[{role:'user',content:prompt}]})});
      if(!r.ok){const e=new Error(r.status===429?'AI provider rate limited':'AI provider unavailable'); e.code=r.status===429?'provider_rate_limited':'provider_unavailable'; e.status=r.status; throw e;}
      const j=await r.json();
      const text=(j.content||[]).filter(x=>x.type==='text').map(x=>x.text).join('').trim();
      if(!text){const e=new Error('AI provider returned no text'); e.code='provider_empty'; throw e;}
      return {text,inputTokens:j.usage?.input_tokens||0,outputTokens:j.usage?.output_tokens||0,provider:'anthropic',model:j.model||model};
    }catch(e){ if(e.name==='AbortError'){const x=new Error('AI provider timed out'); x.code='provider_timeout'; throw x;} throw e;}
    finally{clearTimeout(timer);}
  }};
}
export function summariseUsage(events=[],account=null){
  const done=events.filter(e=>e.status==='completed');
  const byFeature={},byUser={},byModel={};
  for(const e of done){byFeature[e.feature]=(byFeature[e.feature]||0)+Number(e.credits_consumed||0);
    byUser[e.user_id]=(byUser[e.user_id]||0)+Number(e.credits_consumed||0);
    const k=`${e.provider}/${e.model}`; byModel[k]=(byModel[k]||0)+Number(e.credits_consumed||0);}
  const allowance=Number(account?.monthly_allowance||0),extra=Number(account?.additional_balance||0),reserved=Number(account?.reserved_credits||0);
  const used=done.reduce((s,e)=>s+Number(e.credits_consumed||0),0);
  return {allowance,additionalBalance:extra,reserved,used,remaining:Math.max(0,allowance+extra-used-reserved),
    estimatedCostUsd:Number(done.reduce((s,e)=>s+Number(e.estimated_cost_usd||0),0).toFixed(6)),
    failed:events.filter(e=>e.status==='failed').length,byFeature,byUser,byModel,recent:events.slice(0,20)};
}

export function createOpenAiProvider({apiKey,model,fetchImpl=fetch,timeoutMs=20000}={}){
  return {name:'openai',model,async generate({system,prompt,maxOutputTokens}){
    if(!apiKey){const e=new Error('AI provider key missing');e.code='provider_key_missing';throw e;}
    const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),timeoutMs);
    try{
      const r=await fetchImpl('https://api.openai.com/v1/chat/completions',{method:'POST',signal:ctl.signal,
        headers:{Authorization:`Bearer ${apiKey}`,'content-type':'application/json'},
        body:JSON.stringify({model,max_tokens:maxOutputTokens,messages:[{role:'system',content:system},{role:'user',content:prompt}]})});
      if(!r.ok){const e=new Error(r.status===429?'AI provider rate limited':'AI provider unavailable');e.code=r.status===429?'provider_rate_limited':'provider_unavailable';e.status=r.status;throw e;}
      const j=await r.json();const text=(j.choices?.[0]?.message?.content||'').trim();
      if(!text){const e=new Error('AI provider returned no text');e.code='provider_empty';throw e;}
      return {text,inputTokens:j.usage?.prompt_tokens||0,outputTokens:j.usage?.completion_tokens||0,provider:'openai',model:j.model||model};
    }catch(e){if(e.name==='AbortError'){const x=new Error('AI provider timed out');x.code='provider_timeout';throw x;}throw e;}
    finally{clearTimeout(timer);}
  }};
}
export function createAiProvider(cfg,env=process.env){
  return cfg.provider==='openai'
    ? createOpenAiProvider({apiKey:env.OPENAI_API_KEY||env.AI_API,model:cfg.model})
    : createAnthropicProvider({apiKey:env.ANTHROPIC_API_KEY,model:cfg.model});
}
export function resendConfig(env=process.env){
  const key=env.RESEND_API_KEY||env.RESEND_KEY;
  const from=env.ALERT_FROM_EMAIL||env.RESEND_FROM_EMAIL||(key?'ViewingDesk <onboarding@resend.dev>':null);
  return {key,from,configured:Boolean(key&&from),usingTestSender:!env.ALERT_FROM_EMAIL&&!env.RESEND_FROM_EMAIL};
}
