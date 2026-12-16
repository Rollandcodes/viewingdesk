// Pure domain logic shared by API routes, dashboard demo mode and tests.
// No personal traits are ever used for scoring or permissions.

export const ROLES = ['owner','manager','agent'];
export const LEAD_STATUSES = ['new','contacted','viewing_booked','closed'];
export const VIEWING_STATUSES = ['requested','proposed','pending_confirmation','confirmed','completed','cancelled','rescheduled','no-show'];
export const PROPERTY_STATUSES=['draft','published','available','reserved','rented','sold','unavailable','archived'];
export const ENQUIRY_TYPES=['rent','buy','general'];
export const CRUD_RESOURCES = {
  properties:{table:'properties',writeRoles:['owner','manager','agent'],required:['agency_id','title','area']},
  leads:{table:'leads',writeRoles:['owner','manager','agent'],required:['agency_id','name','phone']},
  viewings:{table:'viewings',writeRoles:['owner','manager','agent'],required:['agency_id','lead_id','time_utc']},
  follow_ups:{table:'follow_ups',writeRoles:['owner','manager','agent'],required:['agency_id','lead_id','due_utc']},
  conversations:{table:'conversations',writeRoles:['owner','manager','agent'],required:['agency_id','lead_id']},
  messages:{table:'messages',writeRoles:['owner','manager','agent'],required:['agency_id','conversation_id','body']},
  notifications:{table:'notifications',writeRoles:['owner','manager'],required:['agency_id','title']},
  agency_invitations:{table:'agency_invitations',writeRoles:['owner','manager'],required:['agency_id','email']},
  members:{table:'members',writeRoles:['owner'],required:['agency_id','user_id','role']},
  subscriptions:{table:'subscriptions',writeRoles:['owner'],required:['agency_id','plan']},
  property_images:{table:'property_images',writeRoles:['owner','manager','agent'],required:['agency_id','property_id','storage_path']},
};
const PERMISSIONS = {
  owner:['agency:manage','members:manage','properties:write','leads:write','viewings:write','billing:manage','analytics:read','data:export','data:delete'],
  manager:['properties:write','leads:write','viewings:write','analytics:read','data:export'],
  agent:['properties:write','leads:write','viewings:write'],
  super_admin:['platform:manage','agency:manage','members:manage','properties:write','leads:write','viewings:write','billing:manage','analytics:read','data:export','data:delete'],
};
export function can(role, permission){ return (PERMISSIONS[role]||[]).includes(permission); }

export function validateRecord(resource, body={}){
  const cfg = CRUD_RESOURCES[resource];
  if(!cfg) return {resource:'Unknown resource'};
  const errors={};
  for(const field of cfg.required) if(body[field]===undefined||body[field]===''||body[field]===null) errors[field]='Required';
  if(resource==='properties'){
    if(body.rent!==undefined && !(Number(body.rent)>=0)) errors.rent='Rent must be zero or more';
    if(body.bedrooms!==undefined && (!Number.isInteger(Number(body.bedrooms))||Number(body.bedrooms)<0)) errors.bedrooms='Bedrooms must be a whole number';
    if(body.listing_type && !['rent','sale'].includes(body.listing_type)) errors.listing_type='Must be rent or sale';
    if(body.status && !PROPERTY_STATUSES.includes(body.status)) errors.status='Invalid property status';
    if(body.price!==undefined&&body.price!==null&&!(Number(body.price)>=0)) errors.price='Price must be zero or more';
  }
  if(resource==='leads'){
    if(body.phone && !/^\+?[0-9 ()-]{7,20}$/.test(body.phone)) errors.phone='Valid phone required';
    if(body.budget!==undefined && body.budget!==null && !(Number(body.budget)>0)) errors.budget='Budget must be positive';
    if(body.language && !['en','tr','ru','el'].includes(body.language)) errors.language='Language must be en/tr/ru/el';
    if(body.status && !LEAD_STATUSES.includes(body.status)) errors.status='Invalid lead status';
  }
  if(resource==='viewings'){
    if(body.time_utc && Number.isNaN(Date.parse(body.time_utc))) errors.time_utc='Valid UTC time required';
    if(body.status && !VIEWING_STATUSES.includes(body.status)) errors.status='Invalid viewing status';
  }
  if(resource==='members' && body.role && !ROLES.includes(body.role)) errors.role='Invalid role';
  if(resource==='subscriptions' && body.plan && !['starter','growth','onboarding'].includes(body.plan)) errors.plan='Invalid plan';
  return errors;
}

