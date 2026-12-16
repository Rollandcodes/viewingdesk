'use client';
import {useState} from 'react';
import {useParams,useSearchParams} from 'next/navigation';
export default function Enquire(){
 const {slug}=useParams<{slug:string}>(); const propertyId=useSearchParams().get('property'); const [type,setType]=useState('rent');
 const [msg,setMsg]=useState(''); const [busy,setBusy]=useState(false); const [done,setDone]=useState(false);
 async function submit(e:any){e.preventDefault(); setBusy(true); setMsg('');
  const f=new FormData(e.target);
  const body={agencySlug:slug,name:f.get('name'),phone:f.get('phone'),area:f.get('area'),budget:Number(f.get('budget'))||null,moveIn:type==='rent'?(f.get('moveIn')||null):null,enquiryType:type,propertyId,language:f.get('language'),consent:f.get('consent')==='on',website:f.get('website')};
  const r=await fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({})); setBusy(false);
  if(r.ok){setDone(true); setMsg('Thank you — your enquiry was sent to the agency. They will reply on WhatsApp.');}
  else setMsg(j.error||Object.values(j.errors||{}).join('. ')||'Could not send. Please check the form and try again.');}
 return <main style={{maxWidth:560,margin:'0 auto',padding:24}}>
  <p className='eyebrow'>ViewingDesk enquiry</p><h1>Ask about a property</h1>
  <p className='lede'>Send your details to <b>{slug}</b>. The agency replies on WhatsApp — no account needed.</p>
  {msg&&<p className='alert' role='status'>{msg}</p>}
  {!done&&<form onSubmit={submit} style={{display:'grid',gap:14}}>
   <label>Your name *<input name='name' required autoComplete='name' placeholder='e.g. Amina Tenant'/></label>
   <label>WhatsApp number *<input name='phone' required autoComplete='tel' placeholder='+90… or +357…'/></label>
   <label>Area you want *<input name='area' required placeholder='e.g. Lefke, Girne, Limassol'/></label>
   <label>I want to<select value={type} onChange={e=>setType(e.target.value)}><option value='rent'>Rent a property</option><option value='buy'>Buy a property</option><option value='general'>Ask a general question</option></select></label>
   {type!=='general'&&<label>{type==='buy'?'Purchase budget € *':'Budget €/month *'}<input name='budget' type='number' min='1' required placeholder={type==='buy'?'e.g. 150000':'e.g. 650'}/></label>}
   {type==='rent'&&<label>Move-in date<input name='moveIn' type='date'/></label>}
   <label>Language<select name='language' defaultValue='en'><option value='en'>English</option><option value='tr'>Türkçe</option><option value='ru'>Русский</option><option value='el'>Ελληνικά</option></select></label>
   <input name='website' tabIndex={-1} autoComplete='off' style={{display:'none'}} aria-hidden='true'/>
   <label style={{display:'flex',gap:8,alignItems:'flex-start'}}><input name='consent' type='checkbox' required style={{width:'auto',marginTop:4}}/> I agree the agency may contact me about this enquiry.</label>
   <button className='btn' disabled={busy}>{busy?'Sending…':'Send enquiry'}</button>
  </form>}
 </main>;
}
