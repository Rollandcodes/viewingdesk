import {NextResponse} from 'next/server'; import {serviceClient} from '@/lib/supabase';
// Authenticated agency export/delete: verify Supabase JWT in production; stub returns 501 without env.
export async function GET(){const db=serviceClient(); if(!db) return NextResponse.json({error:'Supabase not configured'},{status:501}); return NextResponse.json({note:'Use authenticated agency session; RLS scopes rows'})}
export async function DELETE(){return NextResponse.json({note:'Deletion requires authenticated owner; implement with service client after JWT verification'},{status:501})}
