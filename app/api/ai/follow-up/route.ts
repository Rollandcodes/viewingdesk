import {NextResponse} from 'next/server';
import {generateFollowUpDraft} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS
import {leadContext} from '@/lib/lead-assistant.mjs';
// @ts-ignore pure JS
import {FOLLOWUP_DRAFT_KINDS,recommendedFollowUp} from '@/lib/smart-followups.mjs';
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
    return NextResponse.json({error:'Agents can use AI only on leads assigned to or created by them'},{status:403});
  const [props,views,follows,convs]=await Promise.all([
    db.from('properties').select('*').eq('agency_id',agencyId).limit(200),
    db.from('viewings').select('status,time_utc,property_id').eq('agency_id',agencyId).eq('lead_id',leadId),
    db.from('follow_ups').select('due_utc,message,completed_at').eq('agency_id',agencyId).eq('lead_id',leadId),
    db.from('conversations').select('id').eq('agency_id',agencyId).eq('lead_id',leadId)]);
  let messages:any[]=[]; const convIds=(convs.data||[]).map((c:any)=>c.id);
  if(convIds.length){const m=await db.from('messages').select('direction,body,created_at').in('conversation_id',convIds).order('created_at').limit(20);messages=m.data||[];}
  const properties=props.data||[]; const property=properties.find((p:any)=>p.id===lead.property_id)||null;
  const context=(leadContext as any)({lead,property,properties,viewings:views.data||[],followUps:follows.data||[],messages});
  const kind=FOLLOWUP_DRAFT_KINDS.includes(b.kind)?b.kind:'initial_followup';
  const recommendation=(recommendedFollowUp as any)({lead,followUps:follows.data||[],viewings:views.data||[]});
  return NextResponse.json({recommendation,...await generateFollowUpDraft({db,agencyId,context,kind,idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)})});
}
