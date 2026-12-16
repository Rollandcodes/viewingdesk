import {NextResponse} from 'next/server';
import {CRUD_RESOURCES,stripProtected,validateRecord} from '@/lib/domain';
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
export async function PATCH(req:Request,{params}:{params:Promise<{resource:string,id:string}>}){
  const {resource,id}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const body:any=stripProtected(await req.json().catch(()=>({}))); delete body.agency_id; // tenant cannot be moved
  const errors=validateRecord(resource,{agency_id:'x',title:'x',area:'x',name:'x',phone:'+3570000000',lead_id:'x',time_utc:new Date().toISOString(),due_utc:new Date().toISOString(),conversation_id:'x',body:'x',user_id:'x',role:'agent',plan:'starter',property_id:'x',storage_path:'x',...body});
  if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
  const {data,error}=await c.db.from(c.cfg.table).update(body).eq(resource==='members'?'user_id':'id',id).select().single();
  if(error) return NextResponse.json({error:error.message},{status:error.code==='23505'?409:400});
  if(!data) return NextResponse.json({error:'Not found or not your agency'},{status:404});
  return NextResponse.json({data});
}
export async function DELETE(req:Request,{params}:{params:Promise<{resource:string,id:string}>}){
  const {resource,id}=await params; const c:any=await ctx(req,resource); if(c.error) return c.error;
  const {data,error}=await c.db.from(c.cfg.table).delete().eq(resource==='members'?'user_id':'id',id).select();
  if(error) return NextResponse.json({error:error.message},{status:400});
  if(!data?.length) return NextResponse.json({error:'Not found or not your agency'},{status:404});
  return NextResponse.json({deleted:true});
}
