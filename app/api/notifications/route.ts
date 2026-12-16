import {NextResponse} from 'next/server';
import {userClient} from '@/lib/supabase';
import {notify,recordActivity} from '@/lib/notify';
// @ts-ignore pure JS shared with tests
import {reminderEvents,normalizePreferences,externalDelivery,unreadCount} from '@/lib/notifications.mjs';

async function ctx(req:Request,agencyId:string){
 const db=userClient(req); if(!db) return {error:NextResponse.json({error:'Not configured or missing Authorization'}, {status:501})};
 const {data:{user}}=await db.auth.getUser(); if(!user) return {error:NextResponse.json({error:'Unauthenticated'},{status:401})};
 const {data:member}=await db.from('members').select('*').eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
 if(!member||(member.status&&member.status!=='active')) return {error:NextResponse.json({error:'Not a member of this agency'},{status:403})};
 return {db,user,member};
}
async function generateReminders(db:any,agencyId:string,member:any){
 try{
  const {data:agency}=await db.from('agencies').select('timezone,market').eq('id',agencyId).maybeSingle();
  const tz=agency?.timezone||(agency?.market==='northern_cyprus'?'Asia/Famagusta':'Asia/Nicosia');
  const [leads,viewings,followUps]=await Promise.all(['leads','viewings','follow_ups'].map(t=>db.from(t).select('*').eq('agency_id',agencyId).limit(200)));
  // RLS scopes rows: agents only generate reminders for records they can access.
  const events=reminderEvents({leads:leads.data||[],viewings:viewings.data||[],follow_ups:followUps.data||[]},new Date(),tz);
  for(const ev of events)await notify(db,{...ev,agencyId,actorId:null});
 }catch{/* reminders are best-effort; listing still works */}
}
export async function GET(req:Request){
 const url=new URL(req.url); const agencyId=url.searchParams.get('agencyId')||'';
 const c:any=await ctx(req,agencyId); if(c.error)return c.error;
 await generateReminders(c.db,agencyId,c.member);
 const limit=Math.min(100,Math.max(1,Number(url.searchParams.get('limit')||50)));
 const offset=Math.max(0,Number(url.searchParams.get('offset')||0));
 const category=url.searchParams.get('category')||'';
 let q=c.db.from('notifications').select('*').eq('agency_id',agencyId).eq('user_id',c.user.id).is('archived_at',null)
  .order('created_at',{ascending:false}).range(offset,offset+limit-1);
 if(category)q=q.eq('category',category);
 const {data,error}=await q;
 if(error)return NextResponse.json({data:[],unread:0,preferences:normalizePreferences(),delivery:externalDelivery(process.env),
  migrationPending:/category|archived_at|column/i.test(error.message),error:error.message});
 let preferences=normalizePreferences();
 const {data:pref}=await c.db.from('notification_preferences').select('*').eq('agency_id',agencyId).eq('user_id',c.user.id).maybeSingle();
 if(pref)preferences=normalizePreferences(pref);
 let activity:any[]=[];
 const {data:acts}=await c.db.from('activity_events').select('*').eq('agency_id',agencyId).order('created_at',{ascending:false}).limit(50);
 activity=acts||[];
 return NextResponse.json({data:data||[],unread:unreadCount(data||[]),preferences,activity,delivery:externalDelivery(process.env)});
}
export async function PATCH(req:Request){
 const body=await req.json().catch(()=>({})); const agencyId=body.agency_id||'';
 const c:any=await ctx(req,agencyId); if(c.error)return c.error;
 const now=new Date().toISOString();
 if(body.action==='mark_all_read'){
  const {error}=await c.db.from('notifications').update({read_at:now}).eq('agency_id',agencyId).eq('user_id',c.user.id).is('read_at',null).is('archived_at',null);
  if(error)return NextResponse.json({error:error.message},{status:400});
  return NextResponse.json({ok:true});
 }
 if(body.action==='preferences'){
  const prefs=normalizePreferences(body.preferences||{});
  const {error}=await c.db.from('notification_preferences').upsert({agency_id:agencyId,user_id:c.user.id,...prefs,updated_at:now});
  if(error)return NextResponse.json({error:/notification_preferences|relation/i.test(error.message)?'Run migration 010 in Supabase to save notification preferences.':error.message},{status:400});
  return NextResponse.json({ok:true,preferences:prefs});
 }
 if(body.action==='settings_changed'){
  if(!['owner','manager'].includes(c.member.role))return NextResponse.json({error:'Only owner/manager can change settings'},{status:403});
  await notify(c.db,{agencyId,actorId:c.user.id,kind:'agency.settings_changed',category:'team',title:'Agency settings changed',body:'Agency profile or regional settings were updated.',entity:'agencies',entityId:agencyId,linkTab:'settings',agencyWide:true,dedupeKey:`settings:${agencyId}:${Date.now()}`});
  await recordActivity(c.db,agencyId,c.user.id,'agencies.updated','agencies',agencyId,`${c.member.display_name||c.member.email||'A teammate'} updated agency settings`);
  return NextResponse.json({ok:true});
 }
 if(!body.id)return NextResponse.json({error:'Notification id required'},{status:400});
 const patch=body.action==='archive'?{archived_at:now,read_at:now}:{read_at:now};
 const {data,error}=await c.db.from('notifications').update(patch).eq('id',body.id).eq('agency_id',agencyId).eq('user_id',c.user.id).select();
 if(error)return NextResponse.json({error:error.message},{status:400});
 if(!data?.length)return NextResponse.json({error:'Not found or not your notification'},{status:404});
 return NextResponse.json({ok:true,data:data[0]});
}
