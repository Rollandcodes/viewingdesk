import {NextResponse} from 'next/server';
import {userClient} from '@/lib/supabase';
// @ts-ignore pure JS
import {detectMarketOpportunities} from '@/lib/market-opportunities.mjs';
// @ts-ignore pure JS
import {mergeDetection,validateAction,isManagerRole} from '@/lib/opportunity-lifecycle.mjs';

// Stage 4.7B lifecycle API. On-load detection + manual refresh (owner/manager
// writes, idempotent upsert preserving human status/assignment). Agents read
// and manage only opportunities assigned to them (enforced again by RLS).
async function ctx(req:Request,agencyId:string){
  const db=userClient(req); if(!db)return{error:'Sign in required',status:401};
  const {data:{user}}=await db.auth.getUser(); if(!user)return{error:'Unauthenticated',status:401};
  if(!agencyId)return{error:'agencyId required',status:400};
  const {data:member}=await db.from('members').select('role,status')
    .eq('agency_id',agencyId).eq('user_id',user.id).maybeSingle();
  if(!member||member.status==='suspended')return{error:'Not a member of this agency',status:403};
  return{db,user,member,agencyId};
}
const pending=(e:any)=>e&&/market_opportunities/.test(e.message||'')&&
  /(does not exist|schema cache|relation)/i.test(e.message||'');

async function list(c:any){
  const {data,error}=await c.db.from('market_opportunities').select('*')
    .eq('agency_id',c.agencyId).order('priority_score',{ascending:false}).limit(200);
  if(error)return pending(error)
    ?{error:'Migration 016 not applied yet',status:503,migrationPending:true}
    :{error:error.message,status:500};
  return{opportunities:data||[]};
}

export async function GET(req:Request){
  const url=new URL(req.url);
  const c:any=await ctx(req,url.searchParams.get('agencyId')||'');
  if(c.error)return NextResponse.json({error:c.error},{status:c.status});
  let detected=0,refreshed=false;
  if(url.searchParams.get('refresh')==='1'&&isManagerRole(c.member.role)){
    const {data:agency}=await c.db.from('agencies').select('market,currency')
      .eq('id',c.agencyId).maybeSingle();
    const tables=['leads','properties','viewings','follow_ups'];
    const data:any={};
    await Promise.all(tables.map(async t=>{
      const {data:rows}=await c.db.from(t).select('*').eq('agency_id',c.agencyId).limit(1000);
      data[t]=rows||[];
    }));
    const now=Date.now(),range={start:now-90*864e5,end:now};
    const found=(detectMarketOpportunities as any)({leads:data.leads,properties:data.properties,
      viewings:data.viewings,followUps:data.follow_ups,market:agency?.market,
      currency:agency?.currency||'EUR',range,
      previousRange:{start:now-180*864e5,end:now-90*864e5},now}).opportunities||[];
    const {data:existing,error:exErr}=await c.db.from('market_opportunities')
      .select('*').eq('agency_id',c.agencyId);
    if(exErr&&pending(exErr))
      return NextResponse.json({error:'Migration 016 not applied yet',migrationPending:true},{status:503});
    const byKey=new Map((existing||[]).map((r:any)=>[r.dedupe_key,r]));
    for(const d of found){
      const row=mergeDetection(byKey.get(d.dedupeKey),{...d,agency_id:c.agencyId});
      const {error}=await c.db.from('market_opportunities')
        .upsert(row,{onConflict:'agency_id,dedupe_key'});
      if(!error)detected++;
    }
    refreshed=true;
  }
  const out:any=await list(c);
  if(out.error)return NextResponse.json(out,{status:out.status});
  return NextResponse.json({role:c.member.role,refreshed,detected,...out});
}

export async function POST(req:Request){
  const b=await req.json().catch(()=>({}));
  const c:any=await ctx(req,String(b.agencyId||''));
  if(c.error)return NextResponse.json({error:c.error},{status:c.status});
  const {data:opp,error}=await c.db.from('market_opportunities').select('*')
    .eq('id',String(b.id||'')).eq('agency_id',c.agencyId).maybeSingle();
  if(error&&pending(error))
    return NextResponse.json({error:'Migration 016 not applied yet',migrationPending:true},{status:503});
  if(!opp)return NextResponse.json({error:'Opportunity not found'},{status:404});
  const check=validateAction({role:c.member.role,userId:c.user.id,
    action:b.action,opportunity:opp,to:b.to});
  if(!check.ok)return NextResponse.json({error:check.error},{status:403});

  if(b.action==='transition'){
    const {data,error:e}=await c.db.from('market_opportunities')
      .update({status:b.to}).eq('id',opp.id).select('*').single();
    return e?NextResponse.json({error:e.message},{status:400}):NextResponse.json({opportunity:data});
  }
  if(b.action==='assign'){
    const assignee=b.assignedTo?String(b.assignedTo):null;
    if(assignee){
      const {data:m}=await c.db.from('members').select('user_id,status')
        .eq('agency_id',c.agencyId).eq('user_id',assignee).maybeSingle();
      if(!m||m.status==='suspended')
        return NextResponse.json({error:'Assignee is not an active agency member'},{status:400});
    }
    const {data,error:e}=await c.db.from('market_opportunities')
      .update({assigned_to:assignee}).eq('id',opp.id).select('*').single();
    return e?NextResponse.json({error:e.message},{status:400}):NextResponse.json({opportunity:data});
  }
  if(b.action==='create_task'){
    // Defense in depth: same-agency assignee + lead checked here AND inside
    // the atomic RPC / guard trigger. Task creation itself is one locked
    // transaction (create_opportunity_task) — no check-then-insert race,
    // no orphan follow_up on failure, concurrent calls return existing.
    const assignee=b.assignedTo?String(b.assignedTo):(opp.assigned_to||null);
    if(assignee){
      const {data:m}=await c.db.from('members').select('user_id,status')
        .eq('agency_id',c.agencyId).eq('user_id',assignee).maybeSingle();
      if(!m||m.status==='suspended')
        return NextResponse.json({error:'Assignee is not an active agency member'},{status:400});
    }
    const leadId=(opp.lead_ids||[])[0]||null;
    if(leadId){
      const {data:lead}=await c.db.from('leads').select('id')
        .eq('id',leadId).eq('agency_id',c.agencyId).maybeSingle();
      if(!lead)return NextResponse.json({error:'Linked lead does not belong to this agency'},{status:400});
    }
    const {data:result,error:e}=await c.db.rpc('create_opportunity_task',{
      p_opportunity_id:opp.id,p_agency_id:c.agencyId,p_assignee:assignee});
    if(e)return pending(e)||/create_opportunity_task/.test(e.message||'')
      ?NextResponse.json({error:'Migration 016 not applied yet',migrationPending:true},{status:503})
      :NextResponse.json({error:e.message},{status:400});
    const {data}=await c.db.from('market_opportunities').select('*')
      .eq('id',opp.id).eq('agency_id',c.agencyId).maybeSingle();
    return NextResponse.json({opportunity:data||opp,
      followUpId:result?.follow_up_id,existing:Boolean(result?.existing)});
  }
  return NextResponse.json({error:'Unknown action'},{status:400});
}
