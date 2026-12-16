import {NextResponse} from 'next/server';
import {generateMatchExplanation} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS
import {matchForLead} from '@/lib/property-matching.mjs';
export async function POST(req:Request){
  const db=userClient(req); if(!db)return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser(); if(!user)return NextResponse.json({error:'Unauthenticated'},{status:401});
  const b=await req.json().catch(()=>({})); const agencyId=String(b.agencyId||''),leadId=String(b.leadId||'');
  if(!agencyId||!leadId)return NextResponse.json({error:'agencyId and leadId required'},{status:400});
  const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended')return NextResponse.json({error:'Not a member of this agency'},{status:403});
  const {data:lead}=await db.from('leads').select('*').eq('id',leadId).eq('agency_id',agencyId).maybeSingle();
  if(!lead)return NextResponse.json({error:'Lead not found in this agency'},{status:404});
  if(member.role==='agent'&&lead.assigned_agent_id!==user.id&&lead.created_by!==user.id)
    return NextResponse.json({error:'Agents can match only leads assigned to or created by them'},{status:403});
  const [props,cands]=await Promise.all([
    db.from('properties').select('*').eq('agency_id',agencyId).limit(500),
    db.from('lead_property_candidates').select('*').eq('agency_id',agencyId).eq('lead_id',leadId)]);
  const matching=(matchForLead as any)(lead,props.data||[],cands.data||[]);
  const ai=b.explain===false?{source:'deterministic',aiStatus:'not_requested',explanation:null}
    :await generateMatchExplanation({db,agencyId,lead,matches:[...matching.strong,...matching.near],
      idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)});
  return NextResponse.json({matching,...ai});
}
