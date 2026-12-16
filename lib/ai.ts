import {templateReply} from './core';
// Claude draft with template fallback + per-agency cap (usage counted in activity_log in production; in-memory guard here)
const usage=new Map<string,number>();
export async function draftReply(lead:any){
 const cap=Number(process.env.AI_MONTHLY_CAP_PER_AGENCY||200); const key=lead.agencyId||'demo';
 if(!process.env.ANTHROPIC_API_KEY || (usage.get(key)||0)>=cap) return {text:templateReply(lead),source:'template-fallback'};
 try{
  usage.set(key,(usage.get(key)||0)+1);
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},body:JSON.stringify({model:process.env.CLAUDE_MODEL||'claude-haiku-5-5',max_tokens:300,messages:[{role:'user',content:`Draft a short WhatsApp reply in language ${lead.language} for property enquiry: ${JSON.stringify(lead)}. Agent will review before sending.`}]})});
  if(!r.ok) throw new Error('claude failed');
  const j=await r.json(); return {text:j.content?.[0]?.text||templateReply(lead),source:'claude'};
 }catch{return {text:templateReply(lead),source:'template-fallback'}}
}
