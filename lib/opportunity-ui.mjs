// Stage 4.7C — Market Opportunities UI helpers (pure, unit-tested).
// Deterministic presentation only: metrics come from Stage 4.7A detection
// stored by Stage 4.7B. AI may explain this evidence, never invent it.
import {TRANSITIONS,isManagerRole} from './opportunity-lifecycle.mjs';

export const CATEGORY_LABELS={
  supply_shortage:'Supply shortages',
  budget_gap:'Budget gaps',
  property_type_demand:'Property type demand',
  buyer_rental_demand:'Buyer / rental demand',
  inventory_performance:'Inventory performance',
  pipeline_opportunities:'Pipeline Opportunities',
};
export const STATUS_LABELS={
  detected:'Detected',under_review:'Under review',action_planned:'Action planned',
  in_progress:'In progress',resolved:'Resolved',dismissed:'Dismissed',
};
export const OPEN_STATUSES=['detected','under_review','action_planned','in_progress'];
export const categoryLabel=c=>CATEGORY_LABELS[c]||String(c||'Opportunity').replaceAll('_',' ');
export const statusLabel=s=>STATUS_LABELS[s]||String(s||'').replaceAll('_',' ');

export function filterOpportunities(list=[],{category='',status='',evidence='',priority='',query=''}={}){
  const q=String(query).trim().toLowerCase();
  return (list||[]).filter(o=>{
    if(category&&o.category!==category)return false;
    if(status==='open'&&!OPEN_STATUSES.includes(o.status))return false;
    if(status==='closed'&&OPEN_STATUSES.includes(o.status))return false;
    if(status&&status!=='open'&&status!=='closed'&&o.status!==status)return false;
    if(evidence&&o.evidence_strength!==evidence)return false;
    if(priority&&o.priority!==priority)return false;
    if(q&&!`${o.title||''} ${o.evidence?.detail||''} ${categoryLabel(o.category)}`.toLowerCase().includes(q))return false;
    return true;
  });
}

// Deterministic briefing stats. Recorded Budget at Risk stays split
// rent-monthly vs buy-total, never summed, never called revenue.
export function briefingStats(list=[]){
  const open=(list||[]).filter(o=>OPEN_STATUSES.includes(o.status));
  const byCategory={};
  for(const o of open)byCategory[o.category]=(byCategory[o.category]||0)+1;
  const budget={rentMonthly:0,buyTotal:0,currency:null};
  for(const o of open){
    if(o.category!=='pipeline_opportunities')continue;
    const c=o.counts||{};
    if(c.currency)budget.currency=c.currency;
    if(c.basis==='monthly')budget.rentMonthly+=Number(c.recordedBudget)||0;
    else if(c.basis==='total')budget.buyTotal+=Number(c.recordedBudget)||0;
  }
  return{
    total:(list||[]).length,open:open.length,
    urgent:open.filter(o=>o.priority==='urgent').length,
    high:open.filter(o=>o.priority==='high').length,
    unassigned:open.filter(o=>!o.assigned_to).length,
    limitedEvidence:open.filter(o=>o.evidence_strength==='Limited Evidence').length,
    byCategory,budget,
    top:[...open].sort((a,b)=>(b.priority_score||0)-(a.priority_score||0)).slice(0,3),
  };
}

export function allowedTransitions(role,userId,opportunity){
  if(!opportunity)return[];
  const manager=isManagerRole(role);
  const assigned=opportunity.assigned_to&&opportunity.assigned_to===userId;
  if(!manager&&!assigned)return[];
  return (TRANSITIONS[opportunity.status]||[])
    .filter(to=>manager||!['resolved','dismissed'].includes(to));
}
export const canManageOpportunity=(role,userId,o)=>
  Boolean(o&&(isManagerRole(role)||(o.assigned_to&&o.assigned_to===userId)));

// AI briefing prompt: verified stored evidence only, no customer names/ids.
export function buildBriefingPrompt(list=[]){
  const open=(list||[]).filter(o=>OPEN_STATUSES.includes(o.status)).slice(0,20);
  const rows=open.map(o=>({
    category:categoryLabel(o.category),title:o.title,status:o.status,
    priority:o.priority,evidenceStrength:o.evidence_strength,
    evidence:o.evidence?.explicit||o.evidence?.inferred||o.evidence?.detail||'',
    missing:o.evidence?.missing||'',counts:o.counts||{},
    recommendedAction:o.recommended_action||'',
  }));
  return `Explain these verified market opportunities for an estate agency owner. `+
    `Use ONLY the numbers and facts given; invent no statistics, causes or forecasts. `+
    `"Recorded Budget at Risk" is a pipeline proxy from customer-stated budgets, never revenue. `+
    `Evidence Strength describes evidence quality, not probability. `+
    `Output JSON only: {"summary":"...","priorities":["..."],"caveats":["..."]}\n`+
    JSON.stringify(rows);
}

// Reject AI briefing text containing numbers absent from verified evidence.
export function parseBriefing(text,list=[]){
  let j;try{j=JSON.parse(text);}catch{return null;}
  if(!j||typeof j.summary!=='string'||!j.summary.trim())return null;
  const allowed=new Set();
  const collect=v=>{if(typeof v==='number')allowed.add(String(v));
    else if(Array.isArray(v))v.forEach(collect);
    else if(v&&typeof v==='object')Object.values(v).forEach(collect);
    else if(typeof v==='string')for(const m of v.match(/\d+(?:\.\d+)?/g)||[])allowed.add(m);};
  collect((list||[]).map(o=>({title:o.title,evidence:o.evidence,counts:o.counts,
    priority_score:o.priority_score,detection_count:o.detection_count})));
  collect(briefingStats(list));
  const priorities=(Array.isArray(j.priorities)?j.priorities:[]).map(a=>String(a).slice(0,280)).slice(0,5);
  const caveats=(Array.isArray(j.caveats)?j.caveats:[]).map(a=>String(a).slice(0,280)).slice(0,5);
  const body=[j.summary,...priorities].join(' ');
  const unsupported=[...new Set((body.match(/\d+(?:\.\d+)?/g)||[])
    .filter(n=>!allowed.has(n)&&!allowed.has(String(Number(n)))))];
  if(unsupported.length)return null;
  return{summary:j.summary.trim().slice(0,1200),priorities,caveats};
}
