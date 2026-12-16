import {NextResponse} from 'next/server';
import {generateCommunication} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS
import {communicationContext,validateCommRequest} from '@/lib/communication.mjs';
export async function POST(req:Request){
  const db=userClient(req); if(!db)return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser(); if(!user)return NextResponse.json({error:'Unauthenticated'},{status:401});
  const b=await req.json().catch(()=>({})); const agencyId=String(b.agencyId||''),leadId=String(b.leadId||'');
  if(!agencyId||!leadId)return NextResponse.json({error:'agencyId and leadId required'},{status:400});
  const request=(validateCommRequest as any)(b);
  if(!request.ok)return NextResponse.json({error:request.error},{status:400});
  const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended')return NextResponse.json({error:'Not a member of this agency'},{status:403});
  const {data:lead}=await db.from('leads').select('*').eq('id',leadId).eq('agency_id',agencyId).maybeSingle();
  if(!lead)return NextResponse.json({error:'Lead not found in this agency'},{status:404});
  if(member.role==='agent'&&lead.assigned_agent_id!==user.id&&lead.created_by!==user.id)
    return NextResponse.json({error:'Agents can use communication AI only for leads assigned to or created by them'},{status:403});
  const propertyId=String(b.propertyId||lead.property_id||'');
  const viewingId=String(b.viewingId||'');
  const [prop,view,convs]=await Promise.all([
    propertyId?db.from('properties').select('*').eq('id',propertyId).eq('agency_id',agencyId).maybeSingle():Promise.resolve({data:null}),
    viewingId?db.from('viewings').select('*').eq('id',viewingId).eq('agency_id',agencyId).eq('lead_id',leadId).maybeSingle():Promise.resolve({data:null}),
    db.from('conversations').select('id').eq('agency_id',agencyId).eq('lead_id',leadId)]);
  if(propertyId&&!prop.data)return NextResponse.json({error:'Property not found in this agency'},{status:404});
  if(viewingId&&!view.data)return NextResponse.json({error:'Viewing not found for this lead'},{status:404});
  const convIds=(convs.data||[]).map((c:any)=>c.id);
  const msgs=convIds.length?await db.from('messages').select('*').eq('agency_id',agencyId)
    .in('conversation_id',convIds).order('created_at',{ascending:true}).limit(50):{data:[]};
  const context=(communicationContext as any)({lead,property:prop.data,viewing:view.data,messages:msgs.data||[]});
  const ai=await generateCommunication({db,agencyId,context,request,
    idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)});
  return NextResponse.json({action:request.action,kind:request.kind,tone:request.tone,language:request.language,
    ...ai});
}
