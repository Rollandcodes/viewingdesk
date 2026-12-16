'use client';
import {useState,Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import {browserClient} from '@/lib/supabase';
function Invite(){const token=useSearchParams().get('token');const [msg,setMsg]=useState('');
 async function accept(){const db=browserClient();if(!db||!token){setMsg('Invalid invite link.');return;}
  const {data:{session}}=await db.auth.getSession();
  if(!session){location.href='/login';return;}
  const {error}=await db.rpc('accept_invitation',{invite_token:token});
  if(error)setMsg(error.message);else{setMsg('Welcome to the agency workspace.');setTimeout(()=>location.href='/dashboard',800);}}
 return <main style={{maxWidth:520,margin:'0 auto',padding:24}}><h1>Agency invitation</h1>
 <p>Sign in with the email the invitation was sent to, then accept.</p>{msg&&<p className='alert'>{msg}</p>}
 <button className='btn' onClick={accept}>Accept invitation</button></main>;}
export default function Page(){return <Suspense><Invite/></Suspense>;}
