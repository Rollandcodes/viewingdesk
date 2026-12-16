import {NextResponse} from 'next/server';
import {validateEnquiry,scoreLead,rateLimit} from '@/lib/core';
import {validAgencySlug} from '@/lib/enquiry.mjs';
import {serviceClient} from '@/lib/supabase';
import {emailAlert} from '@/lib/email';
import {notify,recordActivity} from '@/lib/notify';
export async function POST(req:Request){
 const ip=(req.headers.get('x-forwarded-for')||'local').split(',')[0].trim();
 if(!rateLimit(ip)) return NextResponse.json({error:'Too many requests'},{status:429});
 const body=await req.json().catch(()=>({}));
 const errors=validateEnquiry(body);
 if(!validAgencySlug(body.agencySlug)) (errors as any).agencySlug='Valid agency link required';
 if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
 const db=serviceClient();
 if(!db) return NextResponse.json({error:'Enquiry service is not configured. Please contact the agency directly.'},{status:503});
 // Agency is resolved server-side from its public slug. Caller-supplied
 // agencyId/agencyEmail are ignored, so this route cannot be used as an
 // email relay or to write into another agency.
 const {data:agency,error:agencyError}=await db.from('agencies').select('id,name,slug,owner_id,market').eq('slug',body.agencySlug).is('deleted_at',null).maybeSingle();
 if(agencyError) return NextResponse.json({error:'Could not verify agency'},{status:500});
 if(!agency) return NextResponse.json({error:'Agency not found'},{status:404});
 let propertyId=null;
 if(body.propertyId){const {data:prop}=await db.from('properties').select('id').eq('id',body.propertyId).eq('agency_id',agency.id).maybeSingle();
   if(!prop) return NextResponse.json({error:'Property not found for this agency'},{status:404}); propertyId=prop.id;}
 const scored=scoreLead(body);
 const {data,error}=await db.from('leads').insert({agency_id:agency.id,name:String(body.name).trim(),phone:body.phone,area:body.area,budget:body.budget||null,move_in:body.moveIn||null,intent:body.enquiryType||'rent',property_id:propertyId,language:body.language,source:'public_form',score:scored.score,score_reasons:scored.reasons,status:'new',market:agency.market||null,consent_at:new Date().toISOString()}).select('id').single();
 if(error) return NextResponse.json({error:'Could not save enquiry'},{status:500});
 await notify(db,{agencyId:agency.id,actorId:null,kind:'lead.created',category:'enquiries',title:'New enquiry received',body:`${String(body.name).trim()} enquired about ${body.area}.`,entity:'leads',entityId:data.id,linkTab:'leads',agencyWide:true,dedupeKey:`lead-created:${data.id}`});
 await recordActivity(db,agency.id,null,'leads.created','leads',data.id,`Enquiry received from ${String(body.name).trim()}`);
 if(scored.band==='hot'&&agency.owner_id){
   try{const {data:owner}=await db.auth.admin.getUserById(agency.owner_id);
     if(owner?.user?.email) await emailAlert(owner.user.email,'New hot lead on ViewingDesk',`${body.name} enquired about ${body.area} (score ${scored.score}). Open your ViewingDesk dashboard to reply.`);
   }catch{}
 }
 return NextResponse.json({ok:true,leadId:data.id,score:scored.score},{status:201});
}
