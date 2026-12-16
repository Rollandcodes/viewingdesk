import {NextResponse} from 'next/server';
import {validateRecord,stripProtected} from '@/lib/domain';
import {scoreLead} from '@/lib/core';
import {ctx,requireMember,checkAssignment,agentFilter,deliverInvitation,canInviteRole,normalizeEmail,fail} from '../_shared';
import {notifyCrud} from '@/lib/notify';

export async function GET(req:Request,{params}:{params:Promise<{resource:string}>}){
  const {resource}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const agencyId=new URL(req.url).searchParams.get('agencyId')||'';
  const r:any=await requireMember(c,agencyId,false,resource); if(r.error) return r.error;
  const {data,error}=await c.db.from(c.cfg.table).select('*').eq('agency_id',agencyId).order('created_at',{ascending:false}).limit(200);
  if(error) return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({data:await agentFilter(c,resource,data||[],r.member,agencyId)});
}
export async function POST(req:Request,{params}:{params:Promise<{resource:string}>}){
  const {resource}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const body:any=stripProtected(await req.json().catch(()=>({})));
  const r:any=await requireMember(c,body.agency_id,true,resource); if(r.error) return r.error;
  const actor=r.member;
  if(resource==='members') return fail('Members join by invitation, not direct creation',403).error;
  if(resource==='agency_invitations'){
    body.email=normalizeEmail(body.email); body.role=body.role||'agent';
    if(!canInviteRole(actor.role,body.role)) return fail(`Your role cannot invite a ${body.role}`,403).error;
    const {data:existing}=await c.db.from('agency_invitations').select('*').eq('agency_id',body.agency_id).ilike('email',body.email).is('accepted_at',null).gt('expires_at',new Date().toISOString());
    if((existing||[]).some((i:any)=>!i.revoked_at)) return fail('A pending invitation already exists for this email — resend or revoke it instead',409).error;
    const {data:members}=await c.db.from('members').select('email').eq('agency_id',body.agency_id).ilike('email',body.email);
    if(members?.length) return fail('That person is already a member of this agency',409).error;
    body.invited_by=c.user.id;
    body.expires_at=new Date(Date.now()+14*864e5).toISOString();
  }
  const aErr=await checkAssignment(c,resource,body,actor); if(aErr) return aErr.error;
  const errors=validateRecord(resource,body);
  if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
  if(['leads','properties','viewings','follow_ups','property_images','lead_property_candidates'].includes(resource)) body.created_by=c.user.id;
  if(resource==='leads'){const s=scoreLead({...body,moveIn:body.move_in,preferredViewingTime:body.preferred_viewing_time}); body.score=s.score; body.score_reasons=s.reasons; body.priority=s.priority;}
  let {data,error}=await c.db.from(c.cfg.table).insert(body).select().single();
  if(error&&/created_by|assigned_agent_id|revoked_at|column/i.test(error.message)){
    const retry={...body}; delete retry.created_by; if(resource==='properties') delete retry.assigned_agent_id;
    const again=await c.db.from(c.cfg.table).insert(retry).select().single();
    data=again.data; error=again.error;
    if(!error) data={...data,migration009Pending:true};
  }
  if(error) return NextResponse.json({error:error.code==='23505'?'A pending invitation already exists for this email':error.message},{status:error.code==='23505'?409:400});
  await c.db.from('audit_logs').insert({agency_id:body.agency_id,actor:c.user.id,action:`${resource}.created`,entity:resource,entity_id:data.id});
  await notifyCrud(c.db,resource,'created',data,null,actor,body.agency_id,actor.display_name||actor.email||'A teammate');
  const extra=resource==='agency_invitations'?await deliverInvitation(c,data,new URL(req.url).origin):{};
  return NextResponse.json({data,...extra},{status:201});
}