export function stripProtected(body={}){
  const copy={...body};
  for(const k of ['id','created_at','updated_at','score','score_reasons','is_platform_admin']) delete copy[k];
  return copy;
}

export function filterLeads(leads,{status='',query='',band=''}={}){
  const q=query.trim().toLowerCase();
  return leads.filter(l=>(!status||l.status===status)&&(!band||l.band===band||l.priority===band)&&(!q||[l.name,l.phone,l.area,l.email].filter(Boolean).join(' ').toLowerCase().includes(q)));
}

export function dashboardStats({leads=[],viewings=[],followUps=[],now=new Date()}={}){
  const due=followUps.filter(f=>!f.completed_at && !f.sent_at && new Date(f.due_utc||f.dueUtc)<=now);
  return {
    totalEnquiries:leads.length,
    newEnquiries:leads.filter(l=>l.status==='new').length,
    qualified:leads.filter(l=>(l.score??0)>=50).length,
    highPriority:leads.filter(l=>(l.score??0)>=80).length,
    pendingFollowUps:due.length,
    viewingRequests:viewings.filter(v=>['requested','pending_confirmation'].includes(v.status)).length,
    confirmedViewings:viewings.filter(v=>v.status==='confirmed').length,
    viewingConversion:leads.length?Math.round(viewings.filter(v=>v.status==='confirmed'||v.status==='completed').length/leads.length*100):0,
  };
}

// In-memory tenant-isolated store: demo mode + tests only. Production uses Supabase RLS.
export function createTenantStore(seed={}){
  const data={}; let seq=1;
  for(const r of Object.keys(CRUD_RESOURCES)) data[r]=[...(seed[r]||[])];
  const memberOf=(agencyId,userId)=>(data.members||[]).find(m=>m.agency_id===agencyId&&m.user_id===userId);
  function authorize(agencyId,userId,write=false,resource){
    const m=memberOf(agencyId,userId);
    if(!m) throw Object.assign(new Error('Not a member of this agency'),{status:403});
    if(write && resource && !CRUD_RESOURCES[resource].writeRoles.includes(m.role)) throw Object.assign(new Error('Role cannot write this resource'),{status:403});
    return m;
  }
  return {
    list(resource,{agencyId,userId}={}){ authorize(agencyId,userId,false,resource); return data[resource].filter(r=>r.agency_id===agencyId); },
    create(resource,body,{userId}={}){
      authorize(body.agency_id,userId,true,resource);
      const errors=validateRecord(resource,body); if(Object.keys(errors).length) throw Object.assign(new Error('Validation failed'),{status:400,errors});
      const row={id:`demo-${seq++}`,created_at:new Date().toISOString(),...stripProtected(body)};
      if(resource==='viewings'){
        const clash=data.viewings.some(v=>v.agency_id===body.agency_id&&!['cancelled','completed','no-show'].includes(v.status)&&v.time_utc===body.time_utc&&((body.agent_id&&v.agent_id===body.agent_id)||(body.property_id&&v.property_id===body.property_id)));
        if(clash) throw Object.assign(new Error('Double booking prevented'),{status:409});
      }
      data[resource].push(row); return row;
    },
    update(resource,id,patch,{agencyId,userId}={}){
      authorize(agencyId,userId,true,resource);
      const row=data[resource].find(r=>r.id===id&&r.agency_id===agencyId);
      if(!row) throw Object.assign(new Error('Not found'),{status:404});
      Object.assign(row,stripProtected(patch),{agency_id:agencyId,updated_at:new Date().toISOString()}); return row;
    },
    remove(resource,id,{agencyId,userId}={}){
      authorize(agencyId,userId,true,resource);
      const i=data[resource].findIndex(r=>r.id===id&&r.agency_id===agencyId);
      if(i<0) throw Object.assign(new Error('Not found'),{status:404});
      return data[resource].splice(i,1)[0];
    },
    _data:data,
  };
}

