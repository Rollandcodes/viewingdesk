import {NextResponse} from 'next/server';
import {generateWidgetDraft} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
export async function POST(req:Request){
 const db=userClient(req); if(!db)return NextResponse.json({error:'Sign in required'},{status:401});
 const {data:{user}}=await db.auth.getUser(); if(!user)return NextResponse.json({error:'Unauthenticated'},{status:401});
 const b=await req.json().catch(()=>({})); const agencyId=String(b.agencyId||'');
 if(!agencyId)return NextResponse.json({error:'agencyId required'},{status:400});
 const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
 if(!member||member.status==='suspended')return NextResponse.json({error:'Not a member of this agency'},{status:403});
 return NextResponse.json(await generateWidgetDraft({db,agencyId,prompt:b.prompt,idempotencyKey:String(b.idempotencyKey||crypto.randomUUID()).slice(0,80)}));
}
