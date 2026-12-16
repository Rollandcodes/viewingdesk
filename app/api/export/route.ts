import {NextResponse} from 'next/server';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS shared with tests
import {EXPORT_TABLES,buildExport,canExport,validateClosureRequest} from '@/lib/export.mjs';
async function auth(req:Request,agencyId:string){
  const db=userClient(req);
  if(!db) return {error:NextResponse.json({error:'Not configured or missing Authorization'},{status:501})};
  const {data:{user}}=await db.auth.getUser();
  if(!user) return {error:NextResponse.json({error:'Unauthenticated'},{status:401})};
  if(!agencyId) return {error:NextResponse.json({error:'agencyId required'},{status:400})};
  const {data:member}=await db.from('members').select('*').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||(member.status&&member.status!=='active')) return {error:NextResponse.json({error:'Not a member of this agency'},{status:403})};
  const {data:agency}=await db.from('agencies').select('*').eq('id',agencyId).maybeSingle();
  if(!agency) return {error:NextResponse.json({error:'Agency not found'},{status:404})};
  return {db,user,member,agency};
}
export async function GET(req:Request){
  const agencyId=new URL(req.url).searchParams.get('agencyId')||'';
  const c:any=await auth(req,agencyId); if(c.error) return c.error;
  if(!canExport(c.member.role)) return NextResponse.json({error:'Only the owner or a manager can export agency data'},{status:403});
  const tables:any={};
  for(const t of EXPORT_TABLES){const {data,error}=await c.db.from(t).select('*').eq('agency_id',agencyId); tables[t]=error?[]:(data||[]);}
  const {data:members}=await c.db.from('members').select('*').eq('agency_id',agencyId);
  const payload=(buildExport as any)({agency:c.agency,members:members||[],tables,exportedBy:c.user.id});
  return new NextResponse(JSON.stringify(payload,null,2),{headers:{'content-type':'application/json','content-disposition':`attachment; filename="viewingdesk-${c.agency.slug}-export.json"`,'cache-control':'no-store'}});
}
export async function POST(req:Request){
  const body=await req.json().catch(()=>({}));
  const c:any=await auth(req,body.agency_id||''); if(c.error) return c.error;
  const problem=validateClosureRequest({role:c.member.role,agency:c.agency,confirmation:body.confirmation});
  if(problem) return NextResponse.json({error:problem},{status:403});
  await c.db.from('activity_events').insert({agency_id:c.agency.id,actor:c.user.id,action:'agency.closure_requested',entity:'agencies',entity_id:c.agency.id,detail:'Agency closure requested by owner. Manual verification required before deletion.'}).then(()=>{},()=>{});
  await c.db.from('audit_logs').insert({agency_id:c.agency.id,actor:c.user.id,action:'agency.closure_requested',entity:'agencies',entity_id:c.agency.id}).then(()=>{},()=>{});
  return NextResponse.json({ok:true,status:'closure_requested',note:'Request recorded. Nothing has been deleted. NorthStay Studio will verify the owner, export/retention duties and storage files, then confirm deletion in writing. Other agencies are unaffected.'});
}
export async function DELETE(){return NextResponse.json({error:'Automated deletion is not offered. Use the owner closure request (POST) so identity and retention can be verified.'},{status:405});}
