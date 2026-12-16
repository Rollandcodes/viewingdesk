import {NextResponse} from 'next/server';
import {validateEnquiry,scoreLead,rateLimit} from '@/lib/core';
import {serviceClient} from '@/lib/supabase';
import {emailAlert} from '@/lib/email';
export async function POST(req:Request){
 const ip=req.headers.get('x-forwarded-for')||'local';
 if(!rateLimit(ip)) return NextResponse.json({error:'Too many requests'},{status:429});
 const body=await req.json().catch(()=>({}));
 const errors=validateEnquiry(body);
 if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
 const scored=scoreLead(body);
 const lead={...body,...scored,consentAt:new Date().toISOString(),status:'new'};
 const db=serviceClient();
 if(db && body.agencyId){
   const {data,error}=await db.from('leads').insert({agency_id:body.agencyId,name:body.name,phone:body.phone,area:body.area,budget:body.budget,move_in:body.moveIn||null,language:body.language,source:body.source||'form',score:scored.score,score_reasons:scored.reasons,status:'new',consent_at:lead.consentAt}).select().single();
   if(error) return NextResponse.json({error:error.message},{status:500});
   if(scored.band==='hot') await emailAlert(body.agencyEmail||'agency@example.com','New hot lead',`${body.name} ${body.area} score ${scored.score}`);
   return NextResponse.json({lead:data,simulated:false});
 }
 return NextResponse.json({lead,simulated:true,note:'Supabase env/agencyId missing; demo only, not stored'});
}
