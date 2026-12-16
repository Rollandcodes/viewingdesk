// Stage 3.3 pure analytics: real records only, role-scoped, timezone-aware.
import {agentCanAccess} from './team.mjs';
import {isFollowUpOpen} from './domain.mjs';
export const DATE_PRESETS=[['7d','Last 7 days'],['30d','Last 30 days'],['90d','Last 90 days'],['year','This year'],['custom','Custom range'],['all','All time']];
export const MIN_SAMPLE=5;
const t=v=>{const n=Date.parse(v||'');return Number.isNaN(n)?null:n;};
export function scopeData(role,userId,data={}){
  const out={};const related={leads:data.leads||[],properties:data.properties||[],conversations:data.conversations||[]};
  for(const k of ['leads','properties','viewings','follow_ups','members','agency_invitations','conversations','messages','property_images','subscriptions']){
    let rows=[...(data[k]||[])];
    if(role==='agent'){
      if(k==='members') rows=rows; // directory
      else if(['agency_invitations','subscriptions'].includes(k)) rows=[];
      else rows=rows.filter(r=>agentCanAccess(k,r,userId,related));
    }
    out[k]=rows;
  }
  return out;
}
export function dateRange(preset='30d',now=new Date(),custom={}){
  const end=now.getTime();let start=null;
  if(preset==='7d')start=end-7*864e5; else if(preset==='30d')start=end-30*864e5;
  else if(preset==='90d')start=end-90*864e5; else if(preset==='year')start=Date.UTC(now.getUTCFullYear(),0,1);
  else if(preset==='custom'){start=t(custom.from);const e=t(custom.to);return{start,end:e?e+864e5-1:end};}
  return{start,end};
}
const inRange=(v,r)=>{const n=t(v);return n!==null&&(r.start===null||n>=r.start)&&n<=r.end;};
export const pct=(num,den)=>den>=MIN_SAMPLE?Math.round(num/den*100):null;
export const pctLabel=(num,den)=>{const p=pct(num,den);return p===null?`Not enough data yet (${num}/${den})`:`${p}% (${num}/${den})`;};
export function computeAnalytics(data={},range={start:null,end:Date.now()},now=new Date()){
  const leads=(data.leads||[]).filter(l=>inRange(l.created_at,range));
  const viewings=(data.viewings||[]).filter(v=>inRange(v.created_at||v.time_utc,range));
  const followUps=(data.follow_ups||[]).filter(f=>inRange(f.created_at||f.due_utc,range));
  const contacted=leads.filter(l=>l.status&&l.status!=='new').length;
  const viewingLeads=new Set(viewings.map(v=>v.lead_id)).size;
  const decided=viewings.filter(v=>['completed','cancelled','no-show'].includes(v.status));
  const completed=viewings.filter(v=>v.status==='completed').length;
  const fuDone=followUps.filter(f=>!isFollowUpOpen(f)).length;
  const byDay={};for(const l of leads){const d=String(l.created_at||'').slice(0,10);if(d)byDay[d]=(byDay[d]||0)+1;}
  const countBy=(rows,f)=>{const m={};for(const r of rows){const k=f(r)||'Not recorded';m[k]=(m[k]||0)+1;}return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
  return{leads:leads.length,contacted,viewingLeads,viewings:viewings.length,completedViewings:completed,
    enquiryToContact:pctLabel(contacted,leads.length),enquiryToViewing:pctLabel(viewingLeads,leads.length),
    viewingCompletion:pctLabel(completed,decided.length),followUpCompletion:pctLabel(fuDone,followUps.length),
    enquiriesByDay:Object.entries(byDay).sort(),sources:countBy(leads,l=>l.source),statuses:countBy(leads,l=>l.status),
    definitions:'Enquiry→contact = leads no longer “new” ÷ enquiries in range. Enquiry→viewing = distinct leads with a viewing ÷ enquiries. Viewing completion = completed ÷ completed+cancelled+no-show. Follow-up completion = completed ÷ follow-ups created in range. Percentages hide below 5 in the denominator.'};
}
export function propertyPerformance(data={}){
  const leads=data.leads||[],viewings=data.viewings||[];
  return (data.properties||[]).map(p=>({id:p.id,title:p.title,status:p.status,
    enquiries:leads.filter(l=>l.property_id===p.id).length,
    viewings:viewings.filter(v=>v.property_id===p.id).length}))
    .sort((a,b)=>b.enquiries-a.enquiries||b.viewings-a.viewings);
}
export function agentPerformance(data={},role){
  if(!['owner','manager'].includes(role))return[];
  return (data.members||[]).filter(m=>m.role!=='owner'||true).map(m=>({user_id:m.user_id,name:m.display_name||m.email||`${m.role} member`,role:m.role,
    leads:(data.leads||[]).filter(l=>l.assigned_agent_id===m.user_id).length,
    contacted:(data.leads||[]).filter(l=>l.assigned_agent_id===m.user_id&&l.status!=='new').length,
    viewings:(data.viewings||[]).filter(v=>v.agent_id===m.user_id).length,
    completedViewings:(data.viewings||[]).filter(v=>v.agent_id===m.user_id&&v.status==='completed').length,
    openFollowUps:(data.follow_ups||[]).filter(f=>f.assigned_agent_id===m.user_id&&isFollowUpOpen(f)).length}));
}
function sameDay(a,b,tz){const f=new Intl.DateTimeFormat('en-CA',{timeZone:tz||'Asia/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'});return f.format(a)===f.format(b);}
export function actionCentre(data={},now=new Date(),tz='Asia/Nicosia'){
  const items=[];const leadName=id=>(data.leads||[]).find(l=>l.id===id)?.name||'Lead';
  for(const l of data.leads||[]){
    if(l.status==='new')items.push({kind:'New enquiry awaiting response',label:l.name,tab:'leads',at:l.created_at});
    if(!l.assigned_agent_id&&l.status!=='closed')items.push({kind:'Unassigned lead',label:l.name,tab:'leads',at:l.created_at});
  }
  for(const f of data.follow_ups||[])if(isFollowUpOpen(f)){
    if(new Date(f.due_utc)<now)items.push({kind:'Overdue follow-up',label:`${leadName(f.lead_id)} — ${f.message||'Follow up'}`,tab:'follow-ups',at:f.due_utc});
    else if(sameDay(new Date(f.due_utc),now,tz))items.push({kind:'Follow-up due today',label:`${leadName(f.lead_id)} — ${f.message||'Follow up'}`,tab:'follow-ups',at:f.due_utc});
  }
  for(const v of data.viewings||[]){
    if(['requested','proposed','pending_confirmation'].includes(v.status))items.push({kind:'Viewing request awaiting action',label:leadName(v.lead_id),tab:'viewings',at:v.time_utc});
    else if(v.status==='confirmed'&&new Date(v.time_utc)>=now)items.push({kind:'Upcoming viewing',label:leadName(v.lead_id),tab:'viewings',at:v.time_utc});
    else if(['cancelled','no-show'].includes(v.status))items.push({kind:'Cancelled/missed viewing — follow up',label:leadName(v.lead_id),tab:'viewings',at:v.time_utc});
  }
  return items.sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));
}
export function activityTimeline(data={},role){
  const ev=[];const name=id=>{const m=(data.members||[]).find(x=>x.user_id===id);return m?(m.display_name||m.email||`${m.role} member`):null;};
  for(const l of data.leads||[]){ev.push({at:l.created_at,text:`Enquiry received from ${l.name}`,tab:'leads'});
    if(l.assigned_agent_id&&name(l.assigned_agent_id))ev.push({at:l.updated_at||l.created_at,text:`${l.name} assigned to ${name(l.assigned_agent_id)}`,tab:'leads'});}
  for(const p of data.properties||[])ev.push({at:p.created_at,text:`Property created: ${p.title}`,tab:'properties'});
  for(const v of data.viewings||[]){const ln=(data.leads||[]).find(l=>l.id===v.lead_id)?.name||'a lead';
    ev.push({at:v.created_at||v.time_utc,text:`Viewing ${v.status} for ${ln}`,tab:'viewings'});}
  for(const f of data.follow_ups||[]){const ln=(data.leads||[]).find(l=>l.id===f.lead_id)?.name||'a lead';
    ev.push({at:f.completed_at||f.created_at,text:f.completed_at?`Follow-up completed for ${ln}`:`Follow-up created for ${ln}`,tab:'follow-ups'});}
  if(['owner','manager'].includes(role))for(const i of data.agency_invitations||[])ev.push({at:i.created_at,text:`Team member invited: ${i.email} (${i.role})`,tab:'team'});
  return ev.filter(e=>e.at).sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,30);
}
export function roleCards(role,userId,data={},now=new Date(),tz){
  const a=computeAnalytics(data,{start:null,end:now.getTime()},now);
  const upcoming=(data.viewings||[]).filter(v=>v.status==='confirmed'&&new Date(v.time_utc)>=now).length;
  const overdue=(data.follow_ups||[]).filter(f=>isFollowUpOpen(f)&&new Date(f.due_utc)<now).length;
  if(role==='agent')return[[a.leads,'My assigned leads','Assigned to you'],[(data.properties||[]).length,'My properties','Assigned to you'],[upcoming,'My upcoming viewings','Confirmed'],[(data.follow_ups||[]).filter(isFollowUpOpen).length,'My pending follow-ups','Open'],[(data.leads||[]).filter(l=>l.status==='new').length,'New assigned to me','Reply first']];
  if(role==='manager')return[[a.leads,'Team enquiries','Agency-wide'],[(data.leads||[]).filter(l=>!l.assigned_agent_id&&l.status!=='closed').length,'Unassigned leads','Assign an agent'],[upcoming,'Upcoming viewings','Confirmed'],[overdue,'Overdue tasks','Follow-ups'],[(data.members||[]).filter(m=>!m.status||m.status==='active').length,'Active team','Members']];
  return[[a.leads,'Total enquiries','All time'],[(data.properties||[]).length,'Total properties','Inventory'],[(data.members||[]).filter(m=>!m.status||m.status==='active').length,'Team size','Active members'],[upcoming,'Upcoming viewings','Confirmed'],[overdue,'Overdue follow-ups','Needs action'],[a.enquiryToViewing,'Enquiry → viewing','Distinct leads with viewing']];
}
