// Market Intelligence: pure, real agency records only, single operating market.
// No map, no sample data, no invented percentages (hidden below denominator 5).
export const TOWNS={
  northern_cyprus:['Lefke','Güzelyurt','Alsancak','Girne','Esentepe','İskele','Gazimağusa'],
  republic_of_cyprus:['Paphos','Limassol','Nicosia','Larnaca','Paralimni','Ayia Napa'],
};
const ALIASES={kyrenia:'Girne',famagusta:'Gazimağusa',magusa:'Gazimağusa',guzelyurt:'Güzelyurt',morphou:'Güzelyurt',iskele:'İskele',trikomo:'İskele',lefkosia:'Nicosia',lefkosha:'Nicosia',lemesos:'Limassol',larnaka:'Larnaca',pafos:'Paphos',ayianapa:'Ayia Napa','agia napa':'Ayia Napa'};
const norm=s=>String(s||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').trim();
export function normaliseTown(area,market){
  const towns=TOWNS[market]||[]; const a=norm(area); if(!a)return null;
  for(const town of towns) if(a===norm(town)||a.includes(norm(town))) return town;
  for(const [alias,town] of Object.entries(ALIASES)) if(towns.includes(town)&&(a===alias||a.includes(alias))) return town;
  return null;
}
export const share=(n,d)=>d>=5?Math.round(n/d*100):null;
const inRange=(v,r)=>{const n=Date.parse(v||'');return !Number.isNaN(n)&&(r.start===null||n>=r.start)&&n<=r.end;};
const ranked=rows=>rows.sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
export function budgetBands(intent,currency='EUR'){
  const c=currency==='EUR'?'€':currency+' ';
  return intent==='buy'
    ?[[0,100000,`<${c}100k`],[100000,200000,`${c}100–199k`],[200000,350000,`${c}200–349k`],[350000,500000,`${c}350–499k`],[500000,Infinity,`${c}500k+`]]
    :[[0,400,`<${c}400`],[400,700,`${c}400–699`],[700,1000,`${c}700–999`],[1000,1500,`${c}1,000–1,499`],[1500,Infinity,`${c}1,500+`]];
}
export function marketIntelligence({leads=[],properties=[],market,currency='EUR',range={start:null,end:Date.now()}}={}){
  const towns=TOWNS[market]||[];
  const period=leads.filter(l=>inRange(l.created_at,range));
  const total=period.length;
  const byTown=new Map(towns.map(t=>[t,0])); let unrecognised=0;
  for(const l of period){const t=normaliseTown(l.area,market); if(t)byTown.set(t,byTown.get(t)+1); else unrecognised++;}
  const townRows=ranked([...byTown].map(([label,count])=>({label,count,share:share(count,total)})));
  if(unrecognised)townRows.push({label:'Area not recognised / not recorded',count:unrecognised,share:share(unrecognised,total),unrecognised:true});
  const intentRows=[['rent','Rental'],['buy','Sales'],['general','General / not recorded']].map(([key,label])=>{
    const count=key==='general'?period.filter(l=>!['rent','buy'].includes(l.intent)).length:period.filter(l=>l.intent===key).length;
    return{key,label,count,share:share(count,total)};});
  const budget={};
  for(const intent of ['rent','buy']){
    const rows=period.filter(l=>l.intent===intent); const bands=budgetBands(intent,currency);
    const recorded=rows.filter(l=>Number(l.budget)>0&&(!l.currency||l.currency===currency));
    budget[intent]={total:rows.length,notRecorded:rows.length-recorded.length,
      bands:bands.map(([lo,hi,label])=>{const count=recorded.filter(l=>Number(l.budget)>=lo&&Number(l.budget)<hi).length;
        return{label,count,share:share(count,recorded.length)};})};
  }
  const propById=new Map(properties.map(p=>[p.id,p]));
  const typeCounts={}; let typeMissing=0;
  for(const l of period){const t=l.property_id?propById.get(l.property_id)?.property_type:null;
    if(t)typeCounts[t]=(typeCounts[t]||0)+1; else typeMissing++;}
  const typeRows=ranked(Object.entries(typeCounts).map(([label,count])=>({label,count,share:share(count,total)})));
  if(typeMissing)typeRows.push({label:'Type not recorded',count:typeMissing,share:share(typeMissing,total),unrecognised:true});
  const invCounts={};
  for(const p of properties)if(p.property_type)invCounts[p.property_type]=(invCounts[p.property_type]||0)+1;
  const inventoryTypes=ranked(Object.entries(invCounts).map(([label,count])=>({label,count})));
  const available=properties.filter(p=>p.available!==false&&['available','published'].includes(p.status||'available'));
  const paired=towns.map(town=>{const enquiries=byTown.get(town)||0;
    const inv=available.filter(p=>normaliseTown(p.area,market)===town).length;
    return{label:town,enquiries,available:inv,shortage:enquiries>0&&inv===0,
      lowStock:inv>0&&enquiries>inv*3};}).sort((a,b)=>b.enquiries-a.enquiries||b.available-a.available);
  const opportunities=[];
  for(const r of paired)if(r.shortage)opportunities.push({title:`Demand in ${r.label} with no available inventory`,
    evidence:`${r.enquiries} enquiries in period · 0 available properties in ${r.label}`,
    confidence:r.enquiries>=5?'High':'Medium',action:`Source or publish ${r.label} listings, then reply to waiting enquiries.`,tab:'properties',town:r.label});
  const top=townRows.find(r=>!r.unrecognised&&r.count>0);
  if(top){const unanswered=period.filter(l=>normaliseTown(l.area,market)===top.label&&l.status==='new').length;
    if(unanswered)opportunities.push({title:`Unanswered enquiries in ${top.label}`,
      evidence:`${unanswered} of ${top.count} ${top.label} enquiries still status “new”`,
      confidence:unanswered>=5?'High':'Medium',action:'Reply to the oldest new enquiries first.',tab:'leads',town:top.label});}
  const stale=available.filter(p=>!period.some(l=>l.property_id===p.id));
  if(available.length>=5&&stale.length)opportunities.push({title:'Available properties with no enquiries this period',
    evidence:`${stale.length} of ${available.length} available properties received no linked enquiry`,
    confidence:'Low',action:'Check photos, price and description, then share the enquiry link.',tab:'properties'});
  return{market,total,townRows,intentRows,budget,typeRows,inventoryTypes,paired,opportunities,
    insufficient:total<5};
}
export function sparkline(rows=[],range={start:null,end:Date.now()},buckets=12){
  if(range.start===null)return[];
  const span=Math.max(1,range.end-range.start); const out=Array(buckets).fill(0);
  for(const r of rows){const n=Date.parse(r.created_at||''); if(Number.isNaN(n)||n<range.start||n>range.end)continue;
    out[Math.min(buckets-1,Math.floor((n-range.start)/span*buckets))]++;}
  return out;
}
