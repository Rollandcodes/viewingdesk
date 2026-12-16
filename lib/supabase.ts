import {createClient, type SupabaseClient} from '@supabase/supabase-js';
export const supabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY));
export function serviceClient(){const u=process.env.NEXT_PUBLIC_SUPABASE_URL,k=process.env.SUPABASE_SERVICE_ROLE_KEY; if(!u||!k) return null; return createClient(u,k,{auth:{persistSession:false}})}
export function anonClient(){const u=process.env.NEXT_PUBLIC_SUPABASE_URL,k=(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY); if(!u||!k) return null; return createClient(u,k)}
/** Client carrying the caller's JWT so Postgres RLS scopes every query to their agencies. */
export function userClient(req:Request): SupabaseClient|null{
  const u=process.env.NEXT_PUBLIC_SUPABASE_URL,k=(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const auth=req.headers.get('authorization'); if(!u||!k||!auth) return null;
  return createClient(u,k,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
}
let browser:SupabaseClient|null=null;
export function browserClient(){ if(browser) return browser; browser=anonClient(); return browser; }
