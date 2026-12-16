// Stage 4.6 agency insights: verified CRM metrics only. Rule-based signals work
// without AI; AI summaries interpret aggregates, never invent statistics.
import {isFollowUpOpen} from './domain.mjs';
export const INSIGHT_PERIODS=[['daily','Daily (last 24h)'],['weekly','Weekly (last 7 days)'],['monthly','Monthly (last 30 days)']];
export const SUMMARY_KINDS=['daily','weekly','monthly','operational','property','team'];
const DAY=864e5, t=v=>{const n=Date.parse(v||'');return Number.isNaN(n)?null:n;};
const inR=(v,r)=>{const n=t(v);return n!==null&&n>=r.start&&n<=r.end;};
export function insightRange(period='weekly',now=new Date()){
  const days=period==='daily'?1:period==='monthly'?30:7, end=now.getTime();
  return {period:days===1?'daily':days===30?'monthly':'weekly',days,start:end-days*DAY,end,
    prevStart:end-2*days*DAY,prevEnd:end-days*DAY,
    label:`Last ${days===1?'24 hours':days+' days'} vs previous ${days===1?'24 hours':days+' days'}`};
}
const pct=(n,d)=>d>=5?Math.round(n/d*100):null;
const pctLabel=(n,d)=>{const p=pct(n,d);return p===null?`Not enough data yet (${n}/${d})`:`${p}% (${n}/${d})`;};
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return s[Math.floor((s.length-1)/2)];};
export function firstResponseHours(data={},leads=[]){
  const convLead=new Map((data.conversations||[]).map(c=>[c.id,c.lead_id]));
  const first=new Map();
  for(const m of data.messages||[]){
    if(m.direction!=='outbound'||m.delivery==='draft')continue;
    const leadId=m.lead_id||convLead.get(m.conversation_id); const at=t(m.created_at);
    if(leadId&&at!==null&&(!first.has(leadId)||at<first.get(leadId)))first.set(leadId,at);
  }
  const hours=[];
  for(const l of leads){const c=t(l.created_at),f=first.get(l.id);
    if(c!==null&&f!==undefined&&f>=c)hours.push((f-c)/36e5);}
  return {responded:hours.length,medianHours:hours.length?Number(median(hours).toFixed(1)):null,
    label:hours.length?`${Number(median(hours).toFixed(1))}h median (${hours.length} recorded)`:'No recorded outbound responses yet'};
}
function periodMetrics(data,r,now){
  const leads=(data.leads||[]).filter(l=>inR(l.created_at,r));
  const viewings=(data.viewings||[]).filter(v=>inR(v.created_at||v.time_utc,r));
  const decided=viewings.filter(v=>['completed','cancelled','no-show'].includes(v.status));
  const viewingLeads=new Set(viewings.map(v=>v.lead_id)).size;
  const fr=firstResponseHours(data,leads);
  return {enquiries:leads.length,unanswered:leads.filter(l=>l.status==='new').length,
    contacted:leads.filter(l=>l.status&&l.status!=='new').length,
    firstResponse:fr,viewings:viewings.length,viewingLeads,
    enquiryToViewing:pctLabel(viewingLeads,leads.length),
    completedViewings:viewings.filter(v=>v.status==='completed').length,
    cancelledViewings:viewings.filter(v=>['cancelled','no-show'].includes(v.status)).length,
    viewingCompletion:pctLabel(viewings.filter(v=>v.status==='completed').length,decided.length),
    viewingCancellation:pctLabel(viewings.filter(v=>['cancelled','no-show'].includes(v.status)).length,decided.length)};
}
export function computeInsights(data={},period='weekly',now=new Date(),role='owner',userId=null){
  const r=insightRange(period,now);
  const cur=periodMetrics(data,r,now), prev=periodMetrics(data,{start:r.prevStart,end:r.prevEnd},now);
  const leads=data.leads||[], viewings=data.viewings||[], fus=data.follow_ups||[];
  const overdue=fus.filter(f=>isFollowUpOpen(f)&&t(f.due_utc)!==null&&t(f.due_utc)<now.getTime());
  const countBy=(rows,f)=>{const m={};for(const x of rows){const k=f(x)||'Not recorded';m[k]=(m[k]||0)+1;}
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
  const propPerf=(data.properties||[]).map(p=>{
    const enq=leads.filter(l=>l.property_id===p.id&&inR(l.created_at,r)).length;
    const vw=viewings.filter(v=>v.property_id===p.id&&inR(v.created_at||v.time_utc,r)).length;
    const photos=(data.property_images||[]).filter(i=>i.property_id===p.id).length;
    return {id:p.id,title:p.title,status:p.status,enquiries:enq,viewings:vw,photos,
      hasDescription:Boolean(p.description&&String(p.description).trim().length>=40),
      conversion:pctLabel(vw,enq)};}).sort((a,b)=>b.enquiries-a.enquiries||b.viewings-a.viewings);
  const team=(data.members||[]).filter(m=>!m.status||m.status==='active')
    .filter(m=>role!=='agent'||m.user_id===userId)
    .map(m=>{const mine=leads.filter(l=>l.assigned_agent_id===m.user_id);
      return {user_id:m.user_id,name:m.display_name||m.email||`${m.role} member`,role:m.role,
        assigned:mine.length,assignedInPeriod:mine.filter(l=>inR(l.created_at,r)).length,
        firstResponse:firstResponseHours(data,mine.filter(l=>inR(l.created_at,r))),
        followUpsCompleted:fus.filter(f=>f.assigned_agent_id===m.user_id&&!isFollowUpOpen(f)&&inR(f.completed_at||f.created_at,r)).length,
        followUpsOverdue:overdue.filter(f=>f.assigned_agent_id===m.user_id).length,
        viewingsArranged:viewings.filter(v=>v.agent_id===m.user_id&&inR(v.created_at||v.time_utc,r)).length,
        viewingsCompleted:viewings.filter(v=>v.agent_id===m.user_id&&v.status==='completed'&&inR(v.created_at||v.time_utc,r)).length,
        outcomes:countBy(mine,l=>l.status)};});
  const signals=attentionSignals(data,now,propPerf);
  return {period:r.period,rangeLabel:r.label,current:cur,previous:prev,
    enquiryTrend:cur.enquiries-prev.enquiries,
    overdueFollowUps:overdue.length,
    awaitingConfirmation:viewings.filter(v=>['requested','proposed','pending_confirmation'].includes(v.status)).length,
    noNextAction:leads.filter(l=>l.status!=='closed'&&!fus.some(f=>f.lead_id===l.id&&isFollowUpOpen(f))
      &&!viewings.some(v=>v.lead_id===l.id&&['requested','proposed','pending_confirmation','confirmed'].includes(v.status))).length,
    statusDistribution:countBy(leads,l=>l.status),
    progression:countBy(leads,l=>l.status),
    propertyPerformance:propPerf.slice(0,10),team,signals,
    recommendations:recommendations(data,signals,propPerf,now),
    definitions:'First response = median hours from enquiry creation to first recorded outbound message (drafts excluded); unrecorded WhatsApp replies are not counted. Percentages hide below 5 in the denominator. Comparisons use the immediately preceding equal-length period.'};
}
export function attentionSignals(data={},now=new Date(),propPerf=null){
  const leads=data.leads||[],viewings=data.viewings||[],fus=data.follow_ups||[],out=[];
  const leadName=id=>leads.find(l=>l.id===id)?.name||'Lead';
  for(const l of leads){
    if(l.status==='new')out.push({kind:'unanswered_enquiry',severity:'high',label:`${l.name} — no recorded response`,
      evidence:`Enquiry status is still “new” since ${String(l.created_at||'').slice(0,10)}`,tab:'leads',recordId:l.id,source:'rule-based'});
    if(l.status!=='closed'&&!fus.some(f=>f.lead_id===l.id&&isFollowUpOpen(f))
      &&!viewings.some(v=>v.lead_id===l.id&&['requested','proposed','pending_confirmation','confirmed'].includes(v.status)))
      out.push({kind:'no_next_action',severity:'normal',label:`${l.name} — no next action recorded`,
        evidence:'No open follow-up and no pending/confirmed viewing',tab:'follow-ups',recordId:l.id,source:'rule-based'});
  }
  for(const f of fus)if(isFollowUpOpen(f)&&t(f.due_utc)!==null&&t(f.due_utc)<now.getTime())
    out.push({kind:'overdue_followup',severity:'urgent',label:`${leadName(f.lead_id)} — follow-up overdue`,
      evidence:`Due ${new Date(f.due_utc).toISOString().slice(0,16).replace('T',' ')} UTC`,tab:'follow-ups',recordId:f.id,source:'rule-based'});
  for(const v of viewings)if(['requested','proposed','pending_confirmation'].includes(v.status))
    out.push({kind:'viewing_awaiting_confirmation',severity:'high',label:`${leadName(v.lead_id)} — viewing awaiting confirmation`,
      evidence:`Viewing status is ${v.status}`,tab:'viewings',recordId:v.id,source:'rule-based'});
  const perf=propPerf||computeInsightsSafeProp(data);
  for(const p of perf)if(p.enquiries>=5&&p.viewings===0)
    out.push({kind:'high_enquiry_low_viewing',severity:'normal',label:`${p.title} — ${p.enquiries} enquiries, 0 viewings in period`,
      evidence:'Enquiries are not converting to viewings; check price, photos, description and response speed before assuming a cause',
      tab:'properties',recordId:p.id,source:'rule-based'});
  const rank={urgent:0,high:1,normal:2};
  return out.sort((a,b)=>rank[a.severity]-rank[b.severity]).slice(0,30);
}
function computeInsightsSafeProp(data){
  return (data.properties||[]).map(p=>({id:p.id,title:p.title,
    enquiries:(data.leads||[]).filter(l=>l.property_id===p.id).length,
    viewings:(data.viewings||[]).filter(v=>v.property_id===p.id).length}));
}
export function recommendations(data={},signals=[],propPerf=[],now=new Date()){
  const out=[];const by=k=>signals.filter(s=>s.kind===k);
  if(by('overdue_followup').length)out.push({title:'Clear overdue follow-ups first',source:'rule-based',
    evidence:`${by('overdue_followup').length} overdue follow-up(s)`,reason:'Overdue tasks are the clearest recorded risk of a forgotten enquiry.',
    action:'Open Follow-ups, complete or reschedule each overdue item with an outcome note.',tab:'follow-ups'});
  if(by('unanswered_enquiry').length)out.push({title:'Respond to unanswered enquiries',source:'rule-based',
    evidence:`${by('unanswered_enquiry').length} lead(s) still “new”`,reason:'No response is recorded in the CRM for these enquiries.',
    action:'Open Leads, reply (manual WhatsApp or recorded message), then set status/next action.',tab:'leads'});
  if(by('viewing_awaiting_confirmation').length)out.push({title:'Confirm pending viewings',source:'rule-based',
    evidence:`${by('viewing_awaiting_confirmation').length} viewing(s) awaiting confirmation`,reason:'Pending viewings lose momentum until confirmed or declined.',
    action:'Open Viewings and confirm, reschedule or cancel each request.',tab:'viewings'});
  for(const p of propPerf)if(p.enquiries>=3&&(!p.hasDescription||p.photos===0))
    out.push({title:`Improve listing: ${p.title}`,source:'rule-based',
      evidence:`${p.enquiries} enquiries in period · ${p.photos} photo(s) · description ${p.hasDescription?'present':'missing/short'}`,
      reason:'Thin listings give enquirers less to act on; this is a check, not a proven cause.',
      action:'Add photos and a clear description, verify price/status.',tab:'properties'});
  if(by('no_next_action').length)out.push({title:'Give every open lead a next action',source:'rule-based',
    evidence:`${by('no_next_action').length} open lead(s) without follow-up/viewing`,reason:'Leads without a recorded next step are easy to forget.',
    action:'Create a follow-up or viewing request for each.',tab:'follow-ups'});
  return out.slice(0,12);
}
export function usageInsights(events=[],account=null){
  const done=events.filter(e=>e.status==='completed'),failed=events.filter(e=>e.status==='failed');
  const agg=key=>{const m={};for(const e of done){const k=key(e);m[k]=m[k]||{credits:0,requests:0,cost:0};
    m[k].credits+=Number(e.credits_consumed||0);m[k].requests++;m[k].cost+=Number(e.estimated_cost_usd||0);}return m;};
  const allowance=Number(account?.monthly_allowance||0),extra=Number(account?.additional_balance||0),
    reserved=Number(account?.reserved_credits||0),used=done.reduce((s,e)=>s+Number(e.credits_consumed||0),0);
  return {requests:done.length,failed:failed.length,creditsUsed:used,allowance,
    remaining:Math.max(0,allowance+extra-used-reserved),
    estimatedCostUsd:Number(done.reduce((s,e)=>s+Number(e.estimated_cost_usd||0),0).toFixed(6)),
    costNote:'Estimated from recorded tokens and configured rates — not an invoiced provider charge.',
    byFeature:agg(e=>e.feature),byProviderModel:agg(e=>`${e.provider}/${e.model}`),
    byAgency:agg(e=>e.agency_id),history:events.slice(0,20).map(e=>({at:e.created_at,feature:e.feature,
      status:e.status,credits:e.credits_consumed,provider:e.provider,model:e.model}))};
}
export function validateSummaryRequest(b={}){
  const kind=SUMMARY_KINDS.includes(b.kind)?b.kind:'weekly';
  const period=['daily','weekly','monthly'].includes(b.period)?b.period:(kind==='daily'||kind==='monthly'?kind:'weekly');
  return {ok:true,kind,period};
}
// Aggregates only — no names, phones, emails or customer text leave the server.
export function buildInsightsPrompt(insights,kind='weekly'){
  const safe={period:insights.period,range:insights.rangeLabel,current:insights.current,previous:insights.previous,
    enquiryTrend:insights.enquiryTrend,overdueFollowUps:insights.overdueFollowUps,
    awaitingConfirmation:insights.awaitingConfirmation,noNextAction:insights.noNextAction,
    statusDistribution:insights.statusDistribution,
    properties:insights.propertyPerformance.map(p=>({title:p.title,status:p.status,enquiries:p.enquiries,viewings:p.viewings,photos:p.photos})),
    team:insights.team.map(m=>({role:m.role,assigned:m.assigned,overdue:m.followUpsOverdue,completed:m.followUpsCompleted,viewingsCompleted:m.viewingsCompleted})),
    signalCounts:insights.signals.reduce((m,s)=>(m[s.kind]=(m[s.kind]||0)+1,m),{})};
  return `Write a ${kind} agency performance summary for the owner/manager from VERIFIED aggregates only.\n`+
    `Rules: use only numbers present below; never invent statistics, causes or agent quality judgements; `+
    `separate verified metrics from interpretation; flag insufficient data where percentages say so; `+
    `no sensitive personal characteristics; suggest actions, do not claim records were changed.\n`+
    `Return JSON only: {"summary":"...","interpretation":"...","actions":["..."],"caveats":["..."]}\n`+
    `AGGREGATES:\n${JSON.stringify(safe)}`;
}
export function parseInsightsSummary(text,insights){
  let j;try{j=JSON.parse(text);}catch{return null;}
  if(!j||typeof j.summary!=='string'||!j.summary.trim())return null;
  const allowed=new Set();
  const collect=v=>{if(typeof v==='number')allowed.add(String(v));
    else if(Array.isArray(v))v.forEach(collect);
    else if(v&&typeof v==='object')Object.values(v).forEach(collect);
    else if(typeof v==='string')for(const m of v.match(/\d+(?:\.\d+)?/g)||[])allowed.add(m);};
  collect(insights);
  const body=[j.summary,j.interpretation||'',...(j.actions||[])].join(' ');
  const unsupported=[...new Set((body.match(/\d+(?:\.\d+)?/g)||[]).filter(n=>!allowed.has(n)&&!allowed.has(String(Number(n)))))];
  if(unsupported.length)return null; // unsupported AI claim — reject rather than display
  return {summary:j.summary.trim().slice(0,1200),interpretation:String(j.interpretation||'').slice(0,1200),
    actions:(Array.isArray(j.actions)?j.actions:[]).map(a=>String(a).slice(0,240)).slice(0,6),
    caveats:(Array.isArray(j.caveats)?j.caveats:[]).map(a=>String(a).slice(0,240)).slice(0,6)};
}
