'use client';
import {useState} from 'react'; import {browserClient} from '@/lib/supabase';
// @ts-ignore pure JS helpers shared with tests
import {validateAgencyInput,friendlyAgencyError,slugifyAgency} from '@/lib/agency.mjs';
export default function Onboarding(){
 const [name,setName]=useState(''); const [slug,setSlug]=useState(''); const [msg,setMsg]=useState(''); const [busy,setBusy]=useState(false); const [created,setCreated]=useState<any>(null);
 const preview=slugifyAgency(slug||name);
 async function create(){
   const db=browserClient();
   if(!db){setMsg('Demo mode: agency creation is simulated until Supabase env is configured.');return;}
   const v=validateAgencyInput(name,slug);
   if(!v.ok){setMsg(v.error||'Check the agency name and slug.');return;}
   setBusy(true); setMsg('');
   try{
     const {data:{session},error:sessionError}=await db.auth.getSession();
     if(sessionError||!session){setMsg('Your session has expired. Sign in again, then create your agency.');return;}
     const {data,error}=await db.rpc('create_agency',{agency_name:v.name,agency_slug:v.slug});
     if(error){setMsg(friendlyAgencyError(error));return;}
     const agency=Array.isArray(data)?data[0]:data;
     setCreated(agency);
     setMsg(`Agency created: ${agency?.name||v.name} (${agency?.slug||v.slug}). You are the owner. Opening dashboard…`);
     setTimeout(()=>location.href='/dashboard',900);
   }catch(e:any){setMsg(friendlyAgencyError(e));}
   finally{setBusy(false);}
 }
 return <div className='auth'>
  <section className='auth-brand'>
    <a className='brand' href='/'>Viewing<span>Desk</span><small>by NorthStay Studio</small></a>
    <div><h1>Set up your agency in a minute.</h1>
    <p className='lede'>You become the owner. Your slug becomes your public enquiry link name.</p></div>
    <ul className='auth-points'>
      <li>Starter trial included — no payment taken now</li>
      <li>Invite agents later, with roles</li>
      <li>Only your team can see your leads</li>
    </ul>
  </section>
  <section className='auth-form'><div className='auth-card'>
    <p className='eyebrow'>Create agency</p>
    <h1>Your agency</h1>
    <label>Agency name<input value={name} onChange={e=>setName(e.target.value)} placeholder='e.g. Banyana Property' autoComplete='organization'/></label>
    <label>Public slug (your form link)<input value={slug} onChange={e=>setSlug(e.target.value)} placeholder={preview||'my-agency'}/></label>
    <p className='lede' style={{fontSize:15}}>{preview?<>Your link name will be <b>{preview}</b>. </>:''}Leave the slug empty and we will make one from the name. If it is taken, we will tell you here — nothing is created twice.</p>
    <button className='btn btn-block' disabled={busy||!!created} onClick={create}>{busy?'Creating…':created?'Agency created':'Create agency'}</button>
    {msg&&<p className='alert' role='status'>{msg}</p>}
    {created&&<p><a className='btn btn-teal btn-block' href='/dashboard'>Open dashboard</a></p>}
    <div className='auth-links'><a href='/dashboard'>Dashboard</a><a href='/login'>Sign in</a><a href='/'>Back to site</a></div>
  </div></section>
 </div>;
}
