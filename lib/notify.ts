// Server-side notification + activity creation. Failures never break the CRM action.
// @ts-ignore pure JS shared with tests
import {buildNotifications,normalizePreferences} from './notifications.mjs';
export async function notify(db:any,event:any){
 try{
  const {data:members}=await db.from('members').select('*').eq('agency_id',event.agencyId);
  if(!members?.length)return;
  let prefs:any={};
  try{const {data}=await db.from('notification_preferences').select('*').eq('agency_id',event.agencyId);
   for(const p of data||[])prefs[p.user_id]=normalizePreferences(p);}catch{}
  const rows=buildNotifications(event,members,prefs);
  if(rows.length)await db.from('notifications').upsert(rows,{onConflict:'agency_id,user_id,dedupe_key',ignoreDuplicates:true});
 }catch{/* pre-010 or transient: in-app notifications simply do not appear */}
}
export async function recordActivity(db:any,agencyId:string,actor:string|null,action:string,entity:string,entityId:string|null,text:string){
 try{await db.from('activity_events').insert({agency_id:agencyId,actor,action,entity,entity_id:entityId,detail:{text}});}catch{}
}
const TAB:any={leads:'leads',properties:'properties',viewings:'viewings',follow_ups:'follow-ups',agency_invitations:'team',members:'team'};
export function eventFor(resource:string,verb:string,row:any,before:any,actor:any,agencyId:string){
 const name=row?.name||row?.title||row?.email||row?.message||'Record';
 const base={agencyId,actorId:actor?.user_id||actor?.id||null,entity:resource,entityId:row?.id||null,linkTab:TAB[resource]||'overview',agencyWide:true};
 if(resource==='leads'){
  if(verb==='created')return{...base,kind:'lead.created',title:'New enquiry received',body:`${name} enquired${row.area?` about ${row.area}`:''}.`,assigneeId:row.assigned_agent_id||null,dedupeKey:`lead-created:${row.id}`};
  if(before&&before.assigned_agent_id!==row.assigned_agent_id&&row.assigned_agent_id)
   return{...base,kind:before.assigned_agent_id?'lead.reassigned':'lead.assigned',category:'assignments',title:before.assigned_agent_id?'Lead reassigned to you':'Lead assigned to you',body:`${name} is now assigned to you.`,assigneeId:row.assigned_agent_id,agencyWide:false,dedupeKey:`lead-assign:${row.id}:${row.assigned_agent_id}:${row.updated_at||Date.now()}`};
  if(before&&before.status!==row.status)return{...base,kind:'lead.status_changed',title:'Lead status changed',body:`${name} is now ${row.status}.`,assigneeId:row.assigned_agent_id||null,dedupeKey:`lead-status:${row.id}:${row.status}:${row.updated_at||Date.now()}`};
 }
 if(resource==='viewings'){
  const status=row.status||'requested';
  return{...base,kind:`viewing.${status}`,category:'viewings',title:verb==='created'?'New viewing request':`Viewing ${status.replace(/_/g,' ')}`,body:`Viewing is ${status.replace(/_/g,' ')}.`,assigneeId:row.agent_id||null,dedupeKey:`viewing:${row.id}:${status}:${verb==='created'?'created':(row.updated_at||Date.now())}`};
 }
 if(resource==='follow_ups'){
  if(row.completed_at&&!before?.completed_at)return{...base,kind:'follow_up.completed',category:'follow_ups',title:'Follow-up completed',body:row.message||'Follow-up marked complete.',assigneeId:row.assigned_agent_id||null,dedupeKey:`fu-done:${row.id}`};
  if(verb==='created')return{...base,kind:'follow_up.created',category:'follow_ups',title:'Follow-up assigned',body:row.message||'New follow-up task.',assigneeId:row.assigned_agent_id||null,agencyWide:!row.assigned_agent_id,dedupeKey:`fu-created:${row.id}`};
  if(before&&before.assigned_agent_id!==row.assigned_agent_id&&row.assigned_agent_id)
   return{...base,kind:'follow_up.reassigned',category:'follow_ups',title:'Follow-up reassigned to you',body:row.message||'Follow-up task.',assigneeId:row.assigned_agent_id,agencyWide:false,dedupeKey:`fu-assign:${row.id}:${row.assigned_agent_id}:${Date.now()}`};
 }
 if(resource==='agency_invitations'&&verb==='created')
  return{...base,kind:'invitation.sent',category:'team',title:'Team invitation created',body:`Invitation for ${row.email} (${row.role}). Delivery depends on email provider configuration.`,dedupeKey:`invite-created:${row.id}`};
 if(resource==='members'&&before&&before.role!==row.role)
  return{...base,kind:'member.role_changed',category:'team',title:'Your role changed',body:`Your role is now ${row.role}.`,targetId:row.user_id,agencyWide:true,entityId:null,dedupeKey:`role:${row.user_id}:${row.role}:${Date.now()}`};
 if(resource==='properties'&&before&&before.status!==row.status)
  return{...base,kind:'property.status_changed',category:'enquiries',title:'Property status changed',body:`${name} is now ${row.status}.`,assigneeId:row.assigned_agent_id||null,dedupeKey:`prop-status:${row.id}:${row.status}:${row.updated_at||Date.now()}`};
 return null;
}
export async function notifyCrud(db:any,resource:string,verb:string,row:any,before:any,actor:any,agencyId:string,actorName='A teammate'){
 const ev=eventFor(resource,verb,row,before,actor,agencyId);
 const label=row?.name||row?.title||row?.email||'record';
 await recordActivity(db,agencyId,actor?.user_id||null,`${resource}.${verb}`,resource,row?.id||null,
  `${actorName} ${verb==='created'?'created':verb} ${resource.replace(/_/g,' ').replace(/s$/,'')} ${label}`);
 if(ev)await notify(db,ev);
}
