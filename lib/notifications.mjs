// Stage 3.6 pure notification logic shared by API routes, dashboard and tests.
export const NOTIFICATION_CATEGORIES=[
 ['enquiries','New enquiries'],['assignments','Lead assignments'],['viewings','Viewing updates'],
 ['follow_ups','Follow-up reminders'],['team','Team updates']];
export const DEFAULT_PREFERENCES={enquiries:true,assignments:true,viewings:true,follow_ups:true,team:true};
export function normalizePreferences(p={}){const o={...DEFAULT_PREFERENCES};for(const [k] of NOTIFICATION_CATEGORIES)if(typeof p[k]==='boolean')o[k]=p[k];return o;}
export function categoryFor(kind=''){
 if(/assign/.test(kind))return'assignments';
 if(/viewing/.test(kind))return'viewings';
 if(/follow|task/.test(kind))return'follow_ups';
 if(/invit|member|team|settings|agency/.test(kind))return'team';
 return'enquiries';
}
const active=m=>!m.status||m.status==='active';
// Recipients: assignee gets their work; owner/managers get agency operations;
// actor never notifies themselves. Agents only when explicitly assigned/targeted.
export function recipientsFor({members=[],actorId=null,assigneeId=null,targetId=null,agencyWide=true}={}){
 const ids=new Set();
 for(const m of members){if(!active(m))continue;
  if(agencyWide&&['owner','manager'].includes(m.role))ids.add(m.user_id);
  if(assigneeId&&m.user_id===assigneeId)ids.add(m.user_id);
  if(targetId&&m.user_id===targetId)ids.add(m.user_id);}
 if(actorId)ids.delete(actorId);
 return[...ids];
}
export function buildNotifications(event,members=[],preferencesByUser={}){
 const category=event.category||categoryFor(event.kind);
 return recipientsFor({...event,members}).filter(uid=>normalizePreferences(preferencesByUser[uid])[category])
 .map(uid=>({agency_id:event.agencyId,user_id:uid,kind:event.kind,category,title:event.title,body:event.body||null,
  entity:event.entity||null,entity_id:event.entityId||null,actor_id:event.actorId||null,
  link_tab:event.linkTab||'overview',dedupe_key:event.dedupeKey?`${event.dedupeKey}:${uid}`:null}));
}
export function dedupeNotifications(rows=[],existingKeys=new Set()){
 const seen=new Set(existingKeys);return rows.filter(r=>{if(!r.dedupe_key)return true;if(seen.has(r.dedupe_key))return false;seen.add(r.dedupe_key);return true;});
}
export function unreadCount(rows=[]){return rows.filter(r=>!r.read_at&&!r.archived_at).length;}
export function markRead(rows,id,now=new Date()){return rows.map(r=>r.id===id?{...r,read_at:r.read_at||now.toISOString()}:r);}
export function markAllRead(rows,now=new Date()){return rows.map(r=>r.archived_at?r:{...r,read_at:r.read_at||now.toISOString()});}
export function archiveNotification(rows,id,now=new Date()){return rows.map(r=>r.id===id?{...r,archived_at:now.toISOString(),read_at:r.read_at||now.toISOString()}:r);}
export function relativeTime(iso,now=new Date()){
 const s=Math.round((now-new Date(iso))/1000);if(!Number.isFinite(s))return'';
 if(s<60)return'just now';const m=Math.floor(s/60);if(m<60)return`${m}m ago`;
 const h=Math.floor(m/60);if(h<24)return`${h}h ago`;const d=Math.floor(h/24);return d<30?`${d}d ago`:new Date(iso).toLocaleDateString('en-GB');
}
const dayKey=(d,tz)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz||'Asia/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
// Reminder events computed from real records; dedupe keys make regeneration idempotent.
// Times compared as instants; day bucket uses agency timezone so a reminder fires once per local day.
export function reminderEvents(data={},now=new Date(),tz='Asia/Nicosia',unansweredHours=24){
 const ev=[];const today=dayKey(now,tz);const lead=id=>(data.leads||[]).find(l=>l.id===id);
 for(const l of data.leads||[])if(l.status==='new'&&now-new Date(l.created_at)>unansweredHours*36e5)
  ev.push({kind:'lead.unanswered',category:'enquiries',title:'Enquiry awaiting response',body:`${l.name} has had no response for over ${unansweredHours} hours.`,entity:'leads',entityId:l.id,linkTab:'leads',assigneeId:l.assigned_agent_id||null,agencyWide:true,dedupeKey:`unanswered:${l.id}:${today}`});
 for(const v of data.viewings||[]){const t=new Date(v.time_utc);const ln=lead(v.lead_id)?.name||'a lead';
  if(['confirmed','proposed','pending_confirmation'].includes(v.status)&&t>now&&t-now<=24*36e5)
   ev.push({kind:'viewing.reminder',category:'viewings',title:'Viewing within 24 hours',body:`Viewing for ${ln} is coming up.`,entity:'viewings',entityId:v.id,linkTab:'viewings',assigneeId:v.agent_id||null,agencyWide:true,dedupeKey:`viewing-soon:${v.id}:${today}`});}
 for(const f of data.follow_ups||[]){if(f.completed_at||f.sent_at)continue;const due=new Date(f.due_utc);const ln=lead(f.lead_id)?.name||'a lead';
  if(due<now)ev.push({kind:'follow_up.overdue',category:'follow_ups',title:'Follow-up overdue',body:`${f.message||'Follow up'} — ${ln}.`,entity:'follow_ups',entityId:f.id,linkTab:'follow-ups',assigneeId:f.assigned_agent_id||null,agencyWide:true,dedupeKey:`fu-overdue:${f.id}:${today}`});
  else if(due-now<=24*36e5)ev.push({kind:'follow_up.due_soon',category:'follow_ups',title:'Follow-up due soon',body:`${f.message||'Follow up'} — ${ln}.`,entity:'follow_ups',entityId:f.id,linkTab:'follow-ups',assigneeId:f.assigned_agent_id||null,agencyWide:true,dedupeKey:`fu-soon:${f.id}:${today}`});}
 return ev;
}
// Activity rows (audit/activity_events) -> readable timeline, scoped for agents to visible records.
export function activityFromEvents(events=[],members=[],visibleIds=null){
 const name=id=>{const m=members.find(x=>x.user_id===id);return m?(m.display_name||m.email||`${m.role} member`):'Someone';};
 return events.filter(e=>!visibleIds||!e.entity_id||visibleIds.has(e.entity_id))
  .map(e=>({at:e.created_at,tab:e.entity==='leads'?'leads':e.entity==='properties'?'properties':e.entity==='viewings'?'viewings':e.entity==='follow_ups'?'follow-ups':e.entity==='agency_invitations'||e.entity==='members'?'team':'overview',
   text:e.detail?.text||`${name(e.actor)} — ${String(e.action||'updated').replace(/[._]/g,' ')}`}))
  .filter(e=>e.at).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
export function externalDelivery(env={}){
 const email=Boolean(env.RESEND_API_KEY&&env.ALERT_FROM_EMAIL);
 return{inApp:true,email,sms:false,whatsapp:false,
  label:email?'In-app active. Email provider configured (delivery attempted only where stated). SMS/WhatsApp notifications are not active.':'In-app only. Email, SMS and WhatsApp notifications are not active — no provider configured.'};
}
