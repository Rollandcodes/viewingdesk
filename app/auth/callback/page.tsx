'use client';
import {useEffect,useState} from 'react'; import {browserClient} from '@/lib/supabase';
export default function Callback(){const [msg,setMsg]=useState('Completing sign-in…');
 useEffect(()=>{const db=browserClient(); if(!db){setMsg('Demo mode: Supabase not configured.');return;}
  db.auth.getSession().then(({data})=>{ if(data.session){location.href='/onboarding';} else setMsg('No session found. Request a new magic link from /login.'); });},[]);
 return <main><h1>Sign-in</h1><p role='status'>{msg}</p></main>;}
