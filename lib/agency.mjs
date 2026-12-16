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
