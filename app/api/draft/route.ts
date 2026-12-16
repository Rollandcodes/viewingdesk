import {NextResponse} from 'next/server';
import {draftReply} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// AI/template drafts are for signed-in agents only; the agent reviews before sending.
export async function POST(req:Request){
  const db=userClient(req);
  if(!db) return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser();
  if(!user) return NextResponse.json({error:'Unauthenticated'},{status:401});
  const b=await req.json().catch(()=>({}));
  if(!['en','tr','ru','el'].includes(b.language||'en')) return NextResponse.json({error:'Language must be en/tr/ru/el'},{status:400});
  const lead={name:String(b.name||'').slice(0,80),area:String(b.area||'').slice(0,80),budget:Number(b.budget)||0,language:b.language||'en',agencyId:String(b.agencyId||'').slice(0,64)};
  return NextResponse.json(await draftReply(lead));
}
