'use client';
import {useEffect,useState,Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import {browserClient} from '@/lib/supabase';
function Invite(){
  const token=useSearchParams().get('token');
  const [msg,setMsg]=useState(''); const [busy,setBusy]=useState(false); const [email,setEmail]=useState('');
  useEffect(()=>{browserClient()?.auth.getSession().then(({data:{session}})=>setEmail(session?.user?.email||''));},[]);
  const next=encodeURIComponent(`/invite?token=${token||''}`);
  async function accept(){
    const db=browserClient();
    if(!db||!token){setMsg('This invite link is invalid. Ask the agency to send a new one.');return;}
    const {data:{session}}=await db.auth.getSession();
    if(!session){location.href=`/login?next=${next}`;return;}
    setBusy(true);
    const {error}=await db.rpc('accept_invitation',{invite_token:token});
    setBusy(false);
    if(error) setMsg(/invalid|expired|revoked/i.test(error.message)
      ? 'This invitation is invalid, expired or revoked. Ask the agency owner or manager to resend it.'
      : /does not match/i.test(error.message)
      ? `This invitation was sent to a different email. Sign out and sign in with the invited email (you are signed in as ${session.user.email}).`
      : error.message);
    else{setMsg('Welcome to the agency workspace. Opening your dashboard…');setTimeout(()=>location.href='/dashboard/team',800);}
  }
  return <main style={{maxWidth:520,margin:'0 auto',padding:24}}>
    <p className='eyebrow'>ViewingDesk by NorthStay Studio</p>
    <h1>Agency invitation</h1>
    <p>Sign in — or create an account — with the exact email the invitation was sent to, then accept. Invitation links expire in 14 days, work once, and cannot be reused after acceptance or revocation.</p>
    {email?<p className='alert' role='status'>Signed in as {email}</p>
      :<p><a className='btn btn-ghost' href={`/login?next=${next}`}>Sign in / create account first</a></p>}
    {msg&&<p className='alert' role='status'>{msg}</p>}
    <button className='btn' disabled={busy||!token} onClick={accept}>{busy?'Accepting…':'Accept invitation'}</button>
  </main>;
}
export default function Page(){return <Suspense><Invite/></Suspense>;}
