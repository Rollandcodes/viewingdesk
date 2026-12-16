
import {NextResponse} from 'next/server';
import {generateDraft} from '@/lib/ai';
import {userClient} from '@/lib/supabase';
// AI/template drafts for signed-in agency members only; agent reviews before sending (never auto-sent).
export async function POST(req:Request){
  const db=userClient(req);
  if(!db) return NextResponse.json({error:'Sign in required'},{status:401});
  const {data:{user}}=await db.auth.getUser();
  if(!user) return NextResponse.json({error:'Unauthenticated'},{status:401});
  const b=await req.json().catch(()=>({}));
  if(!['en','tr','ru','el'].includes(b.language||'en')) return NextResponse.json({error:'Language must be en/tr/ru/el'},{status:400});
  const agencyId=String(b.agencyId||'');
  if(!agencyId) return NextResponse.json({error:'agencyId required'},{status:400});
  const {data:member}=await db.from('members').select('role,status').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended') return NextResponse.json({error:'Not a member of this agency'},{status:403});
  const lead={name:String(b.name||'').slice(0,80),area:String(b.area||'').slice(0,80),budget:Number(b.budget)||0,language:b.language||'en'};
  const idempotencyKey=String(b.idempotencyKey||crypto.randomUUID()).slice(0,80);
  return NextResponse.json(await generateDraft({db,agencyId,userId:user.id,lead,idempotencyKey}));
}
