// Stage 3.8: agency-scoped export + closure-request rules (pure, tested).
export const EXPORT_TABLES=['properties','property_images','leads','viewings','follow_ups','conversations','messages','lead_events','consents','activity_events','subscriptions','invoices'];
const SECRET_FIELDS=['token','qr_token','password','secret','api_key','service_role_key'];
export function canExport(role){return ['owner','manager'].includes(role);}
export function canRequestClosure(role){return role==='owner';}
export function sanitizeExportRow(row={}){
  const out={};
  for(const [k,v] of Object.entries(row)) if(!SECRET_FIELDS.includes(k)) out[k]=v;
  return out;
}
export function sanitizeMembers(members=[]){
  return members.map(m=>sanitizeExportRow({user_id:m.user_id,role:m.role,status:m.status||'active',display_name:m.display_name||null,email:m.email||null,created_at:m.created_at||null,last_active_at:m.last_active_at||null}));
}
export function buildExport({agency,members=[],tables={},exportedAt=new Date().toISOString(),exportedBy=null}={}){
  const data={};
  for(const t of EXPORT_TABLES) data[t]=(tables[t]||[]).map(sanitizeExportRow);
  return {format:'viewingdesk-agency-export-v1',exported_at:exportedAt,exported_by:exportedBy,
    agency:sanitizeExportRow(agency||{}),members:sanitizeMembers(members),data,
    notes:'Scoped to this agency only. Invitation tokens and credentials are never exported. Photo files remain in storage; property_images contains their storage paths.'};
}
export function validateClosureRequest({role,agency,confirmation}={}){
  if(!canRequestClosure(role)) return 'Only the agency owner can request closure.';
  if(!agency?.slug) return 'Agency not found.';
  if(String(confirmation||'').trim()!==agency.slug) return `Type the agency slug (${agency.slug}) exactly to confirm.`;
  return null;
}
export const INTEGRATION_STATUS=[
  ['WhatsApp Business Platform','Manual workflow only','wa.me links; agent presses send. No WhatsApp Business API access.'],
  ['Resend email','Configured but not tested','Code sends via Resend when RESEND_API_KEY/RESEND_KEY is set (verified domain sender needed for external recipients); otherwise manual copy-link.'],
  ['AI drafts (OpenAI/Anthropic)','Configured when key set','Server-side provider with credit controls; drafts always need agent review.'],
  ['Payments','Not implemented','Manual invoice during pilot; no online charges.'],
  ['Google Calendar','Not implemented','Viewings live in ViewingDesk only.'],
];
