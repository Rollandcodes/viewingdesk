import {NextResponse} from 'next/server'; import {userClient} from '@/lib/supabase';
export async function GET(req:Request){
  const db=userClient(req);
  if(!db) return NextResponse.json({error:'Supabase not configured or missing Authorization bearer token',simulated:true},{status:501});
  const {data:{user}}=await db.auth.getUser();
  if(!user) return NextResponse.json({error:'Unauthenticated'},{status:401});
  const [{data:profile},{data:memberships}]=await Promise.all([
    db.from('profiles').select('*').eq('id',user.id).maybeSingle(),
    db.from('members').select('agency_id,role,agencies(id,name,slug,default_language,market,currency,timezone)').eq('user_id',user.id)]);
  return NextResponse.json({user:{id:user.id,email:user.email},profile,memberships:memberships||[]});
}
