// Stage 4.7A — deterministic market opportunity calculations.
// Pure module: agency-scoped records in, evidence-based opportunities out.
// AI may explain these results later; it must never invent the metrics.
// No sample data, no fabricated percentages (% hidden below denominator 5),
// rental and sales always analysed separately, single operating market only.
import {TOWNS,normaliseTown,share,budgetBands} from './market-intelligence.mjs';

export const OPPORTUNITY_CATEGORIES=[
  'supply_shortage','budget_gap','property_type_demand',
  'buyer_rental_demand','inventory_performance','pipeline_opportunities'];
export const EVIDENCE_STRENGTH=['Strong Evidence','Moderate Evidence','Limited Evidence'];
export const METHODOLOGY_VERSION='4.7A.1';

// Thresholds (documented in docs/STAGE47A-MARKET-OPPORTUNITIES.md)
export const THRESHOLDS={
  minDemand:2,            // minimum enquiries before a segment opportunity fires
  shortageRatio:3,        // demand >= 3 x available inventory …
  shortageGap:3,          // … and demand - inventory >= 3 (limited-inventory shortage)
  intentShiftPp:15,       // percentage-point intent-share shift vs previous period
  minDenominator:5,       // percentages / shifts need denominator >= 5
  staleInventoryDays:30,  // available property age with zero linked interest
  stalledLeadHours:48,    // open lead with no next action for this long
};
const DAY=864e5;
const t=v=>{const n=Date.parse(v||'');return Number.isNaN(n)?null:n;};
const inRange=(v,r)=>{const n=t(v);return n!==null&&(r.start===null||n>=r.start)&&n<=r.end;};
const isAvailable=p=>p.available!==false&&['available','published'].includes(p.status||'available');
const amount=p=>Number(p.listing_type==='sale'?p.price:p.rent)||0;
const intentOf=l=>['rent','buy'].includes(l.intent)?l.intent:null;
const listingOf=intent=>intent==='buy'?'sale':'rent';

// Evidence Strength describes evidence quality (sample size), NOT probability.
export function evidenceStrength(sample){
  if(sample>=10)return 'Strong Evidence';
  if(sample>=5)return 'Moderate Evidence';
  return 'Limited Evidence';
}
// Priority score 0-100, published formula: category base + capped demand signal.
const BASE={supply_shortage:55,pipeline_opportunities:50,budget_gap:45,
  buyer_rental_demand:40,property_type_demand:35,inventory_performance:30};
export function priorityScore(category,signal){
  return Math.min(100,(BASE[category]||30)+Math.min(40,Math.max(0,signal)*2));
}
export const priorityLabel=score=>score>=75?'urgent':score>=55?'high':'normal';

function opp({category,segment,title,evidence,counts,signal,action,tab,leadIds=[],propertyIds=[]}){
  const score=priorityScore(category,signal);
  return{category,dedupeKey:`${category}:${segment}`,title,evidence,counts,
    evidenceStrength:evidenceStrength(counts.sample??signal),
    priorityScore:score,priority:priorityLabel(score),
    recommendedAction:action,tab,leadIds,propertyIds,
    methodologyVersion:METHODOLOGY_VERSION};
}

