// Stage 3.2 team / invitation / RBAC pure logic (shared by API, UI, tests).
export const TEAM_ROLES=['owner','manager','agent'];
export const INVITE_ROLES=['manager','agent'];
export const normalizeEmail=e=>String(e||'').trim().toLowerCase();
export const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(e));

export function invitationState(inv,now=new Date()){
  if(!inv) return 'unknown';
  if(inv.accepted_at) return 'accepted';
  if(inv.revoked_at) return 'revoked';
  if(inv.expires_at&&new Date(inv.expires_at)<=now) return 'expired';
  return 'pending';
}
// Owner may invite manager/agent. Manager may invite agents only (no privilege escalation).
export function canInviteRole(actorRole,inviteRole){
  if(actorRole==='owner') return INVITE_ROLES.includes(inviteRole);
  if(actorRole==='manager') return inviteRole==='agent';
  return false;
}
// actor/target: {user_id,role}. action: 'change-role'|'remove'|'suspend'
export function canManageMember(actor,target,action='remove',newRole){
  if(!actor||!target||actor.user_id===target.user_id) return false; // never change own privileges/status
  if(target.role==='owner') return false; // ownership transfer is not supported in 3.2
  if(actor.role==='owner') return newRole===undefined||INVITE_ROLES.includes(newRole);
  if(actor.role==='manager') return target.role==='agent'&&(newRole===undefined||newRole==='agent');
  return false;
}
export function assignmentField(resource){
  return {leads:'assigned_agent_id',properties:'assigned_agent_id',follow_ups:'assigned_agent_id',viewings:'agent_id'}[resource]||null;
}
export function canAssign(actorRole,actorId,assigneeId,members=[]){
  if(!assigneeId) return actorRole!=='agent'; // agents keep work assigned to themselves
  const m=members.find(x=>x.user_id===assigneeId);
  if(!m||(m.status&&m.status!=='active')) return false;
  if(actorRole==='agent') return assigneeId===actorId;
  return ['owner','manager'].includes(actorRole);
}
// Agent scope: assigned to me or created by me. Owner/manager: agency-wide.
export function agentCanAccess(resource,row,userId,related={}){
  if(!row) return false;
  const mine=v=>!!v&&v===userId;
  switch(resource){
    case 'leads': case 'properties': case 'follow_ups':
      return mine(row.assigned_agent_id)||mine(row.created_by);
    case 'viewings': return mine(row.agent_id)||mine(row.created_by);
    case 'conversations': {
      const lead=(related.leads||[]).find(l=>l.id===row.lead_id);
      return !!lead&&agentCanAccess('leads',lead,userId,related);
    }
    case 'messages': {
      const conv=(related.conversations||[]).find(c=>c.id===row.conversation_id);
      return mine(row.sent_by)||(!!conv&&agentCanAccess('conversations',conv,userId,related));
    }
    case 'property_images': {
      const p=(related.properties||[]).find(x=>x.id===row.property_id);
      return mine(row.created_by)||(!!p&&agentCanAccess('properties',p,userId,related));
    }
    case 'lead_property_candidates': {
      const lead=(related.leads||[]).find(l=>l.id===row.lead_id);
      return mine(row.created_by)||(!!lead&&agentCanAccess('leads',lead,userId,related));
    }
    case 'members': return true; // team directory is visible to agency members
    default: return false;
  }
}
export function initials(member){
  const src=String(member?.display_name||member?.email||member?.role||'?').trim();
  const parts=src.split(/[\s@._-]+/).filter(Boolean);
  return (parts.slice(0,2).map(p=>p[0]).join('')||'?').toUpperCase();
}
export function memberStats(member,data={}){
  const id=member?.user_id;
  const count=(rows,field)=> (rows||[]).filter(r=>r[field]===id).length;
  return {
    leads:count(data.leads,'assigned_agent_id'),
    properties:count(data.properties,'assigned_agent_id'),
    viewings:count(data.viewings,'agent_id'),
    followUps:(data.follow_ups||[]).filter(f=>f.assigned_agent_id===id&&!f.completed_at&&!f.sent_at).length,
  };
}
export function filterTeam(members,{query='',role=''}={}){
  const q=query.trim().toLowerCase();
  return (members||[]).filter(m=>(!role||m.role===role)&&(!q||[m.display_name,m.email,m.role,m.status].filter(Boolean).join(' ').toLowerCase().includes(q)));
}
export function duplicateInvitation(invitations,agencyId,email,now=new Date()){
  const e=normalizeEmail(email);
  return (invitations||[]).find(i=>i.agency_id===agencyId&&normalizeEmail(i.email)===e&&invitationState(i,now)==='pending')||null;
}
// Honest delivery: email only counts when a provider is genuinely configured.
export function invitationDelivery(env={}){
  return env.RESEND_API_KEY&&env.ALERT_FROM_EMAIL
    ? {mode:'email',label:'Email provider configured — invitation email will be attempted.'}
    : {mode:'manual',label:'No email provider configured — copy the invite link and send it yourself. Nothing is emailed automatically.'};
}
