import {NextResponse} from 'next/server';
import {stripProtected,validateRecord} from '@/lib/domain';
import {ctx,requireMember,checkAssignment,relatedFor,deliverInvitation,canManageMember,invitationState,randomBytes,fail} from '../../_shared';
// @ts-ignore
import {agentCanAccess} from '@/lib/team';
import {notifyCrud} from '@/lib/notify';

async function existing(c:any,resource:string,id:string,agencyId:string){
  const key=resource==='members'?'user_id':'id';
  const {data}=await c.db.from(c.cfg.table).select('*').eq(key,id).eq('agency_id',agencyId).maybeSingle();
  return data;
}
export async function PATCH(req:Request,{params}:{params:Promise<{resource:string,id:string}>}){
  const {resource,id}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const raw:any=await req.json().catch(()=>({}));
  const agencyId=raw.agency_id||new URL(req.url).searchParams.get('agencyId')||'';
  const action=raw.action;
  const body:any=stripProtected(raw); delete body.agency_id; delete body.action;
  const r:any=await requireMember(c,agencyId,true,resource); if(r.error) return r.error;
  const actor=r.member;
  const row=await existing(c,resource,id,agencyId);
  if(!row) return fail('Not found or not your agency',404).error;
  let patch:any=body; let extra:any={};
  if(resource==='members'){
    if(!canManageMember(actor,row,'change-role',body.role)) return fail('You cannot change this member — owners manage managers/agents, managers manage agents only, and nobody can change their own role',403).error;
    patch={};
    if(body.role!==undefined) patch.role=body.role;
    if(body.status!==undefined){ if(!['active','suspended'].includes(body.status)) return fail('Invalid member status',400).error; patch.status=body.status; }
    if(body.display_name!==undefined) patch.display_name=body.display_name;
    if(!Object.keys(patch).length) return fail('Nothing to update',400).error;
  } else if(resource==='agency_invitations'){
    const state=invitationState(row);
    if(action==='revoke'){
      if(state!=='pending') return fail(`Invitation is already ${state}`,409).error;
      patch={revoked_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    } else if(action==='resend'){
      if(state==='accepted'||state==='revoked') return fail(`Invitation is ${state} — create a new invitation instead`,409).error;
      patch={token:randomBytes(24).toString('hex'),expires_at:new Date(Date.now()+14*864e5).toISOString(),
        resent_at:new Date().toISOString(),resend_count:(row.resend_count||0)+1,updated_at:new Date().toISOString()};
    } else return fail('Invitations can only be revoked or resent',400).error;
  } else {
    if(actor.role==='agent'){
      const related=await relatedFor(c,agencyId);
      if(!agentCanAccess(resource,row,actor.user_id,related)) return fail('Agents can only access records assigned to them',403).error;
    }
    const aErr=await checkAssignment(c,resource,{...row,...body,agency_id:agencyId},actor); if(aErr) return aErr.error;
    const errors=validateRecord(resource,{agency_id:'x',title:'x',area:'x',name:'x',phone:'+3570000000',lead_id:'x',time_utc:new Date().toISOString(),due_utc:new Date().toISOString(),conversation_id:'x',body:'x',user_id:'x',role:'agent',plan:'starter',property_id:'x',storage_path:'x',...body});
    if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
  }
  const key=resource==='members'?'user_id':'id';
  let {data,error}=await c.db.from(c.cfg.table).update(patch).eq(key,id).eq('agency_id',agencyId).select().single();
  if(error&&/revoked_at|resent_at|resend_count|status|assigned_agent_id|column/i.test(error.message))
    return fail('Team fields are not in the database yet — run migration 009 in Supabase, then try again',400).error;
  if(error) return NextResponse.json({error:error.message},{status:error.code==='23505'?409:400});
  if(!data) return fail('Not found or not your agency',404).error;
  await c.db.from('audit_logs').insert({agency_id:agencyId,actor:c.user.id,action:`${resource}.${action||'updated'}`,entity:resource,entity_id:resource==='members'?null:data.id});
  await notifyCrud(c.db,resource,action||'updated',data,row,actor,agencyId,actor.display_name||actor.email||'A teammate');
  if(resource==='agency_invitations'&&action==='resend') extra=await deliverInvitation(c,data,new URL(req.url).origin);
  return NextResponse.json({data,...extra});
}
export async function DELETE(req:Request,{params}:{params:Promise<{resource:string,id:string}>}){
  const {resource,id}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const agencyId=new URL(req.url).searchParams.get('agencyId')||'';
  const r:any=await requireMember(c,agencyId,true,resource); if(r.error) return r.error;
  const actor=r.member;
  if(actor.role==='agent') return fail('Agents cannot delete agency records',403).error;
  const row=await existing(c,resource,id,agencyId);
  if(!row) return fail('Not found or not your agency',404).error;
  if(resource==='members'&&!canManageMember(actor,row,'remove'))
    return fail('You cannot remove this member — the owner cannot be removed and managers can only remove agents',403).error;
  const key=resource==='members'?'user_id':'id';
  const {data,error}=await c.db.from(c.cfg.table).delete().eq(key,id).eq('agency_id',agencyId).select();
  if(error) return NextResponse.json({error:error.message},{status:400});
  if(!data?.length) return fail('Not found or not your agency',404).error;
  await c.db.from('audit_logs').insert({agency_id:agencyId,actor:c.user.id,action:`${resource}.deleted`,entity:resource,entity_id:resource==='members'?null:id});
  await notifyCrud(c.db,resource,'deleted',row,row,actor,agencyId,actor.display_name||actor.email||'A teammate');
  return NextResponse.json({deleted:true});
}