export function detectMarketOpportunities({
  leads=[],properties=[],viewings=[],followUps=[],
  market,currency='EUR',
  range={start:null,end:Date.now()},
  previousRange=null,now=Date.now(),
}={}){
  const towns=TOWNS[market]||[];
  const period=leads.filter(l=>inRange(l.created_at,range));
  const available=properties.filter(isAvailable);
  const propById=new Map(properties.map(p=>[p.id,p]));
  const out=[];
  const missing={
    area:period.filter(l=>!normaliseTown(l.area,market)).length,
    intent:period.filter(l=>!intentOf(l)).length,
    budget:period.filter(l=>!(Number(l.budget)>0)).length,
    propertyType:period.filter(l=>!(l.property_id&&propById.get(l.property_id)?.property_type)).length,
  };

  // 1) Supply shortages — town x intent: zero-inventory demand, or demand
  //    significantly above limited inventory. Explicit area + intent only.
  for(const town of towns)for(const intent of ['rent','buy']){
    const demand=period.filter(l=>normaliseTown(l.area,market)===town&&intentOf(l)===intent);
    if(demand.length<THRESHOLDS.minDemand)continue;
    const inv=available.filter(p=>normaliseTown(p.area,market)===town&&(p.listing_type||'rent')===listingOf(intent));
    const zero=inv.length===0;
    const limited=!zero&&demand.length>=inv.length*THRESHOLDS.shortageRatio
      &&demand.length-inv.length>=THRESHOLDS.shortageGap;
    if(!zero&&!limited)continue;
    out.push(opp({category:'supply_shortage',segment:`${town}:${intent}`,
      title:`${intent==='rent'?'Rental':'Sales'} demand in ${town} ${zero?'with no available inventory':'far exceeds available inventory'}`,
      evidence:{explicit:`${demand.length} enquiries stated ${town} + ${intent==='rent'?'rental':'buying'} intent in period`,
        inferred:null,missing:`${missing.area} enquiries had no recognised area and are excluded`,
        detail:`${demand.length} enquiries vs ${inv.length} available ${listingOf(intent)} properties in ${town}`},
      counts:{demand:demand.length,available:inv.length,gap:demand.length-inv.length,sample:demand.length},
      signal:demand.length,tab:'properties',leadIds:demand.map(l=>l.id),propertyIds:inv.map(p=>p.id),
      action:`Source or publish ${town} ${listingOf(intent)} listings, then reply to the waiting enquiries.`}));
  }

  // 2) Budget gaps — intent x budget band with no / too little priced inventory.
  for(const intent of ['rent','buy']){
    const rows=period.filter(l=>intentOf(l)===intent&&Number(l.budget)>0&&(!l.currency||l.currency===currency));
    const priced=available.filter(p=>(p.listing_type||'rent')===listingOf(intent)&&amount(p)>0&&(!p.currency||p.currency===currency));
    for(const [lo,hi,label] of budgetBands(intent,currency)){
      const demand=rows.filter(l=>Number(l.budget)>=lo&&Number(l.budget)<hi);
      if(demand.length<THRESHOLDS.minDemand)continue;
      const inv=priced.filter(p=>amount(p)>=lo&&amount(p)<hi);
      const zero=inv.length===0;
      const limited=!zero&&demand.length>=inv.length*THRESHOLDS.shortageRatio
        &&demand.length-inv.length>=THRESHOLDS.shortageGap;
      if(!zero&&!limited)continue;
      out.push(opp({category:'budget_gap',segment:`${intent}:${label}`,
        title:`${intent==='rent'?'Rental':'Sales'} budget ${label} ${zero?'has no priced inventory':'has too little priced inventory'}`,
        evidence:{explicit:`${demand.length} enquiries recorded a ${intent==='rent'?'monthly rental':'purchase'} budget in ${label} (${currency})`,
          inferred:null,missing:`${period.filter(l=>intentOf(l)===intent&&!(Number(l.budget)>0)).length} ${intent} enquiries recorded no budget and are excluded`,
          detail:`${demand.length} enquiries vs ${inv.length} available priced ${listingOf(intent)} properties in ${label}`},
        counts:{demand:demand.length,available:inv.length,gap:demand.length-inv.length,sample:demand.length},
        signal:demand.length,tab:'properties',leadIds:demand.map(l=>l.id),propertyIds:inv.map(p=>p.id),
        action:`Check pricing or source ${listingOf(intent)} inventory in the ${label} band; do not promise stock that is not recorded.`}));
    }
  }

  // 3) Property type demand — INFERRED from linked property only (leads have
  //    no property_type column). Never presented as stated preference.
  const typeDemand={};
  for(const l of period){const ty=l.property_id?propById.get(l.property_id)?.property_type:null;
    if(ty)(typeDemand[ty]??=[]).push(l);}
  for(const [type,rows] of Object.entries(typeDemand)){
    if(rows.length<THRESHOLDS.minDemand)continue;
    const inv=available.filter(p=>p.property_type===type);
    if(!(inv.length===0||rows.length>=inv.length*THRESHOLDS.shortageRatio))continue;
    out.push(opp({category:'property_type_demand',segment:type,
      title:`Enquiries linked to ${type} properties exceed available ${type} inventory`,
      evidence:{explicit:null,
        inferred:`${rows.length} enquiries were linked to a ${type} property (inference from linked property, not a stated preference)`,
        missing:`${missing.propertyType} enquiries have no linked property type recorded`,
        detail:`${rows.length} linked enquiries vs ${inv.length} available ${type} properties`},
      counts:{demand:rows.length,available:inv.length,sample:rows.length},
      signal:rows.length,tab:'properties',leadIds:rows.map(l=>l.id),propertyIds:inv.map(p=>p.id),
      action:`Review ${type} inventory and confirm each customer's actual type preference before matching.`}));
  }

  // 4) Buyer / rental demand shift vs previous period (denominators >= 5).
  if(previousRange){
    const prev=leads.filter(l=>inRange(l.created_at,previousRange));
    for(const intent of ['rent','buy']){
      const cur=period.filter(l=>intentOf(l)===intent).length;
      const old=prev.filter(l=>intentOf(l)===intent).length;
      const curShare=share(cur,period.length),oldShare=share(old,prev.length);
      if(curShare===null||oldShare===null)continue;
      const shift=curShare-oldShare;
      if(Math.abs(shift)<THRESHOLDS.intentShiftPp)continue;
      out.push(opp({category:'buyer_rental_demand',segment:intent,
        title:`${intent==='rent'?'Rental':'Buyer'} share of enquiries ${shift>0?'rose':'fell'} ${Math.abs(shift)} points vs previous period`,
        evidence:{explicit:`${intent} enquiries ${old}/${prev.length} (${oldShare}%) previously, ${cur}/${period.length} (${curShare}%) in period`,
          inferred:null,missing:`${missing.intent} enquiries recorded no rent/buy intent`,
          detail:'Share shift only; not a market forecast'},
        counts:{current:cur,previous:old,currentShare:curShare,previousShare:oldShare,shiftPp:shift,sample:period.length},
        signal:Math.abs(shift)/2,tab:'leads',
        action:`Check ${listingOf(intent)} inventory and follow-up capacity against the recorded shift.`}));
    }
  }

  // 5) Inventory performance — aged available properties, zero linked interest.
  const linkedInPeriod=new Set(period.map(l=>l.property_id).filter(Boolean));
  const viewedInPeriod=new Set(viewings.filter(v=>inRange(v.created_at||v.time_utc,range)).map(v=>v.property_id).filter(Boolean));
  const stale=available.filter(p=>{
    const created=t(p.created_at);
    return created!==null&&now-created>=THRESHOLDS.staleInventoryDays*DAY
      &&!linkedInPeriod.has(p.id)&&!viewedInPeriod.has(p.id);});
  if(stale.length){
    out.push(opp({category:'inventory_performance',segment:'stale-available',
      title:`${stale.length} available ${stale.length===1?'property has':'properties have'} no recorded enquiries or viewings`,
      evidence:{explicit:`${stale.length} of ${available.length} available properties are ${THRESHOLDS.staleInventoryDays}+ days old with zero linked enquiries/viewings in period`,
        inferred:null,missing:'Interest outside ViewingDesk (walk-ins, unlogged calls) is not recorded and cannot be counted',
        detail:stale.map(p=>p.title||p.id).slice(0,5).join(', ')},
      counts:{stale:stale.length,available:available.length,sample:available.length},
      signal:stale.length,tab:'properties',propertyIds:stale.map(p=>p.id),
      action:'Check photos, price and description, then share each property enquiry link.'}));
  }

  // 6) Pipeline Opportunities — Recorded Budget at Risk (proxy only, NEVER
  //    revenue or forecast income). Rent monthly and buy total kept separate.
  const openFollowUpLeadIds=new Set(followUps
    .filter(f=>!f.completed_at&&f.status!=='completed').map(f=>f.lead_id));
  for(const intent of ['rent','buy']){
    const stalled=leads.filter(l=>{
      if(intentOf(l)!==intent||!['new','contacted'].includes(l.status))return false;
      if(!(Number(l.budget)>0)||(l.currency&&l.currency!==currency))return false;
      const created=t(l.created_at);
      const aged=created!==null&&now-created>=THRESHOLDS.stalledLeadHours*36e5;
      return aged&&!openFollowUpLeadIds.has(l.id);});
    if(!stalled.length)continue;
    const recordedBudget=stalled.reduce((s,l)=>s+Number(l.budget),0);
    out.push(opp({category:'pipeline_opportunities',segment:intent,
      title:`Recorded Budget at Risk: ${stalled.length} stalled ${intent==='rent'?'rental':'buyer'} ${stalled.length===1?'enquiry':'enquiries'} with no next action`,
      evidence:{explicit:`${stalled.length} open enquiries recorded budgets totalling ${currency} ${recordedBudget.toLocaleString('en-GB')}${intent==='rent'?' per month':''}; no open follow-up; oldest waiting ${THRESHOLDS.stalledLeadHours}+ hours`,
        inferred:null,missing:'Budgets are customer-stated figures, not agreed prices, commission or revenue',
        detail:'Recorded Budget at Risk is a pipeline proxy only — never actual or forecast revenue'},
      counts:{stalled:stalled.length,recordedBudget,currency,basis:intent==='rent'?'monthly':'total',sample:stalled.length},
      signal:stalled.length,tab:'leads',leadIds:stalled.map(l=>l.id),
      action:'Assign an owner and create a follow-up task for each stalled enquiry (human approval before any message).'}));
  }

  out.sort((a,b)=>b.priorityScore-a.priorityScore||a.dedupeKey.localeCompare(b.dedupeKey));
  return{market,currency,methodologyVersion:METHODOLOGY_VERSION,
    period:{start:range.start,end:range.end,enquiries:period.length},
    insufficient:period.length<THRESHOLDS.minDenominator,
    missing,opportunities:out,
    summary:Object.fromEntries(OPPORTUNITY_CATEGORIES.map(c=>[c,out.filter(o=>o.category===c).length]))};
}
