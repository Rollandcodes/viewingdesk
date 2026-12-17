import {NextResponse} from 'next/server';
import {generateMarketBriefing} from '@/lib/ai';
import {userClient} from '@/lib/supabase';

// Stage 4.7C AI Briefing. Reads only opportunities RLS already permits for
// this member (owner/manager agency-wide, agent assigned-only), then asks
// AI to explain that verified evidence via existing credit accounting.
export async function POST(req:Request){
  const b=await req.json().catch(()=>({}));
  const agencyId=String(b.agencyId||'');
  const db=userClient(req); if(!db)return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser(); if(!user)return NextResponse.json({error:'Unauthenticated'},{status:401});
  if(!agencyId)return NextResponse.json({error:'agencyId required'},{status:400});
  const {data:member}=await db.from('members').select('role,status')
    .eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended')
    return NextResponse.json({error:'Not a member of this agency'},{status:403});
  const {data:opportunities,error}=await db.from('market_opportunities').select('*')
    .eq('agency_id',agencyId).order('priority_score',{ascending:false}).limit(100);
  if(error)return /market_opportunities/.test(error.message||'')&&/(does not exist|schema cache|relation)/i.test(error.message||'')
    ?NextResponse.json({error:'Migration 016 not applied yet',migrationPending:true},{status:503})
    :NextResponse.json({error:error.message},{status:500});
  const ai=await generateMarketBriefing({db,agencyId,opportunities:opportunities||[],
    idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)});
  return NextResponse.json({role:member.role,opportunityCount:(opportunities||[]).length,...ai});
}
