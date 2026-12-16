import {NextResponse} from 'next/server';
import {CRUD_RESOURCES,validateRecord,stripProtected} from '@/lib/domain';
import {scoreLead} from '@/lib/core';
import {userClient} from '@/lib/supabase';

async function ctx(req:Request,resource:string){
  const cfg=(CRUD_RESOURCES as any)[resource];
  if(!cfg) return {error:NextResponse.json({error:'Unknown resource'},{status:404})};
  const db=userClient(req);
  if(!db) return {error:NextResponse.json({error:'Supabase not configured or missing Authorization bearer token',simulated:true},{status:501})};
  const {data:{user}}=await db.auth.getUser();
  if(!user) return {error:NextResponse.json({error:'Unauthenticated'},{status:401})};
  return {cfg,db,user};
}
export async function GET(req:Request,{params}:{params:Promise<{resource:string}>}){
  const {resource}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const agencyId=new URL(req.url).searchParams.get('agencyId');
  let q=c.db.from(c.cfg.table).select('*').order('created_at',{ascending:false}).limit(200);
  if(agencyId) q=q.eq('agency_id',agencyId);
  const {data,error}=await q; // RLS returns only member agencies
  return error?NextResponse.json({error:error.message},{status:400}):NextResponse.json({data});
}
export async function POST(req:Request,{params}:{params:Promise<{resource:string}>}){
  const {resource}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const body:any=stripProtected(await req.json().catch(()=>({})));
  const errors=validateRecord(resource,body);
  if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
  if(resource==='leads'){const s=scoreLead({...body,moveIn:body.move_in,preferredViewingTime:body.preferred_viewing_time}); body.score=s.score; body.score_reasons=s.reasons; body.priority=s.priority;}
  const {data,error}=await c.db.from(c.cfg.table).insert(body).select().single();
  if(error) return NextResponse.json({error:error.message},{status:error.code==='23505'?409:400});
  await c.db.from('audit_logs').insert({agency_id:body.agency_id,actor:c.user.id,action:`${resource}.created`,entity:resource,entity_id:data.id});
  return NextResponse.json({data},{status:201});
}
