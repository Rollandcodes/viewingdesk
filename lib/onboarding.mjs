// Stage 3.5 onboarding: checklist/progress from actual persisted records only.
export const ONBOARDING_STEPS=['agency','profile','property','team','enquiry','done'];
export function onboardingChecklist({agency=null,data={},role=''}={}){
  const members=data.members||[],invites=data.agency_invitations||[],props=data.properties||[],leads=data.leads||[],viewings=data.viewings||[];
  const profileDone=!!(agency?.name&&agency?.market&&(agency.contact_email||agency.phone)&&agency.location);
  const steps=[
    {id:'profile',label:'Complete agency profile',done:profileDone,tab:'settings',hint:'Add contact details and office location in Settings.'},
    {id:'market',label:'Select operating market',done:['northern_cyprus','republic_of_cyprus'].includes(agency?.market),tab:'settings',hint:'Northern Cyprus and Republic of Cyprus are configured separately.'},
    {id:'property',label:'Add first property',done:props.length>0,tab:'properties',hint:'Add a real listing — no sample property is created for you.'},
    {id:'team',label:'Invite a team member',done:members.length>1||invites.some(i=>!i.accepted_at&&!i.revoked_at),tab:'team',hint:'Optional. Invitations are only delivered if an email provider is configured; otherwise copy the link.'},
    {id:'enquiry',label:'Configure enquiry link',done:!!agency?.slug,tab:'overview',hint:agency?.slug?`Your public form is /enquire/${agency.slug}`:'Your slug creates the public enquiry link.'},
    {id:'workflow',label:'Complete first enquiry workflow',done:leads.length>0&&viewings.length>0,tab:'leads',hint:'Receive or add a lead, then request a viewing.'},
  ];
  const done=steps.filter(s=>s.done).length;
  return {steps,done,total:steps.length,percent:Math.round(done/steps.length*100),complete:done===steps.length,role};
}
export function nextOnboardingStep(state={}){
  const step=ONBOARDING_STEPS.includes(state.step)?state.step:'agency';
  return step;
}
export function advanceOnboarding(state={},patch={}){
  const skipped=[...new Set([...(state.skipped||[]),...(patch.skipped||[])])];
  return {step:nextOnboardingStep(patch.step?patch:state),skipped,agencyId:patch.agencyId||state.agencyId||null,updatedAt:new Date().toISOString()};
}
export function validateFirstProperty(input={}){
  const errors={}; const title=String(input.title||'').trim(),area=String(input.area||'').trim();
  if(title.length<2)errors.title='Enter a property title.';
  if(!area)errors.area='Enter the area.';
  if(!['rent','sale'].includes(input.listing_type||'rent'))errors.listing_type='Choose rent or sale.';
  const amount=input.listing_type==='sale'?input.price:input.rent;
  if(amount!==''&&amount!=null&&(!(Number(amount)>=0)))errors.amount='Enter a valid amount.';
  for(const k of ['bedrooms','bathrooms']) if(input[k]!==''&&input[k]!=null&&(!Number.isInteger(Number(input[k]))||Number(input[k])<0||Number(input[k])>50))errors[k]='Enter a whole number.';
  return {ok:!Object.keys(errors).length,errors,value:{title,area,listing_type:input.listing_type||'rent',property_type:input.property_type||null,
    rent:input.listing_type==='sale'?null:(input.rent===''||input.rent==null?null:Number(input.rent)),
    price:input.listing_type==='sale'?(input.price===''||input.price==null?null:Number(input.price)):null,
    currency:input.currency||'EUR',bedrooms:input.bedrooms===''||input.bedrooms==null?null:Number(input.bedrooms),
    bathrooms:input.bathrooms===''||input.bathrooms==null?null:Number(input.bathrooms),
    description:String(input.description||'').trim()||null,status:input.status||'available',available:(input.status||'available')==='available'}};
}
