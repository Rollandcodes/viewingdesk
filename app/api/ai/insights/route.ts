import {NextResponse} from 'next/server';
import {generateInsightsSummary,aiConfig} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS
import {computeInsights,usageInsights,validateSummaryRequest} from '@/lib/insights.mjs';
// @ts-ignore pure JS
import {scopeData} from '@/lib/analytics.mjs';

// Server-side aggregation over the caller's own agency only. Agents see only
// records scoped to them; owners/managers see agency-wide. Platform admins
// get global AI usage via /api/ai/usage?scope=global, not agency CRM data here.
async function load(req:Request,agencyId:string){
  const db=userClient(req); if(!db)return {error:'Sign in required',status:401};
  const {data:{user}}=await db.auth.getUser(); if(!user)return {error:'Unauthenticated',status:401};
  if(!agencyId)return {error:'agencyId required',status:400};
  const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended')return {error:'Not a member of this agency',status:403};
  const tables=['leads','properties','property_images','viewings','follow_ups','conversations','messages','members'];
  const data:any={};
  await Promise.all(tables.map(async tb=>{
    const {data:rows}=await db.from(tb).select('*').eq('agency_id',agencyId).limit(1000);
    data[tb]=rows||[];
  }));
  const scoped=(scopeData as any)(member.role,user.id,data);
  const [account,events]=await Promise.all([
    db.from('ai_credit_accounts').select('*').eq('agency_id',agencyId).maybeSingle(),
    db.from('ai_usage_events').select('*').eq('agency_id',agencyId).order('created_at',{ascending:false}).limit(200)]);
  return {db,user,member,data:scoped,
    usage:(usageInsights as any)(events.data||[],account.data||null),
    usageMigrationPending:Boolean(account.error||events.error)};
}
export async function GET(req:Request){
  const url=new URL(req.url);
  const ctx:any=await load(req,url.searchParams.get('agencyId')||'');
  if(ctx.error)return NextResponse.json({error:ctx.error},{status:ctx.status});
  const period=url.searchParams.get('period')||'weekly';
  const insights=(computeInsights as any)(ctx.data,period,new Date(),ctx.member.role,ctx.user.id);
  const cfg=aiConfig();
  return NextResponse.json({role:ctx.member.role,aiStatus:cfg.status,provider:cfg.provider,model:cfg.model,
    insights,usage:ctx.usage,usageMigrationPending:ctx.usageMigrationPending});
}
export async function POST(req:Request){
  const b=await req.json().catch(()=>({}));
  const ctx:any=await load(req,String(b.agencyId||''));
  if(ctx.error)return NextResponse.json({error:ctx.error},{status:ctx.status});
  const request=(validateSummaryRequest as any)(b);
  const insights=(computeInsights as any)(ctx.data,request.period,new Date(),ctx.member.role,ctx.user.id);
  const ai=await generateInsightsSummary({db:ctx.db,agencyId:String(b.agencyId),insights,kind:request.kind,
    idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)});
  return NextResponse.json({kind:request.kind,period:request.period,role:ctx.member.role,insights,...ai});
}