// Property photos (Supabase Storage bucket created by migration 005).
export const PHOTO_BUCKET='property-photos';
export const PHOTO_MAX_BYTES=5*1024*1024;
export const PHOTO_TYPES={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'};
export function validatePhotoFile(file={}){
  if(!PHOTO_TYPES[file.type]) return 'Only JPG, PNG, WebP or AVIF photos are allowed.';
  if(!(file.size>0)) return 'That photo looks empty.';
  if(file.size>PHOTO_MAX_BYTES) return 'Photos must be 5 MB or smaller.';
  return '';
}
export function photoPath(agencyId,propertyId,file,unique){
  const ext=PHOTO_TYPES[file?.type]; if(!ext||!agencyId||!propertyId) return '';
  const safe=String(unique||'').replace(/[^a-zA-Z0-9-]/g,'')||'photo';
  return `${agencyId}/${propertyId}/${safe}.${ext}`;
}

// --- Stage 2.5 final closure: markets, names, follow-up/viewing helpers ---
export const MARKETS={
  northern_cyprus:{label:'Northern Cyprus',timezone:'Asia/Famagusta',phonePrefix:'+90',currency:'EUR'},
  republic_of_cyprus:{label:'Republic of Cyprus',timezone:'Asia/Nicosia',phonePrefix:'+357',currency:'EUR'},
};
export function marketLabel(market){return MARKETS[market]?.label||'Market not set';}
export function marketConfig(market){return MARKETS[market]||{label:'Market not set',timezone:'Asia/Nicosia',phonePrefix:'',currency:'EUR'};}
export function memberLabel(member,currentUser){
  if(!member) return 'Unassigned';
  if(currentUser&&member.user_id===currentUser.id) return `${currentUser.email||member.email||member.display_name||'You'} (you) · ${member.role}`;
  return `${member.display_name||member.email||`${member.role} member`} · ${member.role}`;
}
export function isFollowUpOpen(f){return !f?.completed_at&&!f?.sent_at;}
export function followUpState(f,now=new Date()){
  if(!isFollowUpOpen(f)) return 'completed';
  return new Date(f.due_utc||f.dueUtc)<=now?'overdue':'due';
}
function tzOffsetMs(timeZone,date){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(date);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-date.getTime();
}
// Interpret a datetime-local value as Cyprus wall time, return UTC ISO.
export function cyprusLocalToUtc(local){
  const m=String(local||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if(!m) return '';
  const guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);
  let utc=guess-tzOffsetMs('Asia/Nicosia',new Date(guess));
  utc=guess-tzOffsetMs('Asia/Nicosia',new Date(utc));
  return new Date(utc).toISOString();
}
export function cyprusLocalInput(date=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Nicosia',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(date);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
// Tomorrow at a sensible Cyprus wall-clock hour (never a past default).
export function defaultLocalTime(now=new Date(),hour=9){
  const tomorrow=new Date(now.getTime()+864e5);
  return `${cyprusLocalInput(tomorrow).slice(0,10)}T${String(hour).padStart(2,'0')}:00`;
}
export function viewingNames(viewing,leads=[],properties=[]){
  return {
    lead:leads.find(l=>l.id===viewing?.lead_id)?.name||'Lead not found',
    property:viewing?.property_id?(properties.find(p=>p.id===viewing.property_id)?.title||'Property not found'):'No property linked',
  };
}
