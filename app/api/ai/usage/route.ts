
import {NextResponse} from 'next/server';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS core
import {aiConfig,summariseUsage} from '@/lib/ai-core.mjs';
// Agency-scoped AI usage; platform admins may request ?scope=global.
export async function GET(req:Request){
  const db=userClient(req); if(!db) return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser(); if(!user) return NextResponse.json({error:'Unauthenticated'},{status:401});
  const url=new URL(req.url); const agencyId=url.searchParams.get('agencyId')||'';
  const cfg=aiConfig();
  const {data:profile}=await db.from('profiles').select('is_platform_admin').eq('id',user.id).maybeSingle();
  if(url.searchParams.get('scope')==='global'){
    if(!profile?.is_platform_admin) return NextResponse.json({error:'Platform admin only'},{status:403});
    const {data:events,error}=await db.from('ai_usage_events').select('*').order('created_at',{ascending:false}).limit(500);
    if(error) return NextResponse.json({status:'migration_pending',provider:cfg.provider,model:cfg.model,aiStatus:cfg.status});
    const byAgency:any={}; for(const e of events||[]) byAgency[e.agency_id]=(byAgency[e.agency_id]||0)+Number(e.credits_consumed||0);
    return NextResponse.json({scope:'global',aiStatus:cfg.status,provider:cfg.provider,model:cfg.model,byAgency,summary:summariseUsage(events||[])});
  }
  if(!agencyId) return NextResponse.json({error:'agencyId required'},{status:400});
  const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended') return NextResponse.json({error:'Not a member of this agency'},{status:403});
  const {data:account,error:aErr}=await db.from('ai_credit_accounts').select('*').eq('agency_id',agencyId).maybeSingle();
  const {data:events,error:eErr}=await db.from('ai_usage_events').select('*').eq('agency_id',agencyId).order('created_at',{ascending:false}).limit(200);
  if(aErr||eErr) return NextResponse.json({status:'migration_pending',aiStatus:cfg.status,provider:cfg.provider,model:cfg.model,
    message:'AI usage accounting needs migration 012 in Supabase. CRM is unaffected.'});
  return NextResponse.json({aiStatus:cfg.status,provider:cfg.provider,model:cfg.model,account:account||null,summary:summariseUsage(events||[],account)});
}
