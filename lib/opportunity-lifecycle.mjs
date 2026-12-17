// Stage 4.7B — opportunity lifecycle rules (pure, unit-tested).
// Human state (status, assignment, task link) always survives re-detection.
export const OPPORTUNITY_STATUSES=['detected','under_review','action_planned','in_progress','resolved','dismissed'];
export const TRANSITIONS={
  detected:['under_review','action_planned','dismissed'],
  under_review:['action_planned','in_progress','resolved','dismissed'],
  action_planned:['in_progress','resolved','dismissed'],
  in_progress:['resolved','dismissed','action_planned'],
  resolved:['under_review'],          // reopen
  dismissed:['under_review'],         // reopen
};
export const canTransition=(from,to)=>Boolean(TRANSITIONS[from]?.includes(to));
export const isManagerRole=role=>['owner','manager'].includes(role);

// Permission check for lifecycle actions. Returns {ok} or {ok:false,error}.
export function validateAction({role,userId,action,opportunity,to}={}){
  if(!opportunity)return{ok:false,error:'Opportunity not found'};
  const manager=isManagerRole(role);
  const assigned=opportunity.assigned_to&&opportunity.assigned_to===userId;
  if(!manager&&!assigned)return{ok:false,error:'Not permitted for this opportunity'};
  if(action==='assign'||action==='create_task'){
    if(!manager)return{ok:false,error:'Only owner or manager can assign or create tasks'};
    return{ok:true};
  }
  if(action==='transition'){
    if(!OPPORTUNITY_STATUSES.includes(to))return{ok:false,error:'Unknown status'};
    if(!canTransition(opportunity.status,to))
      return{ok:false,error:`Cannot move ${opportunity.status} to ${to}`};
    if(['resolved','dismissed'].includes(to)&&!manager)
      return{ok:false,error:'Only owner or manager can resolve or dismiss'};
    return{ok:true};
  }
  return{ok:false,error:'Unknown action'};
}

// Merge a fresh detection into the stored row: refresh evidence/counts/title,
// preserve human status, assignment and task link. Resolved/dismissed rows
// stay closed (detection_count still increments so recurrence is visible).
export function mergeDetection(existing,detected,now=new Date()){
  const base={
    agency_id:detected.agency_id,dedupe_key:detected.dedupeKey,category:detected.category,
    title:detected.title,evidence:detected.evidence,counts:detected.counts,
    evidence_strength:detected.evidenceStrength,priority:detected.priority,
    priority_score:detected.priorityScore,recommended_action:detected.recommendedAction,
    tab:detected.tab,lead_ids:detected.leadIds||[],property_ids:detected.propertyIds||[],
    methodology_version:detected.methodologyVersion,
    last_detected_at:now.toISOString(),
  };
  if(!existing)return{...base,status:'detected',assigned_to:null,follow_up_id:null,
    first_detected_at:now.toISOString(),detection_count:1};
  return{...base,id:existing.id,status:existing.status,assigned_to:existing.assigned_to??null,
    follow_up_id:existing.follow_up_id??null,
    first_detected_at:existing.first_detected_at,
    detection_count:(existing.detection_count||1)+1};
}

// Approved opportunity -> real CRM task (existing follow_ups primitive).
export function planTask(opportunity,{assignee,dueDays=2,now=new Date()}={}){
  if(opportunity.follow_up_id)return{existing:true,followUpId:opportunity.follow_up_id};
  const due=new Date(now.getTime()+dueDays*864e5);
  return{existing:false,payload:{
    agency_id:opportunity.agency_id,
    lead_id:(opportunity.lead_ids||[])[0]||null,
    due_utc:due.toISOString(),
    message:`Market opportunity: ${opportunity.title}. ${opportunity.recommended_action||''}`.trim().slice(0,500),
    assigned_agent_id:assignee||opportunity.assigned_to||null,
  }};
}
