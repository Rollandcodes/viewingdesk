'use client';
import {useEffect,useMemo,useState} from 'react';
import {browserClient,supabaseConfigured} from '@/lib/supabase';
// @ts-ignore pure JS domain/core shared with tests
import {createTenantStore,dashboardStats,filterLeads} from '@/lib/domain.mjs';
// @ts-ignore
import {scoreLead,waLink,templateReply,cyprusTime} from '@/lib/core.mjs';

const DEMO_AGENCY='demo-agency'; const DEMO_USER='demo-owner';
const seed=()=>createTenantStore({
  members:[{agency_id:DEMO_AGENCY,user_id:DEMO_USER,role:'owner'}],
  properties:[{id:'demo-p1',agency_id:DEMO_AGENCY,title:'Sample 2-bed near EUL (sample)',area:'Lefke',rent:350,bedrooms:2,listing_type:'rent',status:'published',available:true}],
  leads:[{id:'demo-l1',agency_id:DEMO_AGENCY,name:'Sample Tenant (sample)',phone:'+905338425559',area:'Lefke',budget:350,language:'en',status:'new',score:88,priority:'high',band:'hot'}],
  viewings:[],follow_ups:[{id:'demo-f1',agency_id:DEMO_AGENCY,lead_id:'demo-l1',due_utc:new Date().toISOString(),message:'Follow up sample lead'}],
});
const TABS:[string,string][]=[['overview','Overview'],['leads','Leads'],['properties','Properties'],['viewings','Viewings'],['follow-ups','Follow-ups']];
export default function Dashboard(){
  const [store]=useState(seed); const [tick,setTick]=useState(0); const [tab,setTab]=useState('overview');
  const [status,setStatus]=useState(''); const [query,setQuery]=useState(''); const [msg,setMsg]=useState('');
  const [session,setSession]=useState<any>(null); const [remote,setRemote]=useState<any>(null);
  const [form,setForm]=useState<any>({});
  useEffect(()=>{const db=browserClient(); if(!db) return;
    db.auth.getSession().then(async({data})=>{setSession(data.session);
      if(data.session){const r=await fetch('/api/me',{headers:{Authorization:`Bearer ${data.session.access_token}`}}); setRemote(await r.json());}});},[]);
  const leads=useMemo(()=>filterLeads(store.list('leads',{agencyId:DEMO_AGENCY,userId:DEMO_USER}),{status,query}),[store,tick,status,query]);
  const properties=store.list('properties',{agencyId:DEMO_AGENCY,userId:DEMO_USER});
  const viewings=store.list('viewings',{agencyId:DEMO_AGENCY,userId:DEMO_USER});
  const followUps=store.list('follow_ups',{agencyId:DEMO_AGENCY,userId:DEMO_USER});
  const stats=dashboardStats({leads:store.list('leads',{agencyId:DEMO_AGENCY,userId:DEMO_USER}),viewings,followUps});
  const memberships=remote?.memberships?.length;
  const refresh=(m:string)=>{setMsg(m);setTick(t=>t+1);};
  function add(resource:string,body:any){try{store.create(resource,{agency_id:DEMO_AGENCY,...body},{userId:DEMO_USER});refresh(`${resource} created (demo mode, browser only).`);}catch(e:any){setMsg(e.message+(e.errors?': '+JSON.stringify(e.errors):''));}}
  function patch(resource:string,id:string,body:any){try{store.update(resource,id,body,{agencyId:DEMO_AGENCY,userId:DEMO_USER});refresh('Updated.');}catch(e:any){setMsg(e.message);}}
  function del(resource:string,id:string){try{store.remove(resource,id,{agencyId:DEMO_AGENCY,userId:DEMO_USER});refresh('Deleted.');}catch(e:any){setMsg(e.message);}}
  async function signOut(){await browserClient()?.auth.signOut(); location.href='/login';}
  const statCards=[
    {num:stats.totalEnquiries,lbl:'Total enquiries',sub:'All leads captured',cls:''},
    {num:stats.newEnquiries,lbl:'New',sub:'Waiting for first reply',cls:'pink'},
    {num:stats.qualified,lbl:'Qualified',sub:'Score 50 or above',cls:''},
    {num:stats.highPriority,lbl:'High priority',sub:'Score 80+ — reply first',cls:'sun'},
    {num:stats.pendingFollowUps,lbl:'Pending follow-ups',sub:'Due or overdue',cls:'pink'},
    {num:stats.viewingRequests,lbl:'Viewing requests',sub:'Awaiting confirmation',cls:'navy'},
    {num:stats.confirmedViewings,lbl:'Confirmed viewings',sub:'Booked by the agency',cls:''},
    {num:`${stats.viewingConversion}%`,lbl:'Viewing conversion',sub:'Enquiries to viewings',cls:'navy'},
  ];
  return <div className='shell'>
    <aside className='sidebar'>
      <a className='brand' href='/'>Viewing<span>Desk</span><small>by NorthStay</small></a>
      <nav className='side-nav' aria-label='Dashboard'>
        {TABS.map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}><span className='dot'/>{label}</button>)}
      </nav>
      <div className='side-foot'>
        {session&&<div className='side-user'><b>Signed in</b>{session.user.email}<br/>Memberships: {memberships??'…'} (RLS-scoped)</div>}
        <a href='/onboarding'>Create agency</a>
        <a href='/'>Back to site</a>
        {session?<button className='btn btn-ghost btn-sm' onClick={signOut}>Sign out</button>:<a className='btn btn-sm' href='/login'>Sign in</a>}
      </div>
    </aside>
    <main className='content'>
      <div className='topbar'>
        <div>
          <p className='eyebrow'>Agency dashboard</p>
          <h1>{TABS.find(t=>t[0]===tab)?.[1]}</h1>
        </div>
        <div className='top-actions'>
          <button className='btn btn-ghost btn-sm' onClick={()=>setTab('leads')}>Add a lead</button>
          <a className='btn btn-sm' href='/onboarding'>Create agency</a>
        </div>
      </div>
      <p className='lede'>{supabaseConfigured?(session?`Signed in as ${session.user.email}. Memberships: ${memberships??'…'} (RLS-scoped). The board below is labelled demo data until an agency is selected.`:'Supabase is configured but you are not signed in — sign in to see your agency. Showing labelled demo data.'):'Demo mode: Supabase not configured. All data below is sample, stored in this browser tab only.'}</p>
      {session&&memberships>0&&<div className='banner'><div><b>{remote?.memberships?.[0]?.agencies?.name||'Your agency'} is connected</b><p>Role: {remote?.memberships?.[0]?.role||'owner'} · Slug: {remote?.memberships?.[0]?.agencies?.slug||''} · Your real agency record is live in Supabase. The board below is still labelled demo data until agency data is wired in.</p></div><span className='pill pill-hot'>Live agency</span></div>}
      {session&&memberships===0&&<div className='banner'><div><b>One step left: create your agency</b><p>You are signed in, but no agency is linked to your account yet. Create one to get your enquiry link and real dashboard.</p></div><a className='btn' href='/onboarding'>Create agency</a></div>}
      {!session&&supabaseConfigured&&<div className='banner'><div><b>Sign in to see your real leads</b><p>Demo data is shown below. Your agency data is protected by row-level security.</p></div><a className='btn' href='/login'>Sign in</a></div>}
      {msg&&<p className='alert' role='status'>{msg}</p>}

      {tab==='overview'&&<>
        <section className='stat-grid' aria-label='Key numbers'>
          {statCards.map(c=><div key={c.lbl} className={`stat ${c.cls}`}><div className='num'>{c.num}</div><div className='lbl'>{c.lbl}</div><div className='sub'>{c.sub}</div></div>)}
        </section>
        <div className='grid-2'>
          <section className='panel'>
            <div className='panel-head'><h2>Reply first</h2><span className='pill pill-hot'>Hot leads</span></div>
            {leads.filter((l:any)=>(l.score??0)>=80).length===0?<div className='empty'>No high-priority leads yet.</div>
            :leads.filter((l:any)=>(l.score??0)>=80).map((l:any)=><div className='item' key={l.id}>
              <div className='who'><b>{l.name}</b><div className='meta'>{l.area} · €{l.budget}/month · {l.status}</div></div>
              <div className='actions'><span className='pill pill-hot'>Score {l.score}</span>
              <a className='btn btn-teal btn-sm' target='_blank' href={waLink(l.phone,templateReply(l))}>WhatsApp reply</a></div>
            </div>)}
            <p className='meta' style={{color:'var(--muted)',fontSize:15}}>WhatsApp opens pre-filled — you press send. Nothing is sent automatically.</p>
          </section>
          <section className='panel'>
            <div className='panel-head'><h2>Next steps</h2></div>
            <ol className='next-steps'>
              <li><span className='n'>1</span><span><b>Create your agency</b> to get a unique enquiry link and QR code.</span></li>
              <li><span className='n'>2</span><span><b>Add your properties</b> so enquiries match real listings.</span></li>
              <li><span className='n'>3</span><span><b>Share the link</b> on WhatsApp, Instagram and your listings.</span></li>
              <li><span className='n'>4</span><span><b>Confirm viewings</b> here — a viewing counts as booked only after you confirm it.</span></li>
            </ol>
          </section>
        </div>
      </>}

      {tab==='leads'&&<section className='panel'>
        <div className='panel-head'><h2>Leads</h2><span className='pill'>{leads.length} shown</span></div>
        <div className='toolbar'>
          <label>Search<input placeholder='Name, area…' value={query} onChange={e=>setQuery(e.target.value)}/></label>
          <label>Status filter<select value={status} onChange={e=>setStatus(e.target.value)}><option value=''>All statuses</option>{['new','contacted','viewing_booked','closed'].map(s=><option key={s}>{s}</option>)}</select></label>
        </div>
        {leads.length===0?<div className='empty'>No leads match. Try clearing the search or status filter.</div>
        :leads.map((l:any)=><article className='item' key={l.id}>
          <div className='who'><b>{l.name}</b> <span className={`pill ${(l.score??0)>=80?'pill-hot':(l.score??0)>=50?'':'pill-grey'}`}>Score {l.score} · {l.priority||l.band}</span>
            <div className='meta'>{l.area} · €{l.budget}/month · {l.phone}</div></div>
          <div className='actions'>
            <select aria-label='Lead status' value={l.status} onChange={e=>patch('leads',l.id,{status:e.target.value})}>{['new','contacted','viewing_booked','closed'].map(s=><option key={s}>{s}</option>)}</select>
            <a className='btn btn-teal btn-sm' target='_blank' href={waLink(l.phone,templateReply(l))}>WhatsApp (you press send)</a>
            <button className='btn btn-ghost btn-sm' onClick={()=>del('leads',l.id)}>Delete</button>
          </div>
        </article>)}
        <h3 style={{marginTop:26}}>Add lead</h3>
        <div className='form-grid'>
          <label>Name<input placeholder='Tenant name' onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <label>WhatsApp<input placeholder='+90…' onChange={e=>setForm({...form,phone:e.target.value})}/></label>
          <label>Area<input placeholder='Lefke, Girne…' onChange={e=>setForm({...form,area:e.target.value})}/></label>
          <label>Budget €/month<input placeholder='350' type='number' onChange={e=>setForm({...form,budget:Number(e.target.value)})}/></label>
        </div>
        <button className='btn' onClick={()=>{const s=scoreLead({...form,language:'en'});add('leads',{...form,language:'en',status:'new',...s});}}>Add lead</button>
      </section>}

      {tab==='properties'&&<section className='panel'>
        <div className='panel-head'><h2>Properties</h2><span className='pill'>{properties.length} listed</span></div>
        {properties.length===0?<div className='empty'>No properties yet. Add your first listing below.</div>
        :properties.map((p:any)=><article className='item' key={p.id}>
          <div className='who'><b>{p.title}</b> <span className={`pill ${p.status==='published'?'':'pill-grey'}`}>{p.status}</span>
            <div className='meta'>{p.area} · €{p.rent}/month · {p.bedrooms} bed</div></div>
          <div className='actions'>
            <button className='btn btn-ghost btn-sm' onClick={()=>patch('properties',p.id,{status:p.status==='published'?'archived':'published'})}>{p.status==='published'?'Archive':'Publish'}</button>
            <button className='btn btn-ghost btn-sm' onClick={()=>del('properties',p.id)}>Delete</button>
          </div>
        </article>)}
        <h3 style={{marginTop:26}}>Add property</h3>
        <div className='form-grid'>
          <label>Title<input placeholder='2-bed near EUL' onChange={e=>setForm({...form,title:e.target.value})}/></label>
          <label>Area<input placeholder='Lefke' onChange={e=>setForm({...form,parea:e.target.value})}/></label>
          <label>Rent €/month<input placeholder='350' type='number' onChange={e=>setForm({...form,rent:Number(e.target.value)})}/></label>
        </div>
        <button className='btn' onClick={()=>add('properties',{title:form.title,area:form.parea,rent:form.rent,bedrooms:1,listing_type:'rent',status:'draft',available:true})}>Add property</button>
      </section>}

      {tab==='viewings'&&<section className='panel'>
        <div className='panel-head'><h2>Viewings</h2><span className='pill pill-pink'>Agency confirms</span></div>
        <p className='lede'>A viewing counts as booked only after the agency confirms it. Times are shown in Cyprus time.</p>
        {viewings.length===0?<div className='empty'>No viewings yet. Request one for your first lead.</div>
        :viewings.map((v:any)=><article className='item' key={v.id}>
          <div className='who'><b>{cyprusTime(v.time_utc)}</b><div className='meta'>Status: {v.status}</div></div>
          <div className='actions'>
            <select aria-label='Viewing status' value={v.status} onChange={e=>patch('viewings',v.id,{status:e.target.value})}>{['requested','pending_confirmation','confirmed','completed','cancelled','rescheduled','no-show'].map(s=><option key={s}>{s}</option>)}</select>
            <button className='btn btn-ghost btn-sm' onClick={()=>del('viewings',v.id)}>Delete</button>
          </div>
        </article>)}
        <p style={{marginTop:18}}><button className='btn' onClick={()=>leads[0]&&add('viewings',{lead_id:leads[0].id,property_id:properties[0]?.id,agent_id:DEMO_USER,time_utc:new Date(Date.now()+864e5).toISOString(),status:'requested'})}>Request viewing tomorrow (first lead)</button></p>
      </section>}

      {tab==='follow-ups'&&<section className='panel'>
        <div className='panel-head'><h2>Follow-ups due</h2><span className='pill pill-hot'>{followUps.filter((f:any)=>!f.sent_at).length} due</span></div>
        {followUps.length===0?<div className='empty'>Nothing due. You are all caught up.</div>
        :followUps.map((f:any)=><article className='item' key={f.id}>
          <div className='who'><b>{f.message}</b><div className='meta'>{cyprusTime(f.due_utc)} · {f.sent_at?'sent':'due'}</div></div>
          <div className='actions'>{!f.sent_at&&<button className='btn btn-teal btn-sm' onClick={()=>patch('follow_ups',f.id,{sent_at:new Date().toISOString()})}>Mark sent</button>}</div>
        </article>)}
      </section>}
    </main>
  </div>;
}
