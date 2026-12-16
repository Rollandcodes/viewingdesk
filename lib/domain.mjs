// Pure domain logic shared by API routes, dashboard demo mode and tests.
import {canInviteRole,canManageMember,canAssign,assignmentField,agentCanAccess,duplicateInvitation,normalizeEmail,invitationState} from './team.mjs';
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
  members:{table:'members',writeRoles:['owner','manager'],required:['agency_id','user_id','role']},
  subscriptions:{table:'subscriptions',writeRoles:['owner'],required:['agency_id','plan']},
  audit_logs:{table:'audit_logs',writeRoles:[],required:['agency_id','action']},
  property_images:{table:'property_images',writeRoles:['owner','manager','agent'],required:['agency_id','property_id','storage_path']},
  lead_property_candidates:{table:'lead_property_candidates',writeRoles:['owner','manager','agent'],required:['agency_id','lead_id','property_id']},
};
const PERMISSIONS = {
  owner:['agency:manage','members:manage','properties:write','leads:write','viewings:write','billing:manage','analytics:read','data:export','data:delete'],
  manager:['agency:manage','members:invite','members:manage-agents','properties:write','leads:write','viewings:write','analytics:read','data:export'],
  agent:['properties:write-assigned','leads:write-assigned','viewings:write-assigned','followups:complete-assigned','profile:update-own'],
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
  if(resource==='agency_invitations'){
    if(body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email).trim())) errors.email='Valid email required';
    if(body.role && !['manager','agent'].includes(body.role)) errors.role='Invitation role must be manager or agent';
  }
  if(resource==='lead_property_candidates'&&body.feedback&&!['candidate','relevant','not_suitable','shared','rejected','more_info'].includes(body.feedback)) errors.feedback='Invalid feedback';
  if(resource==='subscriptions' && body.plan && !['starter','growth','onboarding'].includes(body.plan)) errors.plan='Invalid plan';
  return errors;
}

export function stripProtected(body={}){
  const copy={...body};
  for(const k of ['id','created_at','updated_at','score','score_reasons','is_platform_admin','token','accepted_at','revoked_at','invited_by','expires_at','resent_at','resend_count','created_by']) delete copy[k];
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

// In-memory tenant-isolated store: demo mode + tests only. Production uses Supabase RLS + API checks.
export function createTenantStore(seed={}){
  const data={}; let seq=1;
  for(const r of Object.keys(CRUD_RESOURCES)) data[r]=[...(seed[r]||[])];
  const memberOf=(agencyId,userId)=>(data.members||[]).find(m=>m.agency_id===agencyId&&m.user_id===userId&&(!m.status||m.status==='active'));
  const err=(m,status=403)=>Object.assign(new Error(m),{status});
  function authorize(agencyId,userId,write=false,resource){
    const m=memberOf(agencyId,userId);
    if(!m) throw err('Not a member of this agency');
    if(resource==='agency_invitations'&&m.role==='agent') throw err('Role cannot access invitations');
    if(resource==='audit_logs'&&!['owner','manager'].includes(m.role)) throw err('Role cannot read audit logs');
    if(write && resource && !CRUD_RESOURCES[resource].writeRoles.includes(m.role)) throw err('Role cannot write this resource');
    return m;
  }
  const related=()=>({leads:data.leads,properties:data.properties,conversations:data.conversations});
  function checkAssignment(resource,body,actor){
    const f=assignmentField(resource); if(!f) return;
    if(actor.role==='agent'&&!body[f]) body[f]=actor.user_id;
    if(!canAssign(actor.role,actor.user_id,body[f]||null,data.members.filter(m=>m.agency_id===body.agency_id)))
      throw err('Assignee must be an active member of this agency'+(actor.role==='agent'?' and agents can only assign themselves':''));
  }
  return {
    list(resource,{agencyId,userId}={}){
      const m=authorize(agencyId,userId,false,resource);
      let rows=data[resource].filter(r=>r.agency_id===agencyId);
      if(m.role==='agent'&&resource!=='members') rows=rows.filter(r=>agentCanAccess(resource,r,userId,related()));
      return rows;
    },
    create(resource,body,{userId}={}){
      const actor=authorize(body.agency_id,userId,true,resource);
      body={...stripProtected(body)};
      if(resource==='members') throw err('Members join by invitation, not direct creation');
      if(resource==='agency_invitations'){
        body.email=normalizeEmail(body.email); body.role=body.role||'agent';
        if(!canInviteRole(actor.role,body.role)) throw err('Your role cannot invite a '+body.role);
        if(duplicateInvitation(data.agency_invitations,body.agency_id,body.email)) throw err('A pending invitation already exists for this email',409);
        if(data.members.some(m=>m.agency_id===body.agency_id&&normalizeEmail(m.email)===body.email)) throw err('That person is already a member',409);
        body.invited_by=userId; body.expires_at=new Date(Date.now()+14*864e5).toISOString();
        body.token='test-token-'+(seq++);
      }
      checkAssignment(resource,body,actor);
      const errors=validateRecord(resource,body); if(Object.keys(errors).length) throw Object.assign(new Error('Validation failed'),{status:400,errors});
      const row={id:`demo-${seq++}`,created_at:new Date().toISOString(),created_by:userId,...body};
      if(resource==='viewings'){
        const clash=data.viewings.some(v=>v.agency_id===body.agency_id&&!['cancelled','completed','no-show'].includes(v.status)&&v.time_utc===body.time_utc&&((body.agent_id&&v.agent_id===body.agent_id)||(body.property_id&&v.property_id===body.property_id)));
        if(clash) throw err('Double booking prevented',409);
      }
      data[resource].push(row); return row;
    },
    update(resource,id,patch,{agencyId,userId}={}){
      const actor=authorize(agencyId,userId,true,resource);
      const key=resource==='members'?'user_id':'id';
      const row=data[resource].find(r=>r[key]===id&&r.agency_id===agencyId);
      if(!row) throw err('Not found',404);
      patch=stripProtected({...patch}); delete patch.agency_id;
      if(resource==='members'){
        if(!canManageMember(actor,row,'change-role',patch.role)) throw err('You cannot change this member');
        patch={role:patch.role??row.role,status:patch.status??(row.status||'active'),display_name:patch.display_name??row.display_name};
      } else if(resource==='agency_invitations'){
        if(invitationState(row)!=='pending'&&patch.action) throw err('Invitation is '+invitationState(row),409);
        if(patch.action==='revoke') patch={revoked_at:new Date().toISOString()};
        else if(patch.action==='resend') patch={token:'test-token-'+(seq++),expires_at:new Date(Date.now()+14*864e5).toISOString(),resent_at:new Date().toISOString(),resend_count:(row.resend_count||0)+1};
        else throw err('Invitations can only be revoked or resent',400);
      } else {
        if(actor.role==='agent'&&!agentCanAccess(resource,row,userId,related())) throw err('Agents can only access records assigned to them');
        checkAssignment(resource,{...row,...patch,agency_id:agencyId},actor);
      }
      Object.assign(row,patch,{agency_id:agencyId,updated_at:new Date().toISOString()}); return row;
    },
    remove(resource,id,{agencyId,userId}={}){
      const actor=authorize(agencyId,userId,true,resource);
      const key=resource==='members'?'user_id':'id';
      const i=data[resource].findIndex(r=>r[key]===id&&r.agency_id===agencyId);
      if(i<0) throw err('Not found',404);
      if(resource==='members'&&!canManageMember(actor,data[resource][i],'remove')) throw err('You cannot remove this member');
      if(actor.role==='agent') throw err('Agents cannot delete agency records');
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
