// Pure helpers for the Create agency flow (unit-tested, shared by onboarding UI).
export function slugifyAgency(value=''){
  return String(value).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48).replace(/-+$/,'');
}
export const MARKET_OPTIONS=[['northern_cyprus','Northern Cyprus'],['republic_of_cyprus','Republic of Cyprus']];
export function validateAgencyInput(name='',slugInput='',market=''){
  const cleanName=String(name).trim();
  if(cleanName.length<2) return {ok:false,error:'Enter your agency name (at least 2 characters).'};
  if(cleanName.length>80) return {ok:false,error:'Agency name is too long (80 characters maximum).'};
  const slug=slugifyAgency(slugInput||cleanName);
  if(slug.length<3) return {ok:false,error:'That name does not make a usable link. Add a public slug with letters or numbers, e.g. my-agency.'};
  if(market&&!MARKET_OPTIONS.some(([v])=>v===market)) return {ok:false,error:'Choose your market: Northern Cyprus or Republic of Cyprus.'};
  return market?{ok:true,name:cleanName,slug,market}:{ok:true,name:cleanName,slug};
}
export function friendlyAgencyError(error){
  const msg=String(error?.message||error||'');
  const code=String(error?.code||'');
  if(code==='23505'||/duplicate key|already exists|unique/i.test(msg))
    return 'That public slug is already taken. Change the slug below and try again.';
  if(/authentication required|jwt|not authenticated|sign in/i.test(msg))
    return 'Your session has expired. Sign in again, then create your agency.';
  if(/permission denied|row-level security|rls/i.test(msg))
    return 'Permission was denied by the database. Sign in again; if it repeats, tell NorthStay Studio support.';
  if(/failed to fetch|network/i.test(msg))
    return 'Network problem — check your connection and try again. Nothing was created.';
  return msg?`Could not create the agency: ${msg}`:'Could not create the agency. Please try again.';
}

export const SUPPORTED_LANGUAGES=[['en','English'],['tr','Türkçe'],['ru','Русский'],['el','Ελληνικά']];
export const CURRENCIES=['EUR','TRY','GBP','USD'];
export const TIMEZONES=['Asia/Famagusta','Asia/Nicosia'];
const clean=(v,max)=>String(v??'').trim().slice(0,max);
export function validateAgencySettings(input={}){
  const errors={};
  const name=clean(input.name,80);
  if(name.length<2) errors.name='Enter the agency name (at least 2 characters).';
  const market=input.market;
  if(!MARKET_OPTIONS.some(([v])=>v===market)) errors.market='Choose Northern Cyprus or Republic of Cyprus.';
  const contact_email=clean(input.contact_email,160);
  if(contact_email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact_email)) errors.contact_email='Enter a valid contact email.';
  const website=clean(input.website,300), logo_url=clean(input.logo_url,500);
  for(const [k,v] of [['website',website],['logo_url',logo_url]]){
    if(v){ try{ const u=new URL(v); if(!['http:','https:'].includes(u.protocol)) throw 0; }catch{ errors[k]='Enter a full https:// address.'; } }
  }
  const phone=clean(input.phone,40);
  if(phone&&!/^\+?[0-9\s()-]{7,25}$/.test(phone)) errors.phone='Enter a phone number with country code, e.g. +90… or +357…';
  const langs=[...new Set(Array.isArray(input.supported_languages)?input.supported_languages:[])].filter(l=>SUPPORTED_LANGUAGES.some(([v])=>v===l));
  if(!langs.length) errors.supported_languages='Choose at least one supported language.';
  const default_language=langs.includes(input.default_language)?input.default_language:langs[0];
  if(!CURRENCIES.includes(input.currency)) errors.currency='Choose a currency.';
  if(!TIMEZONES.includes(input.timezone)) errors.timezone='Choose a Cyprus timezone.';
  const description=clean(input.description,1000);
  const value={name,market,logo_url:logo_url||null,description:description||null,contact_email:contact_email||null,
    phone:phone||null,website:website||null,location:clean(input.location,160)||null,address:clean(input.address,300)||null,
    supported_languages:langs,default_language,currency:input.currency,timezone:input.timezone,
    operating_hours:{note:clean(input.operating_hours_note,160)}};
  return Object.keys(errors).length?{ok:false,errors,value}:{ok:true,errors:{},value};
}
export function agencySettingsFrom(agency={}){
  const langs=Array.isArray(agency.supported_languages)&&agency.supported_languages.length?agency.supported_languages:[agency.default_language||'en'];
  return {name:agency.name||'',market:agency.market||'',logo_url:agency.logo_url||'',description:agency.description||'',
    contact_email:agency.contact_email||'',phone:agency.phone||'',website:agency.website||'',location:agency.location||'',
    address:agency.address||'',supported_languages:langs,default_language:agency.default_language||langs[0]||'en',
    currency:agency.currency||'EUR',timezone:agency.timezone||'Asia/Nicosia',
    operating_hours_note:agency.operating_hours?.note||''};
}
