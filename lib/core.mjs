
export const AREAS={Lefke:350,Girne:550,Kyrenia:550,Famagusta:450,Nicosia:500,Iskele:500};
export function scoreLead(l,now=new Date()){
 // Transparent 100-point model: budget 35, move-in 25, viewing readiness 25, completeness 15.
 let score=0; const reasons=[];
 const rent=AREAS[l.area]??450;
 if(l.budget>=rent){score+=35;reasons.push('Budget fits typical area rent (+35)')}else if(l.budget>=rent*0.8){score+=22;reasons.push('Budget close to typical area rent (+22)')}else if(l.budget>0){score+=5;reasons.push('Budget below typical area rent (+5)')}else reasons.push('Budget missing (+0)');
 const days=l.moveIn||l.move_in?Math.ceil((new Date(l.moveIn||l.move_in)-now)/864e5):999;
 if(days<=14){score+=25;reasons.push('Move-in within 14 days (+25)')}else if(days<=45){score+=17;reasons.push('Move-in within 45 days (+17)')}else if(days<=90){score+=8;reasons.push('Move-in within 90 days (+8)')}else reasons.push('Move-in date far or missing (+0)');
 const ready=l.preferredViewingTime||l.preferred_viewing_time||l.viewingTime||l.viewing_time;
 if(ready){score+=25;reasons.push('Viewing time requested (+25)')}else if(l.propertyId||l.property_id){score+=12;reasons.push('Property selected, no viewing time yet (+12)')}else reasons.push('No viewing time requested (+0)');
 const fields=[l.name,l.phone,l.area,l.budget,l.moveIn||l.move_in,l.language].filter(Boolean).length;
 const completeness=Math.round(fields/6*15); score+=completeness; reasons.push(`Enquiry ${fields}/6 complete (+${completeness})`);
 score=Math.min(100,score);
 const priority=score>=80?'high':score>=50?'medium':'needs_information';
 return {score,reasons,priority,band:priority==='high'?'hot':priority==='medium'?'warm':'cold'};
}
export function validateEnquiry(b){
 const e={};
 if(!b.name||String(b.name).trim().length<2)e.name='Name required';
 if(!/^\+?[0-9 ()-]{7,20}$/.test(b.phone||''))e.phone='Valid WhatsApp number required';
 if(!b.area)e.area='Area required';
 const type=b.enquiryType||b.intent||'rent';
 if(!['rent','buy','general'].includes(type))e.enquiryType='Choose rent, buy or general';
 if(type!=='general'&&!(Number(b.budget)>0))e.budget=type==='buy'?'Purchase budget must be positive':'Monthly budget must be positive';
 if(!['en','tr','ru','el'].includes(b.language))e.language='Language must be en/tr/ru/el';
 if(b.consent!==true)e.consent='Consent required';
 if(b.website)e.spam='Spam detected'; // honeypot
 return e;
}
export function waLink(phone,msg){return `https://wa.me/${String(phone).replace(/[^0-9]/g,'')}?text=${encodeURIComponent(msg)}`}
export const TEMPLATES={
 en:l=>`Hi ${l.name}, thanks for your enquiry about ${l.area}. Your budget is €${l.budget}/month. Would you like to book a viewing?`,
 tr:l=>`Merhaba ${l.name}, ${l.area} için talebiniz için teşekkürler. Bütçeniz aylık €${l.budget}. Görüntüleme randevusu ister misiniz?`,
 ru:l=>`Здравствуйте, ${l.name}! Спасибо за запрос по району ${l.area}. Ваш бюджет — €${l.budget}/мес. Хотите записаться на просмотр?`,
 el:l=>`Γεια σας ${l.name}, ευχαριστούμε για το αίτημά σας για ${l.area}. Ο προϋπολογισμός σας είναι €${l.budget}/μήνα. Θέλετε να κλείσετε προβολή;`};
export function templateReply(l){return (TEMPLATES[l.language]||TEMPLATES.en)(l)}
export function hasDoubleBooking(existing,candidate){
 return existing.some(v=>v.status!=='cancelled'&&v.timeUtc===candidate.timeUtc&&(v.agentId===candidate.agentId||v.propertyId===candidate.propertyId));
}
const buckets=new Map();
export function rateLimit(key,limit=10,windowMs=60000,now=Date.now()){
 const arr=(buckets.get(key)||[]).filter(t=>now-t<windowMs); arr.push(now); buckets.set(key,arr);
 return arr.length<=limit;
}
export function cyprusTime(iso){return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Nicosia',dateStyle:'medium',timeStyle:'short'}).format(new Date(iso))}
