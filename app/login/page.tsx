'use client';
import {useState} from 'react'; import {browserClient,supabaseConfigured} from '@/lib/supabase';
export default function Login(){
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [msg,setMsg]=useState(''); const [busy,setBusy]=useState('');
  const db=browserClient();
  async function act(kind:string){
    if(!db){setMsg('Demo mode: Supabase env not configured, so sign-in is simulated. Configure NEXT_PUBLIC_SUPABASE_URL/ANON_KEY to enable real Auth.');return;}
    if(!email){setMsg('Enter your email first.');return;}
    if((kind==='signin'||kind==='signup')&&!password){setMsg('Enter a password, or use the email magic link below.');return;}
    setBusy(kind); setMsg('');
    const redirect=`${location.origin}/auth/callback`;
    const r = kind==='magic' ? await db.auth.signInWithOtp({email,options:{emailRedirectTo:redirect}})
      : kind==='signup' ? await db.auth.signUp({email,password,options:{emailRedirectTo:redirect}})
      : kind==='reset' ? await db.auth.resetPasswordForEmail(email,{redirectTo:redirect})
      : await db.auth.signInWithPassword({email,password});
    setBusy('');
    setMsg(r.error?r.error.message:kind==='signin'?'Signed in. Opening your dashboard…':kind==='signup'?'Account created. If email confirmation is on, check your inbox, then sign in.':'Check your email for the link (also check spam).');
    if(kind==='signin'&&!r.error){const next=new URLSearchParams(location.search).get('next'); location.href=next&&next.startsWith('/')&&!next.startsWith('//')?next:'/dashboard';}
  }
  return <div className='auth'>
    <section className='auth-brand'>
      <a className='brand' href='/'>Viewing<span>Desk</span><small>by NorthStay Studio</small></a>
      <div>
        <h1>Never lose a tenant after hours.</h1>
        <p className='lede'>A tenant writes at 23:47. By 23:48 they are qualified and their viewing is requested.</p>
      </div>
      <div className='chat-card' aria-hidden='true'>
        <div className='when'><span>Sample chat</span><span>23:47</span></div>
        <div className='bubble'>Hello, is the 2+1 in Lefke still available? Budget €350, moving in next week.</div>
        <div className='bubble reply'>Qualified lead · Score 88 · Viewing requested for tomorrow 11:00.</div>
      </div>
      <ul className='auth-points'>
        <li>Enquiries qualified in English, Turkish, Russian and Greek</li>
        <li>Hot leads first, with the score explained</li>
        <li>Your agency data stays yours — row-level security</li>
      </ul>
    </section>
    <section className='auth-form'>
      <div className='auth-card'>
        <p className='eyebrow'>Agency login</p>
        <h1>Welcome back</h1>
        <p className='lede'>{supabaseConfigured?'Sign in to your agency dashboard. New here? Create an account with the same email and password.':'Demo mode — Supabase not configured; this form does not authenticate anyone.'}</p>
        <label>Email<input type='email' value={email} onChange={e=>setEmail(e.target.value)} autoComplete='email' placeholder='you@agency.com'/></label>
        <label>Password<input type='password' value={password} onChange={e=>setPassword(e.target.value)} autoComplete='current-password' placeholder='Your password'
          onKeyDown={e=>{if(e.key==='Enter')act('signin');}}/></label>
        <button className='btn btn-block' disabled={!!busy} onClick={()=>act('signin')}>{busy==='signin'?'Signing in…':'Sign in'}</button>
        <div className='divider'>new to ViewingDesk?</div>
        <div className='auth-alt'>
          <button className='btn btn-ghost btn-block' disabled={!!busy} onClick={()=>act('signup')}>{busy==='signup'?'Creating account…':'Create account'}</button>
          <button className='btn btn-teal btn-block' disabled={!!busy} onClick={()=>act('magic')}>{busy==='magic'?'Sending link…':'Email me a magic link'}</button>
        </div>
        {msg&&<p className='alert' role='status'>{msg}</p>}
        <div className='auth-links'>
          <button className='link-btn' disabled={!!busy} onClick={()=>act('reset')}>Reset password</button>
          <a href='/dashboard'>Dashboard</a>
          <a href='/onboarding'>Create agency</a>
          <a href='/'>Back to site</a>
        </div>
      </div>
    </section>
  </div>;
}
