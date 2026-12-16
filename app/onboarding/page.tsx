'use client';
import {useEffect,useState} from 'react'; import {browserClient} from '@/lib/supabase';
// @ts-ignore
import {validateAgencyInput,friendlyAgencyError,slugifyAgency,MARKET_OPTIONS,validateAgencySettings,agencySettingsFrom,SUPPORTED_LANGUAGES,CURRENCIES,TIMEZONES} from '@/lib/agency.mjs';
// @ts-ignore
import {marketConfig,PHOTO_BUCKET,validatePhotoFile,photoPath} from '@/lib/domain.mjs';
// @ts-ignore
import {publicEnquiryUrl,qrImageUrl} from '@/lib/enquiry.mjs';
// @ts-ignore
import {validateFirstProperty,advanceOnboarding} from '@/lib/onboarding.mjs';
const LABELS=[['agency','Agency'],['profile','Profile'],['property','First property'],['team','Team'],['enquiry','Enquiry link'],['done','Done']];
export default function Onboarding(){
 const [step,setStep]=useState('agency'); const [name,setName]=useState(''); const [slug,setSlug]=useState(''); const [market,setMarket]=useState('');
 const [msg,setMsg]=useState(''); const [busy,setBusy]=useState(false); const [agency,setAgency]=useState<any>(null); const [session,setSession]=useState<any>(null);
 const [existing,setExisting]=useState<any>(null); const [profile,setProfile]=useState<any>(null); const [prop,setProp]=useState<any>({listing_type:'rent',status:'available',currency:'EUR'});
 const [invite,setInvite]=useState<any>({email:'',role:'agent'}); const [inviteResult,setInviteResult]=useState<any>(null); const [skipped,setSkipped]=useState<string[]>([]);
 const preview=slugifyAgency(slug||name); const enquiryUrl=agency?.slug&&typeof window!=='undefined'?publicEnquiryUrl(window.location.origin,agency.slug):'';
 function persist(next:string,ag=agency,skip=skipped){ if(!ag?.id)return; const s=advanceOnboarding({step,skipped},{step:next,skipped:skip,agencyId:ag.id}); localStorage.setItem(`vd-onboarding-${ag.id}`,JSON.stringify(s)); setStep(next); setSkipped(s.skipped); }
 useEffect(()=>{(async()=>{const db=browserClient(); if(!db){setMsg('Supabase is not configured — onboarding cannot create real records.');return;}
   const {data:{session:s}}=await db.auth.getSession(); setSession(s);
   if(!s){setMsg('Sign in or create an account first. If email confirmation is on, confirm your email, then return here.');return;}
   const r=await fetch('/api/me',{headers:{Authorization:`Bearer ${s.access_token}`}}); const j=await r.json().catch(()=>({}));
   const m=j.memberships?.[0];
   if(m?.agencies){setExisting(m); setAgency(m.agencies); setProfile(agencySettingsFrom(m.agencies));
     try{const saved=JSON.parse(localStorage.getItem(`vd-onboarding-${m.agencies.id}`)||'null');
       if(saved?.step&&saved.step!=='done'){setStep(saved.step); setSkipped(saved.skipped||[]); setMsg('Welcome back — your setup progress was restored.');}
       else setStep('profile');}catch{setStep('profile');}
   }})();},[]);
 async function create(){
   const db=browserClient(); if(!db||busy||agency)return;
   const v=validateAgencyInput(name,slug,market);
   if(!market){setMsg('Choose your market: Northern Cyprus or Republic of Cyprus. They are configured separately.');return;}
   if(!v.ok){setMsg(v.error||'Check agency details.');return;}
   setBusy(true); setMsg('');
   try{const {data:{session:s}}=await db.auth.getSession(); if(!s){setMsg('Your session has expired. Sign in again.');return;}
     let {data,error}=await db.rpc('create_agency',{agency_name:v.name,agency_slug:v.slug,agency_market:market});
     if(error&&/function|schema cache|does not exist/i.test(error.message||'')){
       ({data,error}=await db.rpc('create_agency',{agency_name:v.name,agency_slug:v.slug}));
       if(!error){const a0=Array.isArray(data)?data[0]:data;
         const upd=await db.from('agencies').update({market,timezone:marketConfig(market).timezone,currency:marketConfig(market).currency}).eq('id',a0.id).select().single();
         if(!upd.error)data=upd.data; else setMsg(`Agency created, but market could not be saved: ${upd.error.message}`);}}
     if(error){setMsg(friendlyAgencyError(error));return;}
     const ag=Array.isArray(data)?data[0]:data; setAgency(ag); setExisting({role:'owner',agencies:ag});
     setProfile({...agencySettingsFrom(ag),name:ag.name,market:ag.market||market,timezone:ag.timezone||marketConfig(market).timezone,currency:ag.currency||'EUR'});
     persist('profile',ag,[]); setMsg(`Agency created: ${ag.name}. You are the owner. Continue setup or skip optional steps.`);
   }catch(e:any){setMsg(friendlyAgencyError(e));} finally{setBusy(false);}
 }
 async function saveProfile(){
   const db=browserClient(); if(!db||!agency||!profile)return;
   const v=validateAgencySettings(profile); if(!v.ok){setMsg(Object.values(v.errors).join(' '));return;}
   setBusy(true); const {data,error}=await db.from('agencies').update({...v.value,updated_at:new Date().toISOString()}).eq('id',agency.id).select().single(); setBusy(false);
   if(error){setMsg(/column/i.test(error.message)?'Profile fields need migration 008 in Supabase. You can skip and finish later in Settings.':error.message);return;}
   setAgency(data); setProfile(agencySettingsFrom(data)); persist('property',data); setMsg('Profile saved to Supabase. Refreshing will keep these values.');
 }
 async function addProperty(){
   if(!session||!agency)return; const v=validateFirstProperty({...prop,currency:agency.currency||'EUR'});
   if(!v.ok){setMsg(Object.values(v.errors).join(' '));return;}
   setBusy(true);
   const res=await fetch('/api/crud/properties',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agency.id,...v.value})});
   const j=await res.json().catch(()=>({})); setBusy(false);
   if(!res.ok){setMsg(j.error||'Could not save the property.');return;}
   setProp((p:any)=>({...p,id:j.data?.id})); setMsg(`Property saved: ${j.data?.title}. Add photos now or continue — photos can also be added in Dashboard → Properties.`);
 }
 async function uploadPhotos(files:FileList|null){
   const db=browserClient(); if(!db||!agency||!prop.id||!files?.length){setMsg('Save the property first, then add photos.');return;}
   setBusy(true); let saved=0;
   for(const file of Array.from(files).slice(0,10)){const bad=validatePhotoFile(file); if(bad){setMsg(`${file.name}: ${bad}`);continue;}
     const path=photoPath(agency.id,prop.id,file,`${Date.now()}-${Math.random().toString(36).slice(2,10)}`);
     const up=await db.storage.from(PHOTO_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
     if(up.error){setMsg(`Upload failed: ${up.error.message}`);continue;}
     const res=await fetch('/api/crud/property_images',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agency.id,property_id:prop.id,storage_path:path,alt_text:prop.title})});
     if(res.ok)saved++; else await db.storage.from(PHOTO_BUCKET).remove([path]);}
   setBusy(false); if(saved)setMsg(`${saved} photo(s) added.`);
 }
 async function sendInvite(){
   if(!session||!agency||!invite.email)return; setBusy(true);
   const res=await fetch('/api/crud/agency_invitations',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agency.id,email:invite.email,role:invite.role})});
   const j=await res.json().catch(()=>({})); setBusy(false);
   if(!res.ok){setMsg(j.error||'Could not create invitation.');return;}
   setInviteResult(j); setMsg(j.note||'Invitation created. Delivery is only claimed if the email provider accepted it; otherwise copy the link from Dashboard → Team.');
 }
 const skip=(next:string)=>{const s=[...new Set([...skipped,step])]; persist(next,agency,s); setMsg('Skipped for now — finish it later from the dashboard checklist.');};
 const setP=(k:string,v:any)=>setProfile((p:any)=>({...p,[k]:v}));
 return <div className='auth'>
  <section className='auth-brand'><a className='brand' href='/'>Viewing<span>Desk</span><small>by NorthStay Studio</small></a>
   <div><h1>Set up your agency, step by step.</h1><p className='lede'>Real records only — no sample property or fake enquiry is created for you. Skip optional steps and resume later.</p></div>
   <ol className='auth-points'>{LABELS.map(([id,l])=><li key={id} aria-current={step===id?'step':undefined}>{step===id?'● ':''}{l}{skipped.includes(id)?' (skipped)':''}</li>)}</ol></section>
  <section className='auth-form'><div className='auth-card onboarding-card'>
   <p className='eyebrow'>Guided setup · {LABELS.find(l=>l[0]===step)?.[1]}</p>
   {existing&&step!=='agency'&&<p className='alert' role='status'>Workspace: <b>{agency?.name}</b> · role {existing.role} · market {marketConfig(agency?.market).label}. Existing members are directed to this workspace — no duplicate agency is created.</p>}
   {step==='agency'&&<><h1>Your agency</h1>
     {!session&&<><p className='lede'>First sign in or create an account. Email verification, if enabled, must be completed before setup.</p><a className='btn btn-block' href='/login?next=/onboarding'>Sign in / create account</a></>}
     <label>Agency name<input value={name} onChange={e=>setName(e.target.value)} placeholder='e.g. Banyana Property' autoComplete='organization'/></label>
     <label>Operating market<select value={market} onChange={e=>setMarket(e.target.value)} required><option value='' disabled>Choose your market</option>{MARKET_OPTIONS.map(([v,l]:any)=><option key={v} value={v}>{l} ({marketConfig(v).phonePrefix}, {marketConfig(v).timezone})</option>)}</select></label>
     <p className='lede' style={{fontSize:15}}>Northern Cyprus and Republic of Cyprus are distinct — choosing one does not mean you operate in the other.</p>
     <label>Public slug<input value={slug} onChange={e=>setSlug(e.target.value)} placeholder={preview||'my-agency'}/></label>
     <p className='lede' style={{fontSize:15}}>{preview?<>Enquiry link name: <b>{preview}</b>. </>:''}Leave empty to generate from the name.</p>
     <button className='btn btn-block' disabled={busy||!session} onClick={create}>{busy?'Creating…':'Create agency & continue'}</button></>}
   {step==='profile'&&profile&&<><h1>Agency profile</h1><p className='lede'>Optional details can be skipped and completed in Settings.</p>
     <label>Agency name<input value={profile.name} onChange={e=>setP('name',e.target.value)}/></label>
     <label>Operating market<select value={profile.market} onChange={e=>{const m=e.target.value;setProfile((p:any)=>({...p,market:m,timezone:marketConfig(m).timezone,currency:marketConfig(m).currency}));}}>{MARKET_OPTIONS.map(([v,l]:any)=><option key={v} value={v}>{l}</option>)}</select></label>
     <label>Office location<input value={profile.location} onChange={e=>setP('location',e.target.value)} placeholder='Lefke / Limassol…'/></label>
     <label>Contact email<input type='email' value={profile.contact_email} onChange={e=>setP('contact_email',e.target.value)}/></label>
     <label>Phone / WhatsApp<input value={profile.phone} onChange={e=>setP('phone',e.target.value)} placeholder={profile.market==='republic_of_cyprus'?'+357 …':'+90 …'}/></label>
     <label>Website<input value={profile.website} onChange={e=>setP('website',e.target.value)} placeholder='https://…'/></label>
     <label>Description<textarea rows={2} value={profile.description} onChange={e=>setP('description',e.target.value)}/></label>
     <label>Logo URL<input value={profile.logo_url} onChange={e=>setP('logo_url',e.target.value)} placeholder='https://…'/></label>
     <div className='form-grid'><label>Currency<select value={profile.currency} onChange={e=>setP('currency',e.target.value)}>{CURRENCIES.map((c:string)=><option key={c}>{c}</option>)}</select></label>
     <label>Timezone<select value={profile.timezone} onChange={e=>setP('timezone',e.target.value)}>{TIMEZONES.map((t:string)=><option key={t}>{t}</option>)}</select></label></div>
     <p className='meta-note'>Supported languages</p><div className='lang-row'>{SUPPORTED_LANGUAGES.map(([v,l]:any)=><label key={v} className='lang-check'><input type='checkbox' checked={profile.supported_languages.includes(v)} onChange={e=>setP('supported_languages',e.target.checked?[...profile.supported_languages,v]:profile.supported_languages.filter((x:string)=>x!==v))}/>{l}</label>)}</div>
     <button className='btn btn-block' disabled={busy} onClick={saveProfile}>{busy?'Saving…':'Save profile & continue'}</button>
     <button className='btn btn-ghost btn-block' onClick={()=>skip('property')}>Skip for now</button></>}
   {step==='property'&&<><h1>First property</h1><p className='lede'>Add one real listing. Nothing is invented for you.</p>
     <label>Title *<input value={prop.title||''} onChange={e=>setProp({...prop,title:e.target.value})} placeholder='e.g. 2-bed near the marina'/></label>
     <label>Area *<input value={prop.area||''} onChange={e=>setProp({...prop,area:e.target.value})} placeholder='Lefke / Limassol…'/></label>
     <div className='form-grid'><label>Type<select value={prop.property_type||''} onChange={e=>setProp({...prop,property_type:e.target.value})}><option value=''>Choose</option>{['apartment','house','villa','studio','land','commercial'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Rent or sale<select value={prop.listing_type} onChange={e=>setProp({...prop,listing_type:e.target.value})}><option value='rent'>For rent</option><option value='sale'>For sale</option></select></label>
     <label>{prop.listing_type==='sale'?'Price':'Rent / month'} ({agency?.currency||'EUR'})<input type='number' min='0' value={prop.listing_type==='sale'?(prop.price??''):(prop.rent??'')} onChange={e=>setProp({...prop,[prop.listing_type==='sale'?'price':'rent']:e.target.value===''?undefined:Number(e.target.value)})}/></label>
     <label>Status<select value={prop.status} onChange={e=>setProp({...prop,status:e.target.value})}>{['available','draft','reserved','unavailable'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Bedrooms<input type='number' min='0' value={prop.bedrooms??''} onChange={e=>setProp({...prop,bedrooms:e.target.value})}/></label>
     <label>Bathrooms<input type='number' min='0' value={prop.bathrooms??''} onChange={e=>setProp({...prop,bathrooms:e.target.value})}/></label></div>
     <label>Description<textarea rows={2} value={prop.description||''} onChange={e=>setProp({...prop,description:e.target.value})}/></label>
     {!prop.id?<button className='btn btn-block' disabled={busy} onClick={addProperty}>{busy?'Saving…':'Save property'}</button>
     :<><label className='btn btn-ghost btn-block'>Add photos<input type='file' accept='image/jpeg,image/png,image/webp,image/avif' multiple hidden onChange={e=>{uploadPhotos(e.target.files);e.target.value='';}}/></label>
       <button className='btn btn-block' onClick={()=>persist('team')}>Continue</button></>}
     <button className='btn btn-ghost btn-block' onClick={()=>skip('team')}>Skip — add properties later</button></>}
   {step==='team'&&<><h1>Invite your team</h1><p className='lede'>Optional. Owner can invite managers/agents; manager can invite agents. Delivery is only claimed if the email provider accepts it — otherwise copy the link in Dashboard → Team.</p>
     <label>Email<input type='email' value={invite.email} onChange={e=>setInvite({...invite,email:e.target.value})} placeholder='agent@agency.com'/></label>
     <label>Role<select value={invite.role} onChange={e=>setInvite({...invite,role:e.target.value})}><option value='agent'>Agent</option>{existing?.role==='owner'&&<option value='manager'>Manager</option>}</select></label>
     <button className='btn btn-block' disabled={busy||!invite.email} onClick={sendInvite}>{busy?'Creating…':'Create invitation'}</button>
     {inviteResult&&<p className='alert' role='status'>{inviteResult.note||'Invitation created — see Dashboard → Team for pending status and copy link.'}</p>}
     <button className='btn btn-teal btn-block' onClick={()=>persist('enquiry')}>Continue</button>
     <button className='btn btn-ghost btn-block' onClick={()=>skip('enquiry')}>Skip team for now</button></>}
   {step==='enquiry'&&<><h1>Your enquiry link</h1><p className='lede'>Share this link/QR. Enquiries appear in Dashboard → Leads with an explained score. Do not submit a fake test enquiry into production — use a dedicated test agency for testing.</p>
     {enquiryUrl&&<><img src={qrImageUrl(enquiryUrl,220)} alt='QR code for your enquiry form' width={180} height={180} style={{display:'block',margin:'12px auto'}}/>
     <p style={{wordBreak:'break-all',fontWeight:700}}>{enquiryUrl}</p>
     <button className='btn btn-block' onClick={()=>{navigator.clipboard?.writeText(enquiryUrl);setMsg('Enquiry link copied.');}}>Copy link</button>
     <a className='btn btn-ghost btn-block' target='_blank' href={enquiryUrl}>Preview public form</a></>}
     <button className='btn btn-teal btn-block' onClick={()=>persist('done')}>Finish setup</button></>}
   {step==='done'&&<><h1>Workspace ready</h1><p className='lede'>Your dashboard checklist reflects actual saved data. Complete any skipped steps there.</p>
     <a className='btn btn-block' href='/dashboard'>Open dashboard</a></>}
   {msg&&<p className='alert' role='status'>{msg}</p>}
   <div className='auth-links'><a href='/dashboard'>Dashboard</a><a href='/login'>Sign in</a><a href='/'>Back to site</a></div>
  </div></section>
 </div>;
}
