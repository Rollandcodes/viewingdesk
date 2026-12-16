import {NextResponse} from 'next/server'; import {userClient} from '@/lib/supabase';
const FULL='agency_id,role,agencies(id,name,slug,default_language,market,currency,timezone,logo_url,description,contact_email,phone,website,location,address,supported_languages,operating_hours)';
const BASIC='agency_id,role,agencies(id,name,slug,default_language,market,currency,timezone,location,address,phone,operating_hours)';
export async function GET(req:Request){
  const db=userClient(req);
  if(!db) return NextResponse.json({error:'Supabase not configured or missing Authorization bearer token',simulated:true},{status:501});
  const {data:{user}}=await db.auth.getUser();
  if(!user) return NextResponse.json({error:'Unauthenticated'},{status:401});
  const [{data:profile},first]=await Promise.all([
    db.from('profiles').select('*').eq('id',user.id).maybeSingle(),
    db.from('members').select(FULL).eq('user_id',user.id)]);
  // Before migration 008 the profile columns do not exist; degrade gracefully.
  const memberships=first.error
    ? (await db.from('members').select(BASIC).eq('user_id',user.id)).data
    : first.data;
  return NextResponse.json({user:{id:user.id,email:user.email},profile,memberships:memberships||[],
    settingsMigrationPending:!!first.error});
}
