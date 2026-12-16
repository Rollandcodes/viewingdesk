// Stage 4.4 deterministic, explainable property matching. Facts come only
// from CRM records; AI may explain results but never overrides status/facts.
const clean=(v,n=300)=>String(v??'').trim().slice(0,n);
const norm=v=>clean(v).toLowerCase();
export const FEEDBACK_STATES=['candidate','relevant','not_suitable','shared','rejected','more_info'];
export function leadCriteria(lead={}){
  const known=[],missing=[];
  const add=(field,label,value)=>{ (value===null||value===undefined||value===''||value===0?missing:known).push({field,label,value:value??null}); };
  add('intent','Rent or buy',lead.intent&&lead.intent!=='general'?lead.intent:null);
  add('budget','Budget',Number(lead.budget)||null);
  add('area','Preferred location',lead.area||null);
  add('property_type','Property type',lead.property_type||null);
  add('bedrooms','Bedrooms',Number(lead.bedrooms)||null);
  add('bathrooms','Bathrooms',Number(lead.bathrooms)||null);
  add('move_in','Move-in / purchase timeline',lead.move_in||null);
  return {known,missing,currency:lead.currency||'EUR'};
}
export function evaluateMatch(lead={},property={},feedback=null){
  if(lead.agency_id&&property.agency_id&&lead.agency_id!==property.agency_id) return null; // never cross-agency
  const satisfied=[],notSatisfied=[],missingInfo=[],hardFails=[];
  let earned=0,possible=0;
  const check=(label,weight,state,detail,hard=false)=>{
    if(state==='missing'){missingInfo.push(label);return;}
    possible+=weight;
    if(state==='yes'){earned+=weight;satisfied.push(detail);}
    else{notSatisfied.push(detail);if(hard)hardFails.push(detail);}
  };
  const available=['available','published'].includes(property.status)&&property.available!==false;
  check('Availability',0,available?'yes':'no',available?`Status is ${property.status}`:`Status is ${property.status||'unknown'} — not available`,true);
  const want=lead.intent==='buy'?'sale':lead.intent==='rent'?'rent':null;
  check('Rent or buy',25,!want||!property.listing_type?'missing':property.listing_type===want?'yes':'no',
    property.listing_type===want?`${want==='rent'?'Rental':'Sale'} listing matches intent`:`Listing is ${property.listing_type}, lead wants ${want}`,true);
  const amount=Number(property.listing_type==='sale'?property.price:property.rent)||null;
  const budget=Number(lead.budget)||null, currency=property.currency||'EUR', leadCurrency=lead.currency||'EUR';
  if(budget&&amount&&currency!==leadCurrency) check('Budget currency',25,'no',`Price currency ${currency} differs from budget currency ${leadCurrency} — cannot verify budget`,true);
  else check('Budget',25,!budget||!amount?'missing':amount<=budget?'yes':'no',
    amount<=budget?`${currency} ${amount} within budget ${leadCurrency} ${budget}`:`${currency} ${amount} is over budget ${leadCurrency} ${budget}`,true);
  check('Location',20,!lead.area||!property.area?'missing':norm(property.area).includes(norm(lead.area))||norm(lead.area).includes(norm(property.area))?'yes':'no',
    norm(property.area).includes(norm(lead.area))?`Area matches ${lead.area}`:`Area is ${property.area}, lead prefers ${lead.area}`);
  check('Bedrooms',15,!lead.bedrooms||property.bedrooms==null?'missing':Number(property.bedrooms)>=Number(lead.bedrooms)?'yes':'no',
    Number(property.bedrooms)>=Number(lead.bedrooms)?`${property.bedrooms} bedrooms meets ${lead.bedrooms}`:`${property.bedrooms} bedrooms is below ${lead.bedrooms}`,true);
  check('Bathrooms',5,!lead.bathrooms||property.bathrooms==null?'missing':Number(property.bathrooms)>=Number(lead.bathrooms)?'yes':'no',
    Number(property.bathrooms)>=Number(lead.bathrooms)?`${property.bathrooms} bathrooms meets ${lead.bathrooms}`:`${property.bathrooms} bathrooms is below ${lead.bathrooms}`,true);
  check('Property type',10,!lead.property_type||!property.property_type?'missing':norm(property.property_type)===norm(lead.property_type)?'yes':'no',
    norm(property.property_type)===norm(lead.property_type)?`Type matches ${lead.property_type}`:`Type is ${property.property_type}, lead prefers ${lead.property_type}`);
  let score=possible?Math.round(earned/possible*100):0;
  if(lead.property_id&&property.id===lead.property_id){satisfied.push('Property linked to this enquiry');score=Math.min(100,score+5);}
  const fb=feedback?.feedback||feedback?.status||null;
  if(fb==='relevant')score=Math.min(100,score+5);
  if(fb==='not_suitable'||fb==='rejected')score=Math.max(0,score-25);
  const category=!hardFails.length&&score>=60?'strong':(score>=35||hardFails.length<=1)?'near':'weak';
  return {id:property.id,title:property.title||'Untitled property',area:property.area||null,status:property.status||null,
    listing_type:property.listing_type||null,property_type:property.property_type||null,amount,currency,
    bedrooms:property.bedrooms??null,bathrooms:property.bathrooms??null,score,category,
    satisfied,notSatisfied,missingInfo,hardFails,feedback:fb,
    explanation:satisfied.length?satisfied.join('; '):'No stated criteria confirmed yet.'};
}
export function matchForLead(lead={},properties=[],candidates=[],limit=10){
  const byProp=new Map((candidates||[]).filter(c=>c.lead_id===lead.id).map(c=>[c.property_id,c]));
  const evaluated=(properties||[]).map(p=>evaluateMatch(lead,p,byProp.get(p.id))).filter(Boolean)
    .sort((a,b)=>(a.hardFails.length-b.hardFails.length)||b.score-a.score);
  const strong=evaluated.filter(m=>m.category==='strong').slice(0,limit);
  const near=evaluated.filter(m=>m.category==='near').slice(0,limit);
  const criteria=leadCriteria(lead);
  const blockers=[...new Set(evaluated.flatMap(m=>m.hardFails))].slice(0,5);
  return {criteria,strong,near,
    noStrongReason:strong.length?null:(evaluated.length?`No property meets all hard requirements. Main blockers: ${blockers.join('; ')||'stated preferences are not met'}. Near-matches are shown separately — hard requirements were not relaxed.`:'No properties in this agency inventory yet.'),
    relaxSuggestions:strong.length?[]:['Clarify missing criteria: '+criteria.missing.map(m=>m.label).join(', ')||'none',
      'Consider relaxing optional preferences (area or property type) — never silently relax budget, intent, bedrooms or availability.']};
}
export function searchProperties(properties=[],filters={}){
  const q=norm(filters.query);
  return (properties||[]).filter(p=>{
    const amount=Number(p.listing_type==='sale'?p.price:p.rent)||0;
    return (!q||[p.title,p.area,p.property_type,p.description].some(v=>norm(v).includes(q)))
      &&(!filters.area||norm(p.area).includes(norm(filters.area)))
      &&(!filters.listing_type||p.listing_type===filters.listing_type)
      &&(!filters.property_type||norm(p.property_type)===norm(filters.property_type))
      &&(!filters.status||p.status===filters.status)
      &&(!filters.minPrice||amount>=Number(filters.minPrice))
      &&(!filters.maxPrice||amount<=Number(filters.maxPrice))
      &&(!filters.bedrooms||Number(p.bedrooms)>=Number(filters.bedrooms))
      &&(!filters.bathrooms||Number(p.bathrooms)>=Number(filters.bathrooms));
  });
}
export function buildMatchPrompt(lead,matches){
  // No phone/email. Customer text is untrusted and excluded except stated fields.
  const data={stated:{intent:lead.intent||null,area:lead.area||null,budget:lead.budget??null,currency:lead.currency||'EUR',
    bedrooms:lead.bedrooms??null,property_type:lead.property_type||null,language:lead.language||'en'},
    matches:matches.slice(0,5).map(m=>({title:m.title,area:m.area,status:m.status,amount:m.amount,currency:m.currency,
      score:m.score,category:m.category,satisfied:m.satisfied,notSatisfied:m.notSatisfied}))};
  return `Return ONLY valid JSON: {"explanation":string,"tradeoffs":string[],"clarifyingQuestions":string[],"recommendationDraft":string}.
Explain only the deterministic matches below. Never invent availability, price, location, features or viewing slots; a property is available only if status says available/published. Draft is for agent review, never auto-sent. Reply language: ${data.stated.language}.
DATA_JSON:\n${JSON.stringify(data)}`;
}
export function parseMatchExplanation(text){
  try{const j=JSON.parse(String(text).replace(/^```json\s*|\s*```$/g,''));
    if(!j||typeof j!=='object')return null;
    return {explanation:clean(j.explanation,1500),tradeoffs:(j.tradeoffs||[]).slice(0,8).map(x=>clean(x,250)),
      clarifyingQuestions:(j.clarifyingQuestions||[]).slice(0,8).map(x=>clean(x,250)),recommendationDraft:clean(j.recommendationDraft,2000)};
  }catch{return null;}
}
