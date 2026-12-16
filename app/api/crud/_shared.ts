import {NextResponse} from 'next/server';
import {randomBytes} from 'crypto';
// @ts-ignore pure JS shared with tests
import {CRUD_RESOURCES} from '@/lib/domain';
// @ts-ignore
import {canInviteRole,canManageMember,canAssign,assignmentField,agentCanAccess,normalizeEmail,invitationState,invitationDelivery} from '@/lib/team';
import {userClient} from '@/lib/supabase';
import {emailAlert} from '@/lib/email';

export const fail=(error:string,status=400)=>({error:NextResponse.json({error},{status})});
export async function ctx(req:Request,resource:string){
  const cfg=(CRUD_RESOURCES as any)[resource];
  if(!cfg) return fail('Unknown resource',404);
  const db=userClient(req);
  if(!db) return fail('Supabase not configured or missing Authorization bearer token',501);
  const {data:{user}}=await db.auth.getUser();
  if(!user) return fail('Unauthenticated',401);
  return {cfg,db,user};
}
export async function membership(db:any,agencyId:string,userId:string){
  if(!agencyId) return null;
  const {data}=await db.from('members').select('*').eq('agency_id',agencyId).eq('user_id',userId).maybeSingle();
  if(!data||(data.status&&data.status!=='active')) return null;
  return data;
}
export async function requireMember(c:any,agencyId:string,write=false,resource=''){
  const m=await membership(c.db,agencyId,c.user.id);
  if(!m) return fail('Not a member of this agency',403);
  if(resource==='agency_invitations'&&m.role==='agent') return fail('Agents cannot access invitations',403);
  if(resource==='audit_logs'&&!['owner','manager'].includes(m.role)) return fail('Only the owner or a manager can read audit logs',403);
  if(write&&!c.cfg.writeRoles.includes(m.role)) return fail(`Your role (${m.role}) cannot change ${resource}`,403);
  return {member:m};
}
export async function agencyMembers(db:any,agencyId:string){
  const {data}=await db.from('members').select('*').eq('agency_id',agencyId);
  return data||[];
}
export async function checkAssignment(c:any,resource:string,body:any,actor:any){
  const f=assignmentField(resource); if(!f) return null;
  if(actor.role==='agent'&&!body[f]) body[f]=actor.user_id;
  const members=await agencyMembers(c.db,body.agency_id);
  if(!canAssign(actor.role,actor.user_id,body[f]||null,members))
    return fail('Assignee must be an active member of this agency'+(actor.role==='agent'?' and agents can only assign themselves':''),403);
  return null;
}
export async function relatedFor(c:any,agencyId:string){
  const [leads,properties,conversations]=await Promise.all([
    c.db.from('leads').select('id,assigned_agent_id,created_by').eq('agency_id',agencyId),
    c.db.from('properties').select('id,assigned_agent_id,created_by').eq('agency_id',agencyId),
    c.db.from('conversations').select('id,lead_id').eq('agency_id',agencyId),
  ]);
  return {leads:leads.data||[],properties:properties.data||[],conversations:conversations.data||[]};
}
export async function agentFilter(c:any,resource:string,rows:any[],actor:any,agencyId:string){
  if(actor.role!=='agent'||resource==='members') return rows;
  const related=await relatedFor(c,agencyId);
  return rows.filter((r:any)=>agentCanAccess(resource,r,actor.user_id,related));
}
export async function deliverInvitation(c:any,inv:any,origin:string){
  const delivery=invitationDelivery(process.env);
  if(delivery.mode!=='email') return {delivery:'manual_copy_link',note:delivery.label};
  const {data:agency}=await c.db.from('agencies').select('name').eq('id',inv.agency_id).maybeSingle();
  const link=`${origin}/invite?token=${inv.token}`;
  let r:any; try{ r=await emailAlert(inv.email,`You are invited to ${agency?.name||'an agency'} on ViewingDesk`,
    `You have been invited as ${inv.role}. Sign in with this email, then open your invitation link (expires in 14 days): ${link}`); }catch{ r=null; }
  return r?.ok?{delivery:'email_sent',note:'Invitation email sent.'}:{delivery:'email_failed_copy_link',note:'Email provider did not accept the message — copy the invite link and send it yourself.'};
}
export {canInviteRole,canManageMember,normalizeEmail,invitationState,randomBytes};
