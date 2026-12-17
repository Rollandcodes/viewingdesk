'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import './dashboard.css';
import {LayoutDashboard,Users,Building2,CalendarClock,MessageSquareText,UserCog,LineChart,Settings,BellRing,Menu,X,Bell,Inbox,CheckCheck,Archive,Sparkles} from 'lucide-react';
import {browserClient,supabaseConfigured} from '@/lib/supabase';
// @ts-ignore
import {publicEnquiryUrl,qrImageUrl} from '@/lib/enquiry.mjs';
// @ts-ignore pure JS shared with tests
import {dashboardStats,filterLeads,PHOTO_BUCKET,validatePhotoFile,photoPath,MARKETS,marketLabel,marketConfig,memberLabel,isFollowUpOpen,followUpState,cyprusLocalToUtc,defaultLocalTime,viewingNames} from '@/lib/domain.mjs';
// @ts-ignore
import {waLink,templateReply,cyprusTime} from '@/lib/core.mjs';
// @ts-ignore
import {validateAgencySettings,agencySettingsFrom,SUPPORTED_LANGUAGES,CURRENCIES,TIMEZONES} from '@/lib/agency.mjs';
// @ts-ignore
import {invitationState,canInviteRole,canManageMember,initials,memberStats,filterTeam} from '@/lib/team.mjs';
// @ts-ignore
import {onboardingChecklist} from '@/lib/onboarding.mjs';
// @ts-ignore
import {scopeData,dateRange,computeAnalytics,propertyPerformance,agentPerformance,actionCentre,activityTimeline,roleCards,DATE_PRESETS} from '@/lib/analytics.mjs';
// @ts-ignore
import {relativeTime,NOTIFICATION_CATEGORIES,activityFromEvents} from '@/lib/notifications.mjs';
// @ts-ignore
import {followUpBuckets,dashboardRecommendations,recommendedFollowUp,FOLLOWUP_DRAFT_KINDS} from '@/lib/smart-followups.mjs';
// @ts-ignore
import {matchForLead,searchProperties} from '@/lib/property-matching.mjs';
// @ts-ignore
import {buildTimeline,COMM_KINDS,COMM_TONES} from '@/lib/communication.mjs';
// @ts-ignore
import {marketIntelligence,sparkline} from '@/lib/market-intelligence.mjs';
// @ts-ignore
import {CATEGORY_LABELS,STATUS_LABELS,categoryLabel,statusLabel,filterOpportunities,briefingStats,allowedTransitions} from '@/lib/opportunity-ui.mjs';

export const SECTIONS:[string,string][]=[['overview','Overview'],['ai','AI'],['leads','Leads'],['properties','Properties'],['viewings','Viewings'],['inbox','Inbox'],['team','Team'],['analytics','Analytics'],['settings','Settings'],['follow-ups','Follow-ups'],['notifications','Notifications']];
const ICONS:Record<string,any>={overview:LayoutDashboard,ai:Sparkles,leads:Users,properties:Building2,viewings:CalendarClock,inbox:MessageSquareText,team:UserCog,analytics:LineChart,settings:Settings,'follow-ups':BellRing,notifications:Bell};
const RES=['leads','properties','property_images','viewings','follow_ups','conversations','messages','members','subscriptions','agency_invitations','lead_property_candidates'];
export default function Dashboard({initial='overview'}:{initial?:string}){
  const [tab,setTab]=useState(SECTIONS.some(s=>s[0]===initial)?initial:'overview');
  const [session,setSession]=useState<any>(null); const [me,setMe]=useState<any>(null);
  const [agencyId,setAgencyId]=useState(''); const [data,setData]=useState<any>({});
  const [loading,setLoading]=useState(true); const [msg,setMsg]=useState('');
  const [uploading,setUploading]=useState(''); const [aiUsage,setAiUsage]=useState<any>(null); const [settings,setSettings]=useState<any>(null); const [settingsErrors,setSettingsErrors]=useState<any>({}); const [savingSettings,setSavingSettings]=useState(false);
  const [preset,setPreset]=useState('30d'); const [miPreset,setMiPreset]=useState('30d'); const [budgetTab,setBudgetTab]=useState('rent'); const [briefingDone,setBriefingDone]=useState<string[]>([]); const [custom,setCustom]=useState<any>({}); const [status,setStatus]=useState(''); const [query,setQuery]=useState(''); const [teamQuery,setTeamQuery]=useState(''); const [teamRole,setTeamRole]=useState(''); const [selectedMember,setSelectedMember]=useState(''); const [inviteBusy,setInviteBusy]=useState(false); const [aiLead,setAiLead]=useState<any>(null); const [aiBusy,setAiBusy]=useState(''); const [aiKind,setAiKind]=useState('initial_ack'); const [aiDraft,setAiDraft]=useState(''); const [notifs,setNotifs]=useState<any>(null); const [notifOpen,setNotifOpen]=useState(false); const [notifCat,setNotifCat]=useState(''); const [matchLead,setMatchLead]=useState<any>(null); const [matchAi,setMatchAi]=useState<any>(null); const [propFilters,setPropFilters]=useState<any>({}); const [fuFilter,setFuFilter]=useState('all'); const [fuKind,setFuKind]=useState('initial_followup'); const [fuAi,setFuAi]=useState<any>(null); const [fuDraft,setFuDraft]=useState(''); const [navOpen,setNavOpen]=useState(false); const [widgetOpen,setWidgetOpen]=useState(false); const [widgetPrompt,setWidgetPrompt]=useState(''); const [widgetOut,setWidgetOut]=useState<any>(null); const [widgetBusy,setWidgetBusy]=useState(false); const [commLead,setCommLead]=useState(''); const [commKind,setCommKind]=useState('initial_response'); const [commTone,setCommTone]=useState('professional'); const [commLang,setCommLang]=useState(''); const [commText,setCommText]=useState(''); const [commAi,setCommAi]=useState<any>(null); const [commFilters,setCommFilters]=useState<any>({}); const [opps,setOpps]=useState<any>(null); const [oppError,setOppError]=useState(''); const [oppFilters,setOppFilters]=useState<any>({status:'open'}); const [oppBusy,setOppBusy]=useState(''); const [briefing,setBriefing]=useState<any>(null);
  const [insights,setInsights]=useState<any>(null); const [insightPeriod,setInsightPeriod]=useState('weekly'); const [insightKind,setInsightKind]=useState('weekly'); const [insightAi,setInsightAi]=useState<any>(null); const [form,setForm]=useState<any>(()=>({fdue:defaultLocalTime(new Date(),9),vtime:defaultLocalTime(new Date(),11)}));
  const memberships=me?.memberships||[];
  const agency=memberships.find((m:any)=>m.agency_id===agencyId)?.agencies||memberships[0]?.agencies;
  const role=memberships.find((m:any)=>m.agency_id===agencyId)?.role;
  const enquiryUrl=agency?.slug&&typeof window!=='undefined'?publicEnquiryUrl(window.location.origin,agency.slug):'';
  const load=useCallback(async(token:string,aid:string)=>{
    const out:any={};
    await Promise.all(RES.map(async r=>{
      const res=await fetch(`/api/crud/${r}?agencyId=${aid}`,{cache:'no-store',headers:{Authorization:`Bearer ${token}`}});
      const j=await res.json().catch(()=>({})); out[r]=res.ok?(j.data||[]):[];
      if(!res.ok&&r!=='lead_property_candidates') setMsg(j.error||`Could not load ${r}`);
    }));
    setData(out);
    const nr=await fetch(`/api/notifications?agencyId=${aid}`,{cache:'no-store',headers:{Authorization:`Bearer ${token}`}});
    if(nr.ok)setNotifs(await nr.json());
  },[]);
  useEffect(()=>{const db=browserClient(); if(!db){setLoading(false);return;}
    db.auth.getSession().then(async({data:{session:s}})=>{
      setSession(s);
      if(s){const r=await fetch('/api/me',{headers:{Authorization:`Bearer ${s.access_token}`}}); const j=await r.json(); setMe(j);
        const aid=j.memberships?.[0]?.agency_id; db.rpc('touch_member_activity').then(()=>{},()=>{}); if(aid){setAgencyId(aid); await load(s.access_token,aid);}}
      setLoading(false);
    });},[load]);
  const refresh=useCallback(async()=>{if(session&&agencyId) await load(session.access_token,agencyId);},[session,agencyId,load]);
  useEffect(()=>{refresh();},[tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{const onFocus=()=>refresh(); const onVis=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',onFocus); document.addEventListener('visibilitychange',onVis);
    const t=setInterval(()=>{if(document.visibilityState==='visible')refresh();},30000);
    return ()=>{window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVis);clearInterval(t);};},[refresh]);
  async function apiFull(method:string,resource:string,body?:any,id?:string){
    if(!session||!agencyId){setMsg('Sign in and create an agency first.');return null;}
    const url=`/api/crud/${resource}${id?`/${id}`:''}${method==='DELETE'?`?agencyId=${agencyId}`:''}`;
    const res=await fetch(url,{method,headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:body?JSON.stringify({agency_id:agencyId,...body}):undefined});
    const j=await res.json().catch(()=>({}));
    if(!res.ok){const errs=j.errors&&typeof j.errors==='object'?Object.entries(j.errors).map(([k,v])=>`${k.charAt(0).toUpperCase()+k.slice(1)}: ${String(v).toLowerCase()}`).join('. '):'';setMsg(j.error||errs||'Could not save. Please check the form and try again.');return null;}
    setMsg(j.note||'Saved to your agency workspace.'); await load(session.access_token,agencyId); return j;
  }
  async function api(method:string,resource:string,body?:any,id?:string){return !!(await apiFull(method,resource,body,id));}
  async function notifAction(action:string,id?:string,preferences?:any){
    if(!session||!agencyId)return;
    const res=await fetch('/api/notifications',{method:'PATCH',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agencyId,action,id,preferences})});
    const j=await res.json().catch(()=>({}));
    if(!res.ok){setMsg(j.error||'Could not update notifications.');return;}
    await refresh();
  }
  async function runLeadAssistant(lead:any){if(!session||!agencyId)return;setAiBusy(lead.id);setAiLead({leadId:lead.id});
    const res=await fetch('/api/ai/lead-assistant',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,leadId:lead.id,replyKind:aiKind,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({}));setAiBusy('');
    if(!res.ok){setMsg(j.error||'AI assistant unavailable.');setAiLead(null);return;}
    setAiLead({leadId:lead.id,...j});setAiDraft(j.assistant?.replyDraft||'');}
  async function runFollowUpDraft(lead:any){if(!session||!agencyId||!lead)return;setAiBusy('fu-'+lead.id);
    const res=await fetch('/api/ai/follow-up',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,leadId:lead.id,kind:fuKind,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({}));setAiBusy('');
    if(!res.ok){setMsg(j.error||'AI follow-up unavailable.');return;}
    setFuAi({leadId:lead.id,...j});setFuDraft(j.draft||'');}
  async function runMatchExplain(lead:any){if(!session||!agencyId)return;setAiBusy('match-'+lead.id);
    const res=await fetch('/api/ai/property-matching',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,leadId:lead.id,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({}));setAiBusy('');
    if(!res.ok){setMsg(j.error||'Matching unavailable.');return;} setMatchAi({leadId:lead.id,...j});}
  async function candidateAction(lead:any,m:any,feedback:string){
    const existing=(data.lead_property_candidates||[]).find((c:any)=>c.lead_id===lead.id&&c.property_id===m.id);
    const body={lead_id:lead.id,property_id:m.id,feedback,shared_at:feedback==='shared'?new Date().toISOString():existing?.shared_at||null};
    if(existing) await api('PATCH','lead_property_candidates',body,existing.id);
    else await api('POST','lead_property_candidates',body);}
  async function runCommunication(action:string){const lead=leadsAll.find((l:any)=>l.id===commLead)||leadsAll[0]; if(!session||!agencyId||!lead){setMsg('Choose a lead first.');return;} setAiBusy('comm-'+action);
    const res=await fetch('/api/ai/communication',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,leadId:lead.id,action,kind:commKind,tone:commTone,language:commLang||undefined,text:commText,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({})); setAiBusy('');
    if(!res.ok){setMsg(j.error||'Communication assistant unavailable.');return;}
    setCommAi({leadId:lead.id,...j});
    if(j.result?.draft)setCommText(j.result.draft); if(j.result?.translation)setCommText(j.result.translation);}
  async function logMessage(direction:string,delivery:string){const lead=leadsAll.find((l:any)=>l.id===commLead)||leadsAll[0];
    if(!lead||!commText.trim()){setMsg('Choose a lead and write a message first.');return;}
    let conv=(data.conversations||[]).find((c:any)=>c.lead_id===lead.id&&c.channel===(direction==='internal'?'internal':'whatsapp_manual'));
    if(!conv){const created=await apiFull('POST','conversations',{lead_id:lead.id,channel:direction==='internal'?'internal':'whatsapp_manual',status:'open'});
      conv=created?.data||created; if(!conv?.id){setMsg('Could not create conversation — internal notes need migration 014 in Supabase.');return;}}
    const ok=await api('POST','messages',{conversation_id:conv.id,direction,body:commText.trim(),delivery,
      language:commLang||lead.language||'en',sent_by:direction==='inbound'?null:session?.user?.id,
      property_id:lead.property_id||null,ai_generated:commAi?.source==='ai-generated'});
    if(ok)setMsg(direction==='internal'?'Internal note saved — not sent to the customer.':delivery==='recorded_sent'?'Recorded as sent by you — no provider delivery confirmation.':'Message logged.');}
  const unread=notifs?.unread||0;
  const memberOptions=(data.members||[]).filter((m:any)=>!m.status||m.status==='active');
  const assignSelect=(resource:string,row:any,field:string)=>(
    <select aria-label='Assign agent' value={row[field]||''} disabled={role==='agent'&&row[field]!==session?.user?.id}
      onChange={e=>api('PATCH',resource,{[field]:e.target.value||null},row.id)}>
      <option value=''>Unassigned</option>{memberOptions.map((m:any)=><option key={m.user_id} value={m.user_id}>{memberLabel(m,session?.user)}</option>)}
    </select>);
  async function addProperty(){
    const title=String(form.title||'').trim(), area=String(form.parea||'').trim();
    if(!title||!area){setMsg(`Please type ${!title&&!area?'a title and an area':!title?'a title':'an area'} for the property — the grey text is only an example.`);return;}
    if(await api('POST','properties',{title,area,rent:form.rent||null,bedrooms:form.bedrooms||1,listing_type:form.listing_type||'rent',price:form.price||null,status:'available',available:true}))
      setForm((f:any)=>({...f,title:'',parea:'',rent:'',bedrooms:''}));
  }
  const photoUrl=(path:string)=>browserClient()?.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl||'';
  async function uploadPhotos(property:any,files:FileList|null){
    const db=browserClient(); if(!db||!session||!agencyId||!files?.length) return;
    setUploading(property.id);
    let saved=0;
    for(const file of Array.from(files).slice(0,10)){
      const bad=validatePhotoFile(file);
      if(bad){setMsg(`${file.name}: ${bad}`); continue;}
      const path=photoPath(agencyId,property.id,file,`${Date.now()}-${Math.random().toString(36).slice(2,10)}`);
      const up=await db.storage.from(PHOTO_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
      if(up.error){setMsg(/bucket|not found/i.test(up.error.message)?'Photo storage is not set up yet — run migration 005 in Supabase, then try again.':`Upload failed: ${up.error.message}`); continue;}
      const ok=await api('POST','property_images',{property_id:property.id,storage_path:path,alt_text:property.title||file.name,sort_order:saved});
      if(ok) saved++; else await db.storage.from(PHOTO_BUCKET).remove([path]);
    }
    setUploading('');
    if(saved) setMsg(`${saved} photo${saved>1?'s':''} added to ${property.title}.`);
    if(session) await load(session.access_token,agencyId);
  }
  async function deletePhoto(img:any){
    const db=browserClient(); if(!db) return;
    if(await api('DELETE','property_images',undefined,img.id)){
      await db.storage.from(PHOTO_BUCKET).remove([img.storage_path]);
      setMsg('Photo removed.');
    }
  }
  const leadsAll=data.leads||[], properties=data.properties||[], viewings=data.viewings||[], followUps=data.follow_ups||[];
  const leads=useMemo(()=>filterLeads(leadsAll,{status,query}),[leadsAll,status,query]);
  const stats=dashboardStats({leads:leadsAll,viewings,followUps});
  const tz=agency?.timezone||marketConfig(agency?.market).timezone;
  const scoped=scopeData(role,session?.user?.id,data);
  const range=dateRange(preset,new Date(),custom);
  const an=computeAnalytics(scoped,range as any);
  const actions=actionCentre(scoped,new Date(),tz); const smartRecs=dashboardRecommendations(scoped,new Date()); const fuBuckets=followUpBuckets(followUps,new Date(),tz);
  const visibleIds=new Set([...leadsAll,...properties,...viewings,...followUps].map((r:any)=>r.id));
  const activity=[...(activityFromEvents as any)(notifs?.activity||[],data.members||[],role==='agent'?visibleIds:null),...activityTimeline(scoped,role)]
    .sort((a:any,b:any)=>String(b.at).localeCompare(String(a.at))).slice(0,30);
  const checklist=onboardingChecklist({agency,data,role});
  const cards=roleCards(role,session?.user?.id,scoped,new Date(),tz);
  const miRange=dateRange(miPreset==='12m'?'custom':miPreset,new Date(),miPreset==='12m'?{from:new Date(Date.now()-365*864e5).toISOString().slice(0,10)}:{});
  const mi:any=marketIntelligence({leads:(scoped as any).leads||[],properties:(scoped as any).properties||[],market:agency?.market,currency:agency?.currency||'EUR',range:miRange as any});
  const miTrend=computeAnalytics(scoped,miRange as any);
  const enquirySpark=sparkline((scoped as any).leads||[],miRange as any);
  const sparkSvg=(vals:number[])=>{const max=Math.max(1,...vals); const pts=vals.map((v:number,i:number)=>`${(i/(Math.max(1,vals.length-1)))*96+2},${30-(v/max)*26}`).join(' ');
    return <svg className='spark' viewBox='0 0 100 34' preserveAspectRatio='none' aria-hidden='true'><polyline points={pts} fill='none' stroke='#D6B45D' strokeWidth='2.5' strokeLinejoin='round'/></svg>;};
  const barRow=(label:string,count:number,shareVal:any,max:number,onClick?:()=>void)=>(
    <button type='button' key={label} className='mi-row' onClick={onClick} disabled={!onClick} aria-label={`${label}: ${count} enquiries${shareVal!==null&&shareVal!==undefined?`, ${shareVal}%`:''}`}>
      <span className='mi-label'>{label}</span>
      <span className='mi-track'><i style={{width:`${max?Math.max(3,count/max*100):0}%`}}/></span>
      <span className='mi-count'>{count}{shareVal!==null&&shareVal!==undefined?` · ${shareVal}%`:''}</span></button>);
  const statCards=[
    [stats.totalEnquiries,'Total enquiries','All leads captured',''],[stats.newEnquiries,'New','Waiting for first reply','pink'],
    [stats.qualified,'Qualified','Score 50 or above',''],[stats.highPriority,'High priority','Score 80+ — reply first','sun'],
    [stats.pendingFollowUps,'Pending follow-ups','Due or overdue','pink'],[stats.viewingRequests,'Viewing requests','Awaiting confirmation','navy'],
    [stats.confirmedViewings,'Confirmed viewings','Booked by the agency',''],[`${stats.viewingConversion}%`,'Viewing conversion','Enquiries to viewings','navy']];
  useEffect(()=>{ if((tab==='settings'||tab==='ai')&&agencyId&&session) fetch(`/api/ai/usage?agencyId=${agencyId}`,{headers:{Authorization:`Bearer ${session.access_token}`}}).then(r=>r.json()).then(setAiUsage).catch(()=>setAiUsage(null)); },[tab,agencyId,session]);
  useEffect(()=>{ if(tab==='ai'&&agencyId&&session) fetch(`/api/ai/insights?agencyId=${agencyId}&period=${insightPeriod}`,{headers:{Authorization:`Bearer ${session.access_token}`}}).then(r=>r.json()).then(j=>{if(!j.error)setInsights(j);}).catch(()=>setInsights(null)); },[tab,agencyId,session,insightPeriod]);
  async function runInsightsSummary(){if(!session||!agencyId)return;setAiBusy('insights');
    const res=await fetch('/api/ai/insights',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,kind:insightKind,period:insightPeriod,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({}));setAiBusy('');
    if(!res.ok){setMsg(j.error||'Insights summary unavailable.');return;} setInsightAi(j); if(j.insights)setInsights((p:any)=>({...p,insights:j.insights}));}
  const loadOpps=useCallback(async(refresh=false)=>{
    if(!session||!agencyId)return; setOppBusy(refresh?'refresh':'load');
    const res=await fetch(`/api/market-opportunities?agencyId=${agencyId}${refresh?'&refresh=1':''}`,{cache:'no-store',headers:{Authorization:`Bearer ${session.access_token}`}});
    const j=await res.json().catch(()=>({})); setOppBusy('');
    if(!res.ok){setOppError(j.migrationPending?'Market Opportunities storage is not ready yet (migration 016).':(j.error||'Could not load market opportunities.'));setOpps([]);return;}
    setOppError(''); setOpps(j.opportunities||[]);
    if(refresh)setMsg(`Detection refreshed — ${j.detected||0} opportunities re-checked. Human status and assignments were preserved.`);
  },[session,agencyId]);
  useEffect(()=>{ if(tab==='ai') loadOpps(true); },[tab,agencyId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function oppAction(opp:any,action:string,extra:any={}){
    if(!session||!agencyId)return; setOppBusy(opp.id+action);
    const res=await fetch('/api/market-opportunities',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},
      body:JSON.stringify({agencyId,id:opp.id,action,...extra})});
    const j=await res.json().catch(()=>({})); setOppBusy('');
    if(!res.ok){setMsg(j.error||'Could not update opportunity.');return;}
    if(j.opportunity)setOpps((prev:any)=>(prev||[]).map((o:any)=>o.id===j.opportunity.id?j.opportunity:o));
    setMsg(action==='create_task'?(j.existing?'Follow-up task already exists — no duplicate created.':'Follow-up task created and assigned. Nothing was sent to the customer.')
      :action==='assign'?'Opportunity assignment saved.':'Opportunity status updated.');
    if(action==='create_task') refresh();
  }
  async function runBriefing(){if(!session||!agencyId)return;setAiBusy('briefing');
    const res=await fetch('/api/ai/market-opportunities',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},
      body:JSON.stringify({agencyId,idempotencyKey:crypto.randomUUID()})});
    const j=await res.json().catch(()=>({}));setAiBusy('');
    if(!res.ok){setMsg(j.error||'AI briefing unavailable.');return;} setBriefing(j);}
  useEffect(()=>{ if(agency&&agencyId) setSettings((prev:any)=>prev&&prev._agencyId===agencyId?prev:{...agencySettingsFrom(agency),_agencyId:agencyId}); },[agencyId]); // eslint-disable-line react-hooks/exhaustive-deps
  const settingsDirty=!!(settings&&agency&&JSON.stringify({...settings,_agencyId:undefined})!==JSON.stringify(agencySettingsFrom(agency)));
  useEffect(()=>{ if(!settingsDirty) return; const h=(e:BeforeUnloadEvent)=>{e.preventDefault();}; window.addEventListener('beforeunload',h); return ()=>window.removeEventListener('beforeunload',h); },[settingsDirty]);
  const setSetting=(k:string,v:any)=>{setSettings((p:any)=>({...p,[k]:v})); setSettingsErrors((e:any)=>({...e,[k]:undefined}));};
  async function saveSettings(){
    const db=browserClient(); if(!db||!agencyId||!settings) return;
    if(!['owner','manager'].includes(role)){setMsg('Only the agency owner or a manager can change settings.');return;}
    const v=validateAgencySettings(settings);
    if(!v.ok){setSettingsErrors(v.errors); setMsg('Please fix the highlighted settings fields.'); return;}
    setSavingSettings(true);
    const {data,error}=await db.from('agencies').update({...v.value,updated_at:new Date().toISOString()}).eq('id',agencyId).select().single();
    setSavingSettings(false);
    if(error){setMsg(/logo_url|description|contact_email|website|supported_languages|column/i.test(error.message)?'Settings profile fields are not in the database yet — run migration 008 in Supabase, then save again.':`Could not save settings: ${error.message}`);return;}
    setMe((prev:any)=>({...prev,settingsMigrationPending:false,memberships:prev.memberships.map((x:any)=>x.agency_id===agencyId?{...x,agencies:{...x.agencies,...data}}:x)}));
    setSettings({...agencySettingsFrom(data),_agencyId:agencyId}); setSettingsErrors({});
    setMsg('Agency settings saved. Refresh the page — your values will still be here.');
    if(session)fetch('/api/notifications',{method:'PATCH',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agencyId,action:'settings_changed'})}).catch(()=>{});
  }
  async function uploadLogo(file:File|null){
    const db=browserClient(); if(!db||!agencyId||!file) return;
    const bad=validatePhotoFile(file); if(bad){setMsg(`Logo: ${bad}`);return;}
    const path=photoPath(agencyId,'logo',file,`${Date.now()}-${Math.random().toString(36).slice(2,10)}`);
    const up=await db.storage.from(PHOTO_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
    if(up.error){setMsg(`Logo upload failed: ${up.error.message}`);return;}
    setSetting('logo_url',db.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl);
    setMsg('Logo uploaded — press Save settings to keep it.');
  }
  const go=(id:string)=>{ if(settingsDirty&&id!==tab&&!confirm('You have unsaved settings changes. Leave without saving?')) return; setTab(id); setNavOpen(false); if(typeof window!=='undefined'&&window.innerWidth<=860) window.scrollTo({top:0}); history.replaceState(null,'',id==='overview'?'/dashboard':`/dashboard/${id}`);};
  async function signOut(){await browserClient()?.auth.signOut(); location.href='/login';}
  const empty=(t:string)=><div className='empty'>{t}</div>;
  return <div className='shell'>
    <aside className={`sidebar${navOpen?' nav-open':''}`}>
      <a className='brand' href='/' aria-label='ViewingDesk home'><svg width='30' height='30' viewBox='0 0 32 32' aria-hidden='true'><rect width='32' height='32' rx='9' fill='#0f1b2d'/><path d='M9 11.5 16 21l7-9.5' fill='none' stroke='#fff' strokeWidth='2.6' strokeLinecap='round' strokeLinejoin='round'/><circle cx='16' cy='21' r='2.4' fill='#f2b233'/></svg><span><b>ViewingDesk</b><small>by NorthStay Studio</small></span></a><button type='button' className='nav-toggle' aria-expanded={navOpen} aria-controls='dashboard-nav' aria-label={navOpen?'Close navigation menu':'Open navigation menu'} onClick={()=>setNavOpen(!navOpen)}>{navOpen?<X size={22} aria-hidden='true'/>:<Menu size={22} aria-hidden='true'/>}<span>{navOpen?'Close':'Menu'}</span></button>
      <nav id='dashboard-nav' className='side-nav' aria-label='Dashboard'>
        {SECTIONS.map(([id,label])=>{const Icon=ICONS[id]; return <button key={id} aria-pressed={tab===id} aria-current={tab===id?'page':undefined} onClick={()=>go(id)}>{Icon&&<Icon size={17} aria-hidden='true'/>}{label}</button>;})}
      </nav>
      <div className='side-foot'>
        {agency&&<div className='side-user'><b>{agency.name}</b>{role} · {agency.slug}<br/>{session?.user?.email}</div>}
        <a href='/onboarding'>Create agency</a><a href='/'>Back to site</a>
        {session?<button className='btn btn-ghost btn-sm' onClick={signOut}>Sign out</button>:<a className='btn btn-sm' href='/login'>Sign in</a>}
      </div>
    </aside>
    <main className='content'>
      <div className='topbar'><div><p className='eyebrow'>Agency dashboard</p><h1>{SECTIONS.find(s=>s[0]===tab)?.[1]}</h1></div>
      <div className='top-actions'><button className='btn btn-ghost btn-sm bell-btn' aria-label={`Notifications, ${unread} unread`} aria-expanded={notifOpen} onClick={()=>setNotifOpen(!notifOpen)}><Bell size={17} aria-hidden='true'/>{unread>0&&<span className='bell-count'>{unread>99?'99+':unread}</span>}</button><button className='btn btn-ghost btn-sm' onClick={refresh}>Refresh</button><button className='btn btn-ghost btn-sm' onClick={()=>go('leads')}>Add a lead</button><a className='btn btn-sm' href='/onboarding'>Create agency</a></div></div>
      {loading&&<p className='alert' role='status'>Loading your workspace…</p>}
      {!loading&&!supabaseConfigured&&<div className='banner'><div><b>Supabase is not configured</b><p>Set the public Supabase URL and publishable key to enable real agency data.</p></div></div>}
      {!loading&&supabaseConfigured&&!session&&<div className='banner'><div><b>Sign in to see your real leads</b><p>No sample data is shown. Your agency data is protected by row-level security.</p></div><a className='btn' href='/login'>Sign in</a></div>}
      {!loading&&session&&memberships.length===0&&<div className='banner'><div><b>One step left: create your agency</b><p>Signed in as {session.user.email}. Create an agency to get your enquiry link and real dashboard.</p></div><a className='btn' href='/onboarding'>Create agency</a></div>}
      {agency&&<div className='banner'><div><b>{agency.name} is connected</b><p>Role: {role} · Slug: {agency.slug} · Market: {marketLabel(agency.market)} · Metrics below come from your real Supabase records.</p></div><span className='pill pill-hot'>Live agency</span></div>}
      {memberships.length>1&&<label>Agency<select value={agencyId} onChange={async e=>{setAgencyId(e.target.value); if(session) await load(session.access_token,e.target.value);}}>{memberships.map((m:any)=><option key={m.agency_id} value={m.agency_id}>{m.agencies?.name||m.agency_id}</option>)}</select></label>}
      {msg&&<p className='alert' role='status'>{msg}</p>}
      {notifOpen&&<section className='panel notif-panel' aria-label='Notifications'><div className='panel-head'><h2>Notifications</h2><div className='actions'><button className='btn btn-ghost btn-sm' onClick={()=>notifAction('mark_all_read')}><CheckCheck size={15}/> Mark all read</button><button className='btn btn-ghost btn-sm' onClick={()=>{setNotifOpen(false);go('notifications');}}>Open centre</button></div></div>
      {notifs?.migrationPending&&<p className='alert' role='status'>Run migration 010 in Supabase to activate the notification centre.</p>}
      {(notifs?.data||[]).length===0?empty('No notifications yet. New enquiries, assignments, viewings and follow-ups will appear here.')
      :(notifs.data).slice(0,8).map((n:any)=><article className={`item notif${n.read_at?'':' unread'}`} key={n.id}><div className='who'><b>{n.title}</b> <span className='pill pill-grey'>{n.category||'enquiries'}</span><div className='meta'>{n.body} · {relativeTime(n.created_at)} · {new Date(n.created_at).toLocaleString('en-GB',{timeZone:tz})}</div></div>
      <div className='actions'><button className='btn btn-ghost btn-sm' onClick={async()=>{await notifAction('read',n.id);setNotifOpen(false);go(n.link_tab||'overview');}}>Open</button>{!n.read_at&&<button className='btn btn-ghost btn-sm' onClick={()=>notifAction('read',n.id)}>Mark read</button>}<button className='btn btn-ghost btn-sm' aria-label='Archive notification' onClick={()=>notifAction('archive',n.id)}><Archive size={15}/></button></div></article>)}
      <p className='meta-note'>{notifs?.delivery?.label||'In-app notifications only.'} Updates refresh automatically every 30 seconds.</p></section>}

      {tab==='overview'&&<div className='rentra-overview'>
        <p className='meta-note'>Welcome{agency?` to ${agency.name}`:''} · {new Date().toLocaleDateString('en-GB',{timeZone:tz,weekday:'long',day:'numeric',month:'long'})} · {marketLabel(agency?.market)} · signed in as {role||'member'} · real agency records only, no sample data.</p>
        <section className='kpi-grid' aria-label='Key numbers'>
          {cards.slice(0,5).map(([num,lbl,sub]:any,i:number)=><div key={lbl} className={`kpi${i===0?' kpi-hero':''}`}>
            <div className='lbl'>{lbl}</div><div className='num'>{num}</div><div className='sub'>{sub}</div>
            {i===0&&(enquirySpark.some((v:number)=>v>0)?<>{sparkSvg(enquirySpark)}<div className='sub'>Enquiry trend, selected period</div></>:<div className='sub'>Not enough history yet for a trend</div>)}
          </div>)}
        </section>
        <section className='panel ai-briefing' aria-label='AI briefing'><div className='panel-head'><h2>✨ AI briefing</h2><span className='pill pill-hot'>{actions.filter((a:any)=>!briefingDone.includes(a.kind+a.label)).length} to action</span></div>
          <p className='meta-note'>Rule-based counts from your real records — every item links to the record. AI drafts elsewhere need your approval and are never auto-sent.</p>
          {actions.length===0?empty('Nothing needs action right now. New enquiries, overdue follow-ups and viewing requests will appear here.')
          :actions.filter((a:any)=>!briefingDone.includes(a.kind+a.label)).slice(0,6).map((a:any,i:number)=><div className='item' key={i}><div className='who'><b>{a.kind}</b><div className='meta'>{a.label}</div></div>
            <div className='actions'><button className='btn btn-sm' onClick={()=>go(a.tab)}>Open</button>
            <button className='btn btn-ghost btn-sm' onClick={()=>setBriefingDone([...briefingDone,a.kind+a.label])}>Dismiss</button></div></div>)}
        </section>
        <section className='panel market-intel' aria-label='Market Intelligence'>
          <div className='panel-head'><div><h2>Market Intelligence</h2><p className='meta-note'>{marketLabel(agency?.market)} only — your agency operating market. Counts from real enquiries; percentages hide below 5 records.</p></div>
          <div className='mi-filters' role='group' aria-label='Market Intelligence period'>
            {[['7d','7 days'],['30d','30 days'],['90d','90 days'],['12m','12 months'],['all','All time']].map(([v,t])=><button key={v} type='button' aria-pressed={miPreset===v} className={miPreset===v?'active':''} onClick={()=>setMiPreset(v)}>{t}</button>)}
          </div></div>
          {mi.total===0?empty('No enquiries in this period yet. Share your enquiry link below and market intelligence will build from real records.')
          :<div className='mi-grid'>
            <div className='mi-card'><h3>Enquiries by town</h3>
              {mi.townRows.map((r:any)=>barRow(r.label,r.count,r.share,Math.max(1,...mi.townRows.map((x:any)=>x.count)),r.unrecognised?undefined:()=>{setQuery(r.label);go('leads');}))}
              <p className='meta-note'>Tap a town to see its enquiries in Leads.</p></div>
            <div className='mi-card'><h3>Rental vs sales demand</h3>
              <div className='split-bar' aria-hidden='true'>{mi.intentRows.map((r:any,i:number)=><i key={r.key} className={`split-${i}`} style={{flexGrow:Math.max(r.count,0.001)}}/>)}</div>
              {mi.intentRows.map((r:any)=>barRow(r.label,r.count,r.share,Math.max(1,...mi.intentRows.map((x:any)=>x.count))))}
              <p className='meta-note'>General / not recorded is shown, never allocated to rent or sales.</p></div>
            <div className='mi-card'><h3>Customer budget distribution</h3>
              <div className='mi-filters' role='group' aria-label='Budget type'>
                {[['rent','Rent / month'],['buy','Sales total']].map(([v,t])=><button key={v} type='button' aria-pressed={budgetTab===v} className={budgetTab===v?'active':''} onClick={()=>setBudgetTab(v)}>{t}</button>)}
              </div>
              {mi.budget[budgetTab].total===0?empty(`No ${budgetTab==='rent'?'rental':'sales'} enquiries in this period.`)
              :<>{mi.budget[budgetTab].bands.map((b:any)=>barRow(b.label,b.count,b.share,Math.max(1,...mi.budget[budgetTab].bands.map((x:any)=>x.count))))}
              <p className='meta-note'>{mi.budget[budgetTab].notRecorded} enquiries with budget not recorded · {agency?.currency||'EUR'}, no currency conversion invented.</p></>}
            </div>
            <div className='mi-card'><h3>Most requested property types</h3>
              {mi.typeRows.map((r:any)=>barRow(r.label,r.count,r.share,Math.max(1,...mi.typeRows.map((x:any)=>x.count))))}
              <p className='meta-note'>Derived from the linked property only — not stated preference until a lead property-type field exists. Inventory mix: {mi.inventoryTypes.map((r:any)=>`${r.label} ${r.count}`).join(' · ')||'no properties yet'}.</p></div>
            <div className='mi-card mi-wide'><h3>Enquiries vs available inventory</h3>
              {mi.paired.filter((r:any)=>r.enquiries||r.available).length===0?empty('Add properties to compare demand with inventory.')
              :mi.paired.filter((r:any)=>r.enquiries||r.available).map((r:any)=><div className='paired' key={r.label}>
                <span className='mi-label'>{r.label}{r.shortage&&<span className='pill pill-hot'> SHORTAGE</span>}{r.lowStock&&<span className='pill'> LOW STOCK</span>}</span>
                <span className='paired-bars'>
                  <span className='mi-track demand'><i style={{width:`${Math.max(3,r.enquiries/Math.max(1,...mi.paired.map((x:any)=>Math.max(x.enquiries,x.available)))*100)}%`}}/></span>
                  <span className='mi-track supply'><i style={{width:`${r.available?Math.max(3,r.available/Math.max(1,...mi.paired.map((x:any)=>Math.max(x.enquiries,x.available)))*100):0}%`}}/></span>
                </span><span className='mi-count'>{r.enquiries} enquiries · {r.available} available</span></div>)}
              <p className='meta-note'>Gold = enquiries in period · green = available now. Shortage only when enquiries &gt; 0 and available = 0.</p></div>
            <div className='mi-card mi-wide'><h3>AI market opportunities</h3>
              {mi.opportunities.length===0?empty(`Not enough data yet to recommend an opportunity (${mi.total} enquiries in period). No recommendation is invented.`)
              :mi.opportunities.map((o:any,i:number)=><article className='item' key={i}><div className='who'><b>{o.title}</b> <span className='pill'>{o.confidence} confidence</span>
                <div className='meta'>Evidence: {o.evidence}. Confidence is evidence strength, not a prediction. Recommended: {o.action}</div></div>
                <button className='btn btn-ghost btn-sm' onClick={()=>{if(o.town)setQuery(o.town);go(o.tab);}}>Open</button></article>)}
            </div>
          </div>}
        </section>
        <div className='grid-2'>
          <section className='panel'><div className='panel-head'><h2>Enquiry trend</h2><span className='pill'>{miTrend.leads} in period</span></div>
            {miTrend.enquiriesByDay.length===0?empty('No enquiries in this period yet.')
            :<div className='trend-bars'>{miTrend.enquiriesByDay.map(([d,n]:any)=><div className='trend-col' key={d} title={`${d}: ${n}`}><i style={{height:`${Math.max(8,n/Math.max(1,...miTrend.enquiriesByDay.map((x:any)=>x[1]))*100)}%`}}/><span>{String(d).slice(5)}</span><b>{n}</b></div>)}</div>}
          </section>
          <section className='panel'><div className='panel-head'><h2>Recent activity</h2></div>
            {activity.length===0?empty('No activity yet. Enquiries, viewings and follow-ups will appear here.')
            :activity.slice(0,10).map((e:any,i:number)=><div className='item' key={i}><div className='who'><b>{e.text}</b><div className='meta'>{new Date(e.at).toLocaleString('en-GB',{timeZone:tz})}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go(e.tab)}>Open</button></div>)}</section>
        </div>
        {agency&&!checklist.complete&&<details className='panel getting-started'><summary>Getting started · {checklist.done}/{checklist.total} done · {checklist.percent}%</summary>
        <p className='meta-note'>Progress reflects your actual saved records — no sample data. <a href='/onboarding'>Resume guided setup</a></p>
        <ul className='checklist'>{checklist.steps.map((s:any)=><li key={s.id} className={s.done?'done':''}><span className='mark' aria-hidden='true'>{s.done?'✓':'○'}</span><div className='who'><b>{s.label}</b><div className='meta'>{s.done?'Done':s.hint}</div></div>{!s.done&&<button className='btn btn-ghost btn-sm' onClick={()=>go(s.tab)}>Open</button>}</li>)}</ul></details>}
      </div>}

      {tab==='overview'&&<section className='panel' aria-label='Smart follow-up recommendations'><div className='panel-head'><h2>Smart follow-ups</h2><span className='pill pill-hot'>{smartRecs.length}</span></div>
        <p className='meta-note'>Rule-based recommendations from your real CRM records — works without AI credits. AI drafts are editable and never auto-sent.</p>
        {smartRecs.length===0?empty('No follow-up recommendations right now.'):smartRecs.slice(0,8).map((r:any)=><div className='item' key={r.leadId}><div className='who'><b>{r.leadName}</b> <span className={`pill ${r.priority==='urgent'?'pill-hot':r.priority==='high'?'':'pill-grey'}`}>{r.priority}</span><div className='meta'>{r.reason} · Next: {r.nextAction} · Suggested {new Date(r.recommendedAt).toLocaleString('en-GB',{timeZone:tz})}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go('follow-ups')}>Open follow-ups</button></div>)}
      </section>}
      {agency&&enquiryUrl&&<section className='panel'><div className='panel-head'><h2>Your public enquiry link</h2><span className='pill pill-hot'>Share this</span></div>
        <div style={{display:'flex',gap:18,flexWrap:'wrap',alignItems:'center'}}>
          <img src={qrImageUrl(enquiryUrl,180)} alt='QR code for your enquiry form' width={140} height={140}/>
          <div style={{flex:1,minWidth:240}}><p className='meta'>Tenants scan or tap, fill the form, and the lead lands in your Leads tab. No account needed for them.</p>
          <p style={{wordBreak:'break-all',fontWeight:700}}>{enquiryUrl}</p>
          <div className='actions'><button className='btn btn-teal btn-sm' onClick={()=>{navigator.clipboard?.writeText(enquiryUrl);setMsg('Enquiry link copied.');}}>Copy link</button>
          <a className='btn btn-ghost btn-sm' target='_blank' href={enquiryUrl}>Open form</a>
          <a className='btn btn-ghost btn-sm' href={qrImageUrl(enquiryUrl,600)} download='viewingdesk-qr.png' target='_blank'>Download QR</a></div></div>
        </div></section>}
      {tab==='ai'&&<><section className='panel'><div className='panel-head'><h2>AI hub</h2><span className='pill'>{aiUsage?(aiUsage.aiStatus||'').replaceAll('_',' '):'Checking provider…'}</span></div>
        <p className='lede'>All ViewingDesk AI tools in one place. AI drafts always need your approval — nothing is auto-sent.</p>
        {aiUsage?.aiStatus==='provider_key_missing'&&<p className='alert' role='status'>AI provider is not connected yet (provider key missing). Deterministic matching, rule-based follow-ups, history and manual drafting still work. No AI output is fabricated.</p>}
        <div className='item'><div className='who'><b>AI credits & status</b><div className='meta'>{aiUsage?(aiUsage.status==='migration_pending'?aiUsage.message:`${aiUsage.summary.remaining} credits remaining · ${aiUsage.summary.used} used · allowance ${aiUsage.summary.allowance} · est. cost $${aiUsage.summary.estimatedCostUsd} · provider ${aiUsage.provider}/${aiUsage.model} (${(aiUsage.aiStatus||'').replaceAll('_',' ')})`):'Loading AI usage…'}</div>
        {aiUsage?.summary&&<div className='meta'>By feature: {Object.entries(aiUsage.summary.byFeature).map(([k,v]:any)=>`${k} ${v}`).join(' · ')||'no AI usage yet'}{aiUsage.summary.remaining<=0?' · Credits exhausted — CRM still works, AI drafts pause.':''}</div>}</div>
        <span className='pill'>{aiUsage?.summary?`${aiUsage.summary.remaining} left`:'AI'}</span></div></section>
        <section className='panel'><div className='panel-head'><h2>AI tools</h2></div>
        {[['AI Lead Assistant','Lead summary, qualification missing-info and reply drafts — open a lead and tap “AI assistant”.','leads','Open Leads'],
          ['Smart Follow-ups','Rule-based priorities plus AI follow-up drafts — works without AI credits.','follow-ups','Open Follow-ups'],
          ['Property Matching','Strong/near matches with reasons, candidates and AI explanation — open a lead and tap “Property matches”.','leads','Open Leads'],
          ['Communication Assistant','Timeline, message drafts, conversation summaries and EN/TR/EL translation in the Inbox.','inbox','Open Inbox']].map(([t,d,target,label]:any)=>
          <article className='item' key={t}><div className='who'><b>{t}</b><div className='meta'>{d}</div></div><button className='btn btn-teal btn-sm' onClick={()=>go(target)}>{label}</button></article>)}
        <p className='meta-note'>WhatsApp is manual click-to-chat (wa.me) — you press send. Email delivery is not claimed unless a provider is configured and verified.</p></section>
                <section className='panel opp-rentra' aria-label='Market Opportunities'><div className='panel-head'><div><h2>Market Opportunities</h2><p className='meta-note'>Deterministic evidence from your real CRM records ({marketLabel(agency?.market)} only). AI explains verified evidence — it never invents metrics. Nothing is auto-sent.</p></div>
        <div className='actions'><button className='btn btn-ghost btn-sm' disabled={oppBusy==='refresh'||role==='agent'} title={role==='agent'?'Owner/manager refresh detection':''} onClick={()=>loadOpps(true)}>{oppBusy==='refresh'?'Refreshing…':'Refresh detection'}</button>
        <button className='btn btn-sm' disabled={aiBusy==='briefing'||!opps?.length} onClick={runBriefing}>{aiBusy==='briefing'?'Thinking…':'✨ AI Briefing'}</button></div></div>
        {oppError?<div className='empty' role='alert'>{oppError}</div>
        :opps===null?empty('Loading market opportunities…')
        :(()=>{const stats=briefingStats(opps); const shown=filterOpportunities(opps,oppFilters);
          const money=(n:number)=>`${stats.budget.currency||agency?.currency||'EUR'} ${n.toLocaleString('en-GB')}`;
          return <>
          <div className='kpi-grid opp-kpis'>
            <div className='kpi kpi-hero'><div className='lbl'>Open opportunities</div><div className='num'>{stats.open}</div><div className='sub'>{stats.urgent} urgent · {stats.high} high priority</div></div>
            <div className='kpi'><div className='lbl'>Unassigned</div><div className='num'>{stats.unassigned}</div><div className='sub'>Owner/manager assigns</div></div>
            <div className='kpi'><div className='lbl'>Recorded Budget at Risk</div><div className='num' style={{fontSize:20}}>{stats.budget.rentMonthly?`${money(stats.budget.rentMonthly)}/mo`:stats.budget.buyTotal?money(stats.budget.buyTotal):'—'}</div><div className='sub'>Pipeline proxy only — never revenue{stats.budget.rentMonthly&&stats.budget.buyTotal?` · plus ${money(stats.budget.buyTotal)} buyer budgets`:''}</div></div>
            <div className='kpi'><div className='lbl'>Limited Evidence</div><div className='num'>{stats.limitedEvidence}</div><div className='sub'>Small sample — treat with care</div></div>
          </div>
          {stats.top.length>0&&<div className='opp-briefing'><b>Today&apos;s briefing (deterministic)</b>
            {stats.top.map((o:any)=><p className='meta' key={o.id}>• <b>{o.title}</b> — {o.evidence_strength}, {o.priority} priority. {o.recommended_action}</p>)}</div>}
          {briefing&&<div className='ai-panel'><b>AI Briefing</b> <span className='pill pill-grey'>{briefing.source==='ai-generated'?'AI explanation of verified evidence':(briefing.aiStatus||'unavailable').replaceAll('_',' ')}</span>
            {briefing.message&&<p className='meta'>{briefing.message}</p>}
            {briefing.briefing&&<><p>{briefing.briefing.summary}</p>
            {(briefing.briefing.priorities||[]).map((a:string,i:number)=><p className='meta' key={i}>• {a}</p>)}
            {(briefing.briefing.caveats||[]).map((a:string,i:number)=><p className='meta' key={'c'+i}>Caveat: {a}</p>)}</>}
            {briefing.usage&&<p className='meta'>AI usage: {briefing.usage.credits} credit(s) · {briefing.provider}/{briefing.model}</p>}</div>}
          <div className='toolbar opp-filters'>
            <label>Category<select value={oppFilters.category||''} onChange={e=>setOppFilters((f:any)=>({...f,category:e.target.value}))}><option value=''>All categories</option>{Object.entries(CATEGORY_LABELS).map(([v,t]:any)=><option key={v} value={v}>{t} ({(stats.byCategory as any)[v]||0} open)</option>)}</select></label>
            <label>Status<select value={oppFilters.status||''} onChange={e=>setOppFilters((f:any)=>({...f,status:e.target.value}))}><option value='open'>Open</option><option value='closed'>Closed</option><option value=''>All statuses</option>{Object.entries(STATUS_LABELS).map(([v,t]:any)=><option key={v} value={v}>{t}</option>)}</select></label>
            <label>Evidence Strength<select value={oppFilters.evidence||''} onChange={e=>setOppFilters((f:any)=>({...f,evidence:e.target.value}))}><option value=''>All evidence</option>{['Strong Evidence','Moderate Evidence','Limited Evidence'].map(v=><option key={v} value={v}>{v}</option>)}</select></label>
            <label>Priority<select value={oppFilters.priority||''} onChange={e=>setOppFilters((f:any)=>({...f,priority:e.target.value}))}><option value=''>All priorities</option>{['urgent','high','normal'].map(v=><option key={v} value={v}>{v}</option>)}</select></label>
            <label>Search<input value={oppFilters.query||''} placeholder='Town, budget, type…' onChange={e=>setOppFilters((f:any)=>({...f,query:e.target.value}))}/></label>
          </div>
          <p className='meta-note'>{shown.length} shown · {role==='agent'?'Only opportunities assigned to you':'Agency-wide (owner/manager)'} · Evidence Strength = evidence quality, not probability.</p>
          {opps.length===0?empty('No market opportunities detected yet. As enquiries and inventory build up, supply shortages, budget gaps and stalled pipeline will appear here with evidence.')
          :shown.length===0?empty('No opportunities match these filters.')
          :shown.map((o:any)=>{const manager=['owner','manager'].includes(role);
            return <article className='item opp-card' key={o.id}><div className='who'>
            <b>{o.title}</b> <span className={`pill ${o.priority==='urgent'?'pill-hot':'pill-grey'}`}>{o.priority} · {o.priority_score}</span>
            <span className='pill'>{categoryLabel(o.category)}</span> <span className='pill pill-grey'>{o.evidence_strength}</span> <span className='pill pill-grey'>{statusLabel(o.status)}</span>
            {o.evidence?.explicit&&<div className='meta'><b>Explicit:</b> {o.evidence.explicit}</div>}
            {o.evidence?.inferred&&<div className='meta'><b>Inferred:</b> {o.evidence.inferred}</div>}
            {o.evidence?.detail&&<div className='meta'>{o.evidence.detail}</div>}
            {o.evidence?.missing&&<div className='meta'><b>Missing info:</b> {o.evidence.missing}</div>}
            <div className='meta'><b>Recommended:</b> {o.recommended_action}</div>
            <div className='meta'>Detected {o.detection_count||1}× · last {o.last_detected_at?new Date(o.last_detected_at).toLocaleDateString('en-GB'):'—'}{(o.lead_ids||[]).length?` · ${(o.lead_ids||[]).length} linked enquiries`:''}{(o.property_ids||[]).length?` · ${(o.property_ids||[]).length} linked properties`:''}{o.follow_up_id?' · follow-up task created':''}</div>
            <div className='actions opp-actions'>
              {allowedTransitions(role,session?.user?.id,o).map((to:string)=><button key={to} className='btn btn-ghost btn-sm' disabled={oppBusy===o.id+'transition'} onClick={()=>oppAction(o,'transition',{to})}>{to==='under_review'&&['resolved','dismissed'].includes(o.status)?'Reopen':statusLabel(to)}</button>)}
              {manager&&<label className='opp-assign'>Assign<select aria-label={`Assign ${o.title}`} value={o.assigned_to||''} onChange={e=>oppAction(o,'assign',{assignedTo:e.target.value||null})}>
                <option value=''>Unassigned</option>{memberOptions.map((m:any)=><option key={m.user_id} value={m.user_id}>{memberLabel(m,session?.user)}</option>)}</select></label>}
              {manager&&<button className='btn btn-sm' disabled={oppBusy===o.id+'create_task'} onClick={()=>oppAction(o,'create_task',{})}>{o.follow_up_id?'Task created ✓':'Create follow-up task'}</button>}
              <button className='btn btn-ghost btn-sm' onClick={()=>go(o.tab||'leads')}>Open records</button>
            </div></div></article>;})}
          </>;})()}
        </section>
        <section className='panel insights-rentra' aria-label='Agency insights'><div className='panel-head'><h2>Agency insights</h2><span className='pill'>Verified metrics · rule-based signals</span></div>
        <div className='toolbar'><label>Period<select value={insightPeriod} onChange={e=>setInsightPeriod(e.target.value)}>{[['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']].map(([v,t]:any)=><option key={v} value={v}>{t}</option>)}</select></label>
        <label>AI summary<select value={insightKind} onChange={e=>setInsightKind(e.target.value)}>{[['daily','Daily summary'],['weekly','Weekly performance'],['monthly','Monthly performance'],['operational','Operational issues'],['property','Property performance'],['team','Team activity']].map(([v,t]:any)=><option key={v} value={v}>{t}</option>)}</select></label>
        <button className='btn btn-sm' disabled={aiBusy==='insights'} onClick={runInsightsSummary}>{aiBusy==='insights'?'Thinking…':'Generate AI summary'}</button></div>
        {!insights?empty('Loading verified agency metrics…'):<>
        <p className='meta-note'>{insights.insights.rangeLabel} · {role==='agent'?'Your permitted records only':'Agency-wide (owner/manager)'} · percentages hide below 5 records.</p>
        <div className='kpi-grid'>{[[insights.insights.current.enquiries,'Enquiries',`Previous ${insights.insights.previous.enquiries} (${insights.insights.enquiryTrend>=0?'+':''}${insights.insights.enquiryTrend})`],[insights.insights.current.unanswered,'Unanswered','Still status “new”'],[insights.insights.current.firstResponse.label,'First response','Recorded outbound only'],[insights.insights.current.enquiryToViewing,'Enquiry → viewing','Distinct leads'],[insights.insights.current.viewingCompletion,'Viewing completion','Completed ÷ decided'],[insights.insights.current.viewingCancellation,'Viewing cancellation','Cancelled/no-show ÷ decided'],[insights.insights.overdueFollowUps,'Overdue follow-ups','Open and past due'],[insights.insights.awaitingConfirmation,'Awaiting confirmation','Viewing requests']].map(([n,l,sub]:any)=><div className='kpi' key={l}><div className='lbl'>{l}</div><div className='num' style={{fontSize:String(n).length>10?17:String(n).length>6?22:34}}>{n}</div><div className='sub'>{sub}</div></div>)}</div>
        <div className='mi-card'><h3>Lead status distribution</h3>{insights.insights.statusDistribution.length===0?empty('No leads in this period.'):insights.insights.statusDistribution.map(([k,v]:any)=>barRow(String(k),v,null,Math.max(1,...insights.insights.statusDistribution.map((x:any)=>x[1]))))}<p className='meta'>Leads without next action: {insights.insights.noNextAction}</p></div>
        <h3>Attention signals (rule-based)</h3>
        {insights.insights.signals.length===0?empty('No attention signals right now.'):insights.insights.signals.slice(0,10).map((x:any,i:number)=><article className='item' key={i}><div className='who'><b>{x.label}</b> <span className={`pill ${x.severity==='urgent'?'pill-hot':'pill-grey'}`}>{x.severity} · {x.source}</span><div className='meta'>{x.evidence}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go(x.tab)}>Open</button></article>)}
        <h3>Recommendations</h3>
        {insights.insights.recommendations.length===0?empty('No recommendations — nothing recorded needs attention.'):insights.insights.recommendations.map((x:any,i:number)=><article className='item' key={i}><div className='who'><b>{x.title}</b> <span className='pill pill-grey'>{x.source}</span><div className='meta'>Evidence: {x.evidence}. {x.reason} Action: {x.action}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go(x.tab)}>Open</button></article>)}
        <h3>Property performance</h3>
        {insights.insights.propertyPerformance.length===0?empty('No properties yet.'):insights.insights.propertyPerformance.slice(0,6).map((x:any)=><div className='item' key={x.id}><div className='who'><b>{x.title}</b><div className='meta'>Status {x.status} · {x.enquiries} enquiries · {x.viewings} viewings · conversion {x.conversion} · {x.photos} photos</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go('properties')}>Open</button></div>)}
        <h3>Team insights</h3>
        <p className='meta-note'>Contextual activity only — not a ranking of employee quality. Incomplete records can distort counts.</p>
        {insights.insights.team.map((m:any)=><div className='item' key={m.user_id}><div className='who'><b>{m.name}</b> <span className='pill pill-grey'>{m.role}</span><div className='meta'>{m.assignedInPeriod} assigned in period · first response {m.firstResponse.label} · follow-ups {m.followUpsCompleted} completed / {m.followUpsOverdue} overdue · viewings {m.viewingsArranged} arranged / {m.viewingsCompleted} completed</div></div></div>)}
        <h3>AI usage & cost</h3>
        <p className='meta'>{insights.usage.requests} completed requests · {insights.usage.failed} failed · {insights.usage.creditsUsed} credits used · {insights.usage.remaining} remaining · est. cost ${insights.usage.estimatedCostUsd}. {insights.usage.costNote}</p>
        <p className='meta'>By feature: {Object.entries(insights.usage.byFeature).map(([k,v]:any)=>`${k} ${v.credits} credits/${v.requests} req`).join(' · ')||'no AI usage yet'}</p>
        <p className='meta-note'>{insights.insights.definitions}</p></>}
        {insightAi&&<div className='ai-panel'><b>AI agency summary</b> <span className='pill pill-grey'>{insightAi.source==='ai-generated'?'AI-generated interpretation — metrics above are verified':(insightAi.aiStatus||'unavailable').replaceAll('_',' ')}</span>
          {insightAi.message&&<p className='meta'>{insightAi.message}</p>}
          {insightAi.summary&&<><p>{insightAi.summary.summary}</p>{insightAi.summary.interpretation&&<p className='meta'>{insightAi.summary.interpretation}</p>}
          {(insightAi.summary.actions||[]).map((a:string,i:number)=><p className='meta' key={i}>• {a}</p>)}
          {(insightAi.summary.caveats||[]).map((a:string,i:number)=><p className='meta' key={'c'+i}>Caveat: {a}</p>)}</>}
          {insightAi.usage&&<p className='meta'>AI usage: {insightAi.usage.credits} credit(s) · {insightAi.provider}/{insightAi.model}</p>}</div>}
        </section></>}

      {tab==='leads'&&<section className='panel'><div className='panel-head'><h2>Leads</h2><span className='pill'>{leads.length} shown</span></div>
        <div className='toolbar'><label>Search<input placeholder='Name, area…' value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <label>Status filter<select value={status} onChange={e=>setStatus(e.target.value)}><option value=''>All statuses</option>{['new','contacted','viewing_booked','closed'].map(s=><option key={s}>{s}</option>)}</select></label></div>
        {leads.length===0?empty('No leads yet. Add one below or share your enquiry link.')
        :leads.map((l:any)=><article className='item' key={l.id}><div className='who'><b>{l.name}</b> <span className={`pill ${(l.score??0)>=80?'pill-hot':(l.score??0)>=50?'':'pill-grey'}`}>Score {l.score??'—'} · {l.priority||''}</span>
          <div className='meta'>{l.area} · €{l.budget}/month · {l.phone} · {(l.score_reasons||[]).join(' · ')}</div></div>
          <div className='actions'><select aria-label='Lead status' value={l.status} onChange={e=>api('PATCH','leads',{status:e.target.value},l.id)}>{['new','contacted','viewing_booked','closed'].map(s=><option key={s}>{s}</option>)}</select>
          <select aria-label='Assign agent' value={l.assigned_agent_id||''} onChange={e=>api('PATCH','leads',{assigned_agent_id:e.target.value||null},l.id)}><option value=''>Unassigned</option>{(data.members||[]).map((m:any)=><option key={m.user_id} value={m.user_id}>{memberLabel(m,session?.user)}</option>)}</select>
          <a className='btn btn-teal btn-sm' target='_blank' href={waLink(l.phone,templateReply(l))}>WhatsApp (you press send)</a>
          {role!=='agent'&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm('Delete this lead?')&&api('DELETE','leads',undefined,l.id)}>Delete</button>}
          <button className='btn btn-ghost btn-sm' disabled={aiBusy===l.id} onClick={()=>aiLead?.leadId===l.id?setAiLead(null):runLeadAssistant(l)}>{aiBusy===l.id?'Thinking…':'AI assistant'}</button><button className='btn btn-ghost btn-sm' onClick={()=>setMatchLead(matchLead===l.id?null:l.id)}>Property matches</button></div>
          {aiLead?.leadId===l.id&&<div className='ai-panel'><b>AI Lead Assistant</b> <span className='pill pill-grey'>{aiLead.source==='ai-generated'?'AI-generated — review before use':(aiLead.aiStatus||'unavailable').replaceAll('_',' ')}</span>
            {aiLead.message&&<p className='meta'>{aiLead.message}</p>}
            {aiLead.assistant&&<><h4>Lead summary</h4><p>{aiLead.assistant.summary}</p>
            <h4>Stated requirements</h4><p className='meta'>{(aiLead.assistant.requirements||[]).join(' · ')||'None stated yet'}</p>
            <h4>Suggested next action</h4><p>{aiLead.assistant.nextAction}</p></>}
            <h4>Qualification — missing information</h4><p className='meta'>{(aiLead.missing||[]).map((m:any)=>m.label).join(' · ')||'Nothing obvious missing'} (deterministic check, not a customer score)</p>
            <h4>Property suggestions (your agency only)</h4>{(aiLead.matches||[]).length?(aiLead.matches||[]).map((m:any)=><p className='meta' key={m.id}><b>{m.title}</b> — {m.area||''} · status {m.status} · {(m.reasons||[]).join('; ')}</p>):<p className='meta'>No matching available properties in your agency yet.</p>}
            <label>Reply draft type<select value={aiKind} onChange={e=>setAiKind(e.target.value)}>{[['initial_ack','Initial acknowledgement'],['availability','Availability enquiry'],['missing_details','Request missing details'],['viewing_invitation','Viewing invitation'],['viewing_confirmation_followup','Viewing confirmation follow-up'],['post_viewing_followup','Post-viewing follow-up']].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
            <button className='btn btn-ghost btn-sm' disabled={aiBusy===l.id} onClick={()=>runLeadAssistant(l)}>Regenerate</button>
            {aiLead.assistant&&<><label>Suggested reply — editable, never auto-sent<textarea rows={5} value={aiDraft} onChange={e=>setAiDraft(e.target.value)}/></label>
            <div className='actions'><button className='btn btn-teal btn-sm' onClick={()=>{navigator.clipboard?.writeText(aiDraft);setMsg('Draft copied. Review it before sending.');}}>Copy approved draft</button>
            <a className='btn btn-ghost btn-sm' target='_blank' href={waLink(l.phone,aiDraft)}>Open WhatsApp with draft (you press send)</a></div></>}
            {aiLead.usage&&<p className='meta'>AI usage: {aiLead.usage.credits} credit(s) · {aiLead.provider}/{aiLead.model}</p>}
          </div>}
{matchLead===l.id&&(()=>{const matching=matchForLead(l,data.properties||[],data.lead_property_candidates||[]);
            const card=(m:any)=><article className='item' key={m.id}><div className='who'><b>{m.title}</b> <span className='pill'>{m.category} match · {m.score}%</span>
              <div className='meta'>{m.area||''} · {m.currency} {m.amount??'—'} · status {m.status} · {m.bedrooms??'—'} bed / {m.bathrooms??'—'} bath{m.feedback?` · feedback: ${m.feedback}`:''}</div>
              <div className='meta'>✓ {(m.satisfied||[]).join('; ')||'No criteria confirmed'}{(m.notSatisfied||[]).length?` · ✗ ${m.notSatisfied.join('; ')}`:''}{(m.missingInfo||[]).length?` · Missing: ${m.missingInfo.join(', ')}`:''}</div></div>
              <div className='actions'><button className='btn btn-ghost btn-sm' onClick={()=>go('properties')}>Open property</button>
              <select aria-label='Match feedback' value={m.feedback||'candidate'} onChange={e=>candidateAction(l,m,e.target.value)}>{[['candidate','Save candidate'],['relevant','Relevant'],['not_suitable','Not suitable'],['shared','Shared with lead'],['rejected','Lead rejected'],['more_info','Lead wants more info']].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
              <button className='btn btn-ghost btn-sm' onClick={()=>api('POST','follow_ups',{lead_id:l.id,property_id:m.id,message:`Follow up on ${m.title}`,due_utc:cyprusLocalToUtc(defaultLocalTime(new Date(),9))})}>Create follow-up</button>
              <button className='btn btn-ghost btn-sm' onClick={()=>{setForm((f:any)=>({...f,vlead:l.id,vprop:m.id}));go('viewings');}}>Request viewing</button></div></article>;
            return <div className='ai-panel'><b>Property matching</b> <span className='pill pill-grey'>Deterministic · your agency only</span>
              <p className='meta'>Known: {matching.criteria.known.map((c:any)=>c.label).join(', ')||'none'} · Missing: {matching.criteria.missing.map((c:any)=>c.label).join(', ')||'none'}</p>
              <h4>Strong matches</h4>{matching.strong.length?matching.strong.map(card):<p className='meta'>{matching.noStrongReason} {matching.relaxSuggestions.join(' ')}</p>}
              <h4>Near matches</h4>{matching.near.length?matching.near.map(card):<p className='meta'>No near matches.</p>}
              <button className='btn btn-ghost btn-sm' disabled={aiBusy==='match-'+l.id} onClick={()=>runMatchExplain(l)}>{aiBusy==='match-'+l.id?'Thinking…':'AI explanation + draft'}</button>
              {matchAi?.leadId===l.id&&<>{matchAi.message&&<p className='meta'>{matchAi.message}</p>}
              {matchAi.explanation&&<><p>{matchAi.explanation.explanation}</p><p className='meta'>Trade-offs: {(matchAi.explanation.tradeoffs||[]).join(' · ')}</p>
              <p className='meta'>Ask: {(matchAi.explanation.clarifyingQuestions||[]).join(' · ')}</p>
              <label>Recommendation draft — editable, never auto-sent<textarea rows={4} defaultValue={matchAi.explanation.recommendationDraft}/></label></>}</>}
            </div>;})()}
                    </article>)}
        <h3 style={{marginTop:26}}>Add lead</h3><div className='form-grid'>
          <label>Name<input placeholder='Tenant name' onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <label>WhatsApp<input placeholder='+357… or +90…' onChange={e=>setForm({...form,phone:e.target.value})}/></label>
          <label>Area<input placeholder='Limassol, Lefke, Girne…' onChange={e=>setForm({...form,area:e.target.value})}/></label>
          <label>Budget €/month<input placeholder='650' type='number' onChange={e=>setForm({...form,budget:Number(e.target.value)})}/></label>
          <label>Language<select onChange={e=>setForm({...form,language:e.target.value})}><option value='en'>English</option><option value='tr'>Türkçe</option><option value='ru'>Русский</option><option value='el'>Ελληνικά</option></select></label>
        </div><button className='btn' onClick={()=>api('POST','leads',{name:form.name,phone:form.phone,area:form.area,budget:form.budget,language:form.language||'en',status:'new',source:'manual'})}>Add lead</button></section>}

      {tab==='properties'&&<section className='panel'><div className='panel-head'><h2>Properties</h2><span className='pill'>{searchProperties(properties,propFilters).length} shown</span></div>
        <div className='toolbar'><label>Search<input placeholder='Title, area, type…' value={propFilters.query||''} onChange={e=>setPropFilters({...propFilters,query:e.target.value})}/></label>
        <label>Rent/sale<select value={propFilters.listing_type||''} onChange={e=>setPropFilters({...propFilters,listing_type:e.target.value})}><option value=''>All</option><option value='rent'>Rent</option><option value='sale'>Sale</option></select></label>
        <label>Status<select value={propFilters.status||''} onChange={e=>setPropFilters({...propFilters,status:e.target.value})}><option value=''>All statuses</option>{['draft','published','available','reserved','rented','sold','unavailable','archived'].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Max price<input type='number' min='0' value={propFilters.maxPrice||''} onChange={e=>setPropFilters({...propFilters,maxPrice:e.target.value})}/></label>
        <label>Min bedrooms<input type='number' min='0' value={propFilters.bedrooms||''} onChange={e=>setPropFilters({...propFilters,bedrooms:e.target.value})}/></label></div>
        {properties.length===0?empty('No properties yet. Add your first listing below.')
        :searchProperties(properties,propFilters).map((p:any)=>{const photos=(data.property_images||[]).filter((i:any)=>i.property_id===p.id); return <article className='item' key={p.id}><div className='who'><b>{p.title}</b> <span className={`pill ${p.status==='published'?'':'pill-grey'}`}>{p.status}</span>
          <div className='meta'>{p.area} · €{p.rent}/month · {p.bedrooms} bed · {p.listing_type} · {photos.length} photo{photos.length===1?'':'s'}</div>
          {photos.length>0&&<div className='photo-row'>{photos.map((img:any)=><figure key={img.id} className='photo-thumb'><img src={photoUrl(img.storage_path)} alt={img.alt_text||p.title} loading='lazy'/><button type='button' aria-label='Remove photo' onClick={()=>deletePhoto(img)}>×</button></figure>)}</div>}
          </div>
          <div className='actions'><label className='btn btn-ghost btn-sm photo-add'>{uploading===p.id?'Uploading…':'Add photos'}<input type='file' accept='image/jpeg,image/png,image/webp,image/avif' multiple hidden disabled={uploading===p.id} onChange={e=>{uploadPhotos(p,e.target.files); e.target.value='';}}/></label>
          <select aria-label='Property status' value={p.status} onChange={e=>api('PATCH','properties',{status:e.target.value,available:e.target.value==='available'},p.id)}>{['draft','published','available','reserved','rented','sold','unavailable','archived'].map(x=><option key={x}>{x}</option>)}</select>
          {agency?.slug&&<button className='btn btn-ghost btn-sm' onClick={()=>{navigator.clipboard?.writeText(`${location.origin}/enquire/${agency.slug}?property=${p.id}`);setMsg('Property enquiry link copied.');}}>Copy enquiry link</button>}
          {assignSelect('properties',p,'assigned_agent_id')}{role!=='agent'&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm('Delete this property?')&&api('DELETE','properties',undefined,p.id)}>Delete</button>}</div></article>;})}
        <h3 style={{marginTop:26}}>Add property</h3><p className='meta-note'>Title and area are required. Grey text is an example — type your own details. After adding a property, use “Add photos” on it (JPG/PNG/WebP/AVIF, max 5 MB each, up to 10 at a time).</p><div className='form-grid'>
          <label>Title *<input required placeholder='e.g. 2-bed near the marina' value={form.title||''} onChange={e=>setForm({...form,title:e.target.value})}/></label>
          <label>Area *<input required placeholder='e.g. Limassol / Lefke' value={form.parea||''} onChange={e=>setForm({...form,parea:e.target.value})}/></label>
          <label>Rent €/month<input placeholder='e.g. 650' type='number' min='0' value={form.rent??''} onChange={e=>setForm({...form,rent:e.target.value===''?undefined:Number(e.target.value)})}/></label>
          <label>Type<select value={form.listing_type||'rent'} onChange={e=>setForm({...form,listing_type:e.target.value})}><option value='rent'>For rent</option><option value='sale'>For sale</option></select></label><label>Price € (sale)<input type='number' min='0' onChange={e=>setForm({...form,price:e.target.value===''?undefined:Number(e.target.value)})}/></label><label>Bedrooms<input placeholder='e.g. 2' type='number' min='0' value={form.bedrooms??''} onChange={e=>setForm({...form,bedrooms:e.target.value===''?undefined:Number(e.target.value)})}/></label>
        </div><button className='btn' onClick={addProperty}>Add property</button></section>}

      {tab==='viewings'&&<section className='panel'><div className='panel-head'><h2>Viewings</h2><span className='pill pill-pink'>Agency confirms</span></div>
        <p className='lede'>A viewing counts as booked only after the agency confirms it. Times shown in Cyprus time; stored in UTC.</p>
        {viewings.length===0?empty('No viewings yet. Request one for a lead.')
        :viewings.map((v:any)=>{const n=viewingNames(v,leadsAll,properties); return <article className='item' key={v.id}><div className='who'><b>{n.lead} — {n.property}</b><div className='meta'>{cyprusTime(v.time_utc)} · Status: {v.status}</div></div>
          <div className='actions'><select aria-label='Viewing status' value={v.status} onChange={e=>api('PATCH','viewings',{status:e.target.value},v.id)}>{['requested','proposed','pending_confirmation','confirmed','completed','cancelled','rescheduled','no-show'].map(s=><option key={s}>{s}</option>)}</select>
          {assignSelect('viewings',v,'agent_id')}{role!=='agent'&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm('Delete this viewing?')&&api('DELETE','viewings',undefined,v.id)}>Delete</button>}</div></article>;})}
        <h3 style={{marginTop:26}}>Request viewing</h3><div className='form-grid'>
          <label>Lead<select onChange={e=>setForm({...form,vlead:e.target.value})}><option value=''>Choose lead</option>{leadsAll.map((l:any)=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
          <label>Property<select onChange={e=>setForm({...form,vprop:e.target.value})}><option value=''>No property</option>{properties.map((x:any)=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
          <label>Responsible agent<select value={form.vagent||''} onChange={e=>setForm({...form,vagent:e.target.value})}><option value=''>Unassigned</option>{memberOptions.map((m:any)=><option key={m.user_id} value={m.user_id}>{memberLabel(m,session?.user)}</option>)}</select></label><label>Date & time (Cyprus)<input type='datetime-local' value={form.vtime||''} onChange={e=>setForm({...form,vtime:e.target.value})}/></label></div>
          <button className='btn' disabled={!form.vlead||!form.vtime} onClick={()=>api('POST','viewings',{lead_id:form.vlead,property_id:form.vprop||null,agent_id:form.vagent||null,time_utc:cyprusLocalToUtc(form.vtime),status:'requested'})}>Request viewing</button>
          <p className='meta-note'>Reminders: email reminders are not active until Resend is configured — nothing is simulated as sent.</p></section>}

      {tab==='inbox'&&(()=>{const timeline=buildTimeline({conversations:data.conversations||[],messages:data.messages||[],leads:leadsAll,properties,viewings,members:data.members||[]},commFilters);
        const lead=leadsAll.find((l:any)=>l.id===commLead)||leadsAll[0];
        return <section className='panel'><div className='panel-head'><h2>Communication Assistant</h2><span className='pill'>Manual WhatsApp</span></div>
        <p className='lede'>Unified timeline for your agency. WhatsApp is manual click-to-chat (wa.me) — opening a prepared message, you press send. No automatic sending, no fabricated delivery status.</p>
        <div className='toolbar'><label>Search history<input placeholder='Message, lead, property…' value={commFilters.query||''} onChange={e=>setCommFilters({...commFilters,query:e.target.value})}/></label>
        <label>Channel<select value={commFilters.channel||''} onChange={e=>setCommFilters({...commFilters,channel:e.target.value})}><option value=''>All channels</option>{[['whatsapp_manual','WhatsApp (manual)'],['email','Email'],['form','Enquiry form'],['internal','Internal']].map(([v,l]:any)=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>Direction<select value={commFilters.direction||''} onChange={e=>setCommFilters({...commFilters,direction:e.target.value})}><option value=''>All</option><option value='inbound'>Incoming</option><option value='outbound'>Outgoing</option><option value='internal'>Internal notes</option></select></label></div>
        {timeline.length===0?empty('No communication recorded yet. Log a message or internal note below — nothing is invented here.')
        :timeline.slice(0,50).map((m:any)=><article className='item' key={m.id}><div className='who'><b>{m.directionLabel} · {m.leadName}</b> <span className='pill pill-grey'>{m.channelLabel}</span>{m.aiGenerated&&<span className='pill'>AI-generated draft</span>}
          <div className='meta'>{m.body}</div><div className='meta'>{m.createdAt?new Date(m.createdAt).toLocaleString('en-GB',{timeZone:tz}):''}{m.agent?` · ${m.agent}`:''}{m.propertyTitle?` · ${m.propertyTitle}`:''}{m.viewingStatus?` · viewing ${m.viewingStatus}`:''} · {m.deliveryLabel}</div></div></article>)}
        <h3 style={{marginTop:26}}>Draft, summarise, translate</h3>
        <div className='form-grid'><label>Lead<select value={lead?.id||''} onChange={e=>setCommLead(e.target.value)}><option value=''>Choose lead</option>{leadsAll.map((l:any)=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        <label>Message type<select value={commKind} onChange={e=>setCommKind(e.target.value)}>{COMM_KINDS.map((k:string)=><option key={k} value={k}>{k.replaceAll('_',' ')}</option>)}</select></label>
        <label>Tone<select value={commTone} onChange={e=>setCommTone(e.target.value)}>{COMM_TONES.map((k:string)=><option key={k} value={k}>{k}</option>)}</select></label>
        <label>Language<select value={commLang} onChange={e=>setCommLang(e.target.value)}><option value=''>Lead/agency recorded language</option><option value='en'>English</option><option value='tr'>Türkçe</option><option value='el'>Ελληνικά</option><option value='ru'>Русский</option></select></label></div>
        <label>Editable draft / text to translate — never auto-sent<textarea rows={5} value={commText} onChange={e=>setCommText(e.target.value)} placeholder='Write manually, or generate an AI draft…'/></label>
        <div className='actions'><button className='btn btn-sm' disabled={!lead||aiBusy.startsWith('comm-')} onClick={()=>runCommunication('draft')}>{aiBusy==='comm-draft'?'Thinking…':'AI draft'}</button>
        <button className='btn btn-ghost btn-sm' disabled={!lead||aiBusy.startsWith('comm-')} onClick={()=>runCommunication('summary')}>AI summary</button>
        <button className='btn btn-ghost btn-sm' disabled={!lead||!commText.trim()||aiBusy.startsWith('comm-')} onClick={()=>runCommunication('translate')}>AI translate</button>
        <button className='btn btn-teal btn-sm' disabled={!commText.trim()} onClick={()=>{navigator.clipboard?.writeText(commText);setMsg('Draft copied. Review it before sending.');}}>Copy approved draft</button>
        {lead?.phone&&commText.trim()&&<a className='btn btn-ghost btn-sm' target='_blank' href={waLink(lead.phone,commText)}>Open WhatsApp with draft (you press send)</a>}</div>
        {commAi&&<div className='ai-panel'><b>Communication Assistant</b> <span className='pill pill-grey'>{commAi.source==='ai-generated'?'AI-generated — review before use':(commAi.aiStatus||'unavailable').replaceAll('_',' ')}</span>
          {commAi.message&&<p className='meta'>{commAi.message}</p>}
          {commAi.integration&&<p className='meta'>{commAi.integration.whatsappLabel} {commAi.integration.emailLabel}</p>}
          {commAi.result?.requested!==undefined&&<><p><b>Requested:</b> {commAi.result.requested}</p><p><b>Agency communicated:</b> {commAi.result.agencyCommunicated}</p>
          <p className='meta'>Unanswered: {(commAi.result.unanswered||[]).join(' · ')||'none recorded'} · Commitments recorded: {(commAi.result.commitments||[]).join(' · ')||'none'}</p>
          <p><b>Status:</b> {commAi.result.status} · <b>Next:</b> {commAi.result.nextAction}</p></>}
          {(commAi.preservedValueWarnings||[]).length>0&&<p className='alert'>Check translation — these values may not be preserved: {commAi.preservedValueWarnings.join(', ')}</p>}
          {commAi.usage&&<p className='meta'>AI usage: {commAi.usage.credits} credit(s) · {commAi.provider}/{commAi.model}</p>}</div>}
        <h3 style={{marginTop:22}}>Log to timeline</h3><div className='actions'>
        <button className='btn btn-ghost btn-sm' onClick={()=>logMessage('internal','internal_note')}>Save internal note</button>
        <button className='btn btn-ghost btn-sm' onClick={()=>logMessage('inbound','manual_link')}>Log incoming message</button>
        <button className='btn btn-ghost btn-sm' onClick={()=>logMessage('outbound','draft')}>Save as draft</button>
        <button className='btn btn-ghost btn-sm' onClick={()=>{if(confirm('Only record this if you actually sent it yourself. No provider delivery will be claimed.'))logMessage('outbound','recorded_sent');}}>Record as sent by me</button></div>
        <p className='meta-note'>Internal notes need migration 014 in Supabase. Drafts and manual links are never shown as delivered.</p>
        </section>;})()}

      {tab==='team'&&<section className='panel'><div className='panel-head'><h2>Team</h2><span className='pill'>{(data.members||[]).length} members</span></div>
        <p className='lede'>Owner: full control. Manager: runs operations and manages agents. Agent: works only records assigned to them. Permissions are enforced on the server and in the database — not just hidden here.</p>
        <div className='toolbar'><label>Search team<input placeholder='Name, email, role…' value={teamQuery} onChange={e=>setTeamQuery(e.target.value)}/></label>
        <label>Role filter<select value={teamRole} onChange={e=>setTeamRole(e.target.value)}><option value=''>All roles</option>{['owner','manager','agent'].map(r=><option key={r}>{r}</option>)}</select></label></div>
        {(data.members||[]).length===0?empty('No members loaded. Sign in to your agency.')
        :filterTeam(data.members||[],{query:teamQuery,role:teamRole}).length===0?empty('No team members match that search.')
        :filterTeam(data.members||[],{query:teamQuery,role:teamRole}).map((m:any)=>{const st=memberStats(m,data); const actor={user_id:session?.user?.id,role}; const canManage=canManageMember(actor,m,'remove');
          return <article className='item' key={m.user_id}>
          <div className='who'><span className='avatar' aria-hidden='true'>{initials(m)}</span><b>{m.display_name||m.email||memberLabel(m,session?.user)}</b> <span className='pill'>{m.role}</span> <span className={`pill ${m.status==='suspended'?'pill-pink':'pill-grey'}`}>{m.status||'active'}</span>
          <div className='meta'>{m.email||'Email not recorded'} · Joined {m.created_at?new Date(m.created_at).toLocaleDateString('en-GB'):'—'} · Last activity {m.last_active_at?new Date(m.last_active_at).toLocaleString('en-GB'):'not recorded yet'}</div>
          <div className='meta'>Assigned: {st.leads} leads · {st.properties} properties · {st.viewings} viewings · {st.followUps} open follow-ups</div>
          {selectedMember===m.user_id&&<div className='meta'>Member detail — role {m.role}, status {m.status||'active'}. {m.role==='owner'?'Full agency control, settings, team and billing.':m.role==='manager'?'Agency-wide operations, manages agents, cannot transfer ownership or delete the agency.':'Assigned leads, properties, viewings and follow-ups only.'}</div>}
          </div>
          <div className='actions'>
            <button className='btn btn-ghost btn-sm' onClick={()=>setSelectedMember(selectedMember===m.user_id?'':m.user_id)}>{selectedMember===m.user_id?'Hide':'Details'}</button>
            {canManage&&<select aria-label='Member role' value={m.role} onChange={e=>confirm(`Change ${m.email||'this member'} to ${e.target.value}?`)&&api('PATCH','members',{role:e.target.value},m.user_id)}>
              {(role==='owner'?['manager','agent']:['agent']).map(r=><option key={r}>{r}</option>)}</select>}
            {canManage&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm(`${m.status==='suspended'?'Reactivate':'Suspend'} ${m.email||'this member'}?`)&&api('PATCH','members',{status:m.status==='suspended'?'active':'suspended'},m.user_id)}>{m.status==='suspended'?'Reactivate':'Suspend'}</button>}
            {canManage&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm(`Remove ${m.email||'this member'} from the agency? Their assigned records stay with the agency.`)&&api('DELETE','members',undefined,m.user_id)}>Remove</button>}
          </div></article>;})}
        {['owner','manager'].includes(role)?<>
        <h3 style={{marginTop:26}}>Invite teammate</h3>
        <p className='meta-note'>Invitation delivery: when Resend email is configured the invite is emailed automatically; Copy invite link always remains as fallback. If email is not configured or fails, nothing is emailed — copy the secure link and send it yourself. Links expire in 14 days and work once, only for the invited email.</p>
        <div className='form-grid'>
          <label>Email<input type='email' placeholder='agent@agency.com' value={form.inviteEmail||''} onChange={e=>setForm({...form,inviteEmail:e.target.value})}/></label>
          <label>Role<select value={form.inviteRole||'agent'} onChange={e=>setForm({...form,inviteRole:e.target.value})}><option value='agent'>Agent</option>{role==='owner'&&<option value='manager'>Manager</option>}</select></label></div>
          <button className='btn' disabled={!form.inviteEmail||inviteBusy||!canInviteRole(role,form.inviteRole||'agent')} onClick={async()=>{setInviteBusy(true); const j=await apiFull('POST','agency_invitations',{email:form.inviteEmail,role:form.inviteRole||'agent'}); setInviteBusy(false); if(j) setForm((f:any)=>({...f,inviteEmail:''}));}}>{inviteBusy?'Creating…':'Create invitation'}</button>
          <h3 style={{marginTop:26}}>Invitations</h3>
          {(data.agency_invitations||[]).length===0?empty('No invitations yet.')
          :(data.agency_invitations||[]).map((i:any)=>{const state=invitationState(i); return <div className='item' key={i.id}>
            <div className='who'><b>{i.email}</b> <span className={`pill ${state==='pending'?'pill-hot':'pill-grey'}`}>{state}</span>
            <div className='meta'>{i.role} · invited {i.created_at?new Date(i.created_at).toLocaleDateString('en-GB'):''} · expires {i.expires_at?new Date(i.expires_at).toLocaleDateString('en-GB'):''}{i.resend_count?` · resent ${i.resend_count}×`:''}</div></div>
            <div className='actions'>
              {state==='pending'&&<button className='btn btn-ghost btn-sm' onClick={()=>{navigator.clipboard?.writeText(`${location.origin}/invite?token=${i.token}`);setMsg('Invite link copied — send it to your teammate yourself. They must sign in with the invited email.');}}>Copy invite link</button>}
              {(state==='pending'||state==='expired')&&<button className='btn btn-ghost btn-sm' onClick={async()=>{if(confirm('Resend? This creates a new link and the old link stops working.')) await apiFull('PATCH','agency_invitations',{action:'resend'},i.id);}}>Resend (new link)</button>}
              {state==='pending'&&<button className='btn btn-ghost btn-sm' onClick={()=>confirm(`Revoke the invitation for ${i.email}?`)&&api('PATCH','agency_invitations',{action:'revoke'},i.id)}>Revoke</button>}
            </div></div>;})}
        </>:<p className='alert' role='status'>You can see the team directory. Only the owner or a manager can invite or manage members.</p>}
        </section>}

      {tab==='analytics'&&<section className='panel analytics-rentra'><div className='panel-head'><h2>Analytics</h2><span className='pill'>Real records · {role}</span></div>
        <div className='mi-filters' role='group' aria-label='Date range'>{DATE_PRESETS.map(([v,l]:any)=><button key={v} type='button' className={preset===v?'active':''} onClick={()=>setPreset(v)}>{l}</button>)}</div>
        {preset==='custom'&&<div className='toolbar'><label>From<input type='date' onChange={e=>setCustom({...custom,from:e.target.value})}/></label><label>To<input type='date' onChange={e=>setCustom({...custom,to:e.target.value})}/></label></div>}
        <div className='kpi-grid'>{[[an.leads,'Enquiries in range','Real records only','kpi-hero'],[an.enquiryToContact,'Enquiry → contact','No longer status “new”',''],[an.enquiryToViewing,'Enquiry → viewing','Distinct leads',''],[an.viewingCompletion,'Viewing completion','Completed ÷ decided',''],[an.followUpCompletion,'Follow-up completion','Completed ÷ created','']].map(([v,l,sub,cls]:any)=><div className={`kpi ${cls}`} key={l}><div className='lbl'>{l}</div><div className='num' style={{fontSize:String(v).length>8?20:34}}>{v}</div><div className='sub'>{sub}</div></div>)}</div>
        <p className='meta-note'>{an.definitions} Percentages hide below a denominator of 5 — never fabricated.</p>
        <div className='mi-grid'>
        <div className='mi-card mi-wide'><h3>Enquiries over time</h3>{an.enquiriesByDay.length===0?empty('No enquiries in this range — chart appears when real enquiries arrive.'):an.enquiriesByDay.length===1?<p className='meta'>{an.enquiriesByDay[0][0]} · {an.enquiriesByDay[0][1]} enquiry. Not enough days yet for a trend line.</p>:<>{(()=>{const max=Math.max(1,...an.enquiriesByDay.map((x:any)=>x[1]));const pts=an.enquiriesByDay.map((x:any,i:number)=>`${(i/(an.enquiriesByDay.length-1))*96+2},${86-(x[1]/max)*74}`).join(' ');return <svg className='line-chart' viewBox='0 0 100 96' preserveAspectRatio='none' role='img' aria-label={`Enquiries by day, peak ${max}`}><polyline points={pts} fill='none' stroke='#D6B45D' strokeWidth='2.5' strokeLinejoin='round'/></svg>;})()}<div className='chart-axis'><span>{an.enquiriesByDay[0][0]}</span><span>Peak {Math.max(...an.enquiriesByDay.map((x:any)=>x[1]))}/day</span><span>{an.enquiriesByDay[an.enquiriesByDay.length-1][0]}</span></div></>}</div>
        <div className='mi-card'><h3>Conversion funnel</h3>{an.leads===0?empty('No enquiries in range yet.'):[['Enquiries',an.leads],['Contacted',an.contacted],['Viewing booked (distinct leads)',an.viewingLeads],['Viewings completed',an.completedViewings]].map(([l,n]:any)=><div className='funnel-row' key={l}><span className='mi-label'>{l}</span><span className='mi-track'><i style={{width:`${an.leads?Math.max(3,n/an.leads*100):0}%`}}/></span><span className='mi-count'>{n}{an.leads>=5?` · ${Math.round(n/an.leads*100)}%`:''}</span></div>)}<p className='meta-note'>Counts from real records; % of enquiries, hidden below 5 enquiries.</p></div>
        <div className='mi-card'><h3>Lead sources</h3>{an.sources.length===0?empty('No sources recorded in range.'):an.sources.map(([k,n]:any)=>barRow(String(k),n,an.leads>=5?Math.round(n/an.leads*100):null,Math.max(1,...an.sources.map((x:any)=>x[1]))))}</div>
        <div className='mi-card'><h3>Lead status</h3>{an.statuses.length===0?empty('No leads in range.'):an.statuses.map(([k,n]:any)=>barRow(String(k),n,an.leads>=5?Math.round(n/an.leads*100):null,Math.max(1,...an.statuses.map((x:any)=>x[1]))))}</div>
        <div className='mi-card'><h3>Property performance</h3>{propertyPerformance(scoped).length===0?empty('No properties yet.'):propertyPerformance(scoped).slice(0,8).map((p:any)=><div className='item' key={p.id}><div className='who'><b>{p.title}</b><div className='meta'>{p.status} · {p.enquiries} enquiries · {p.viewings} viewings{p.enquiries===0?' · no enquiries yet':''}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go('properties')}>Open</button></div>)}</div>
        </div>
        {['owner','manager'].includes(role)&&<><h3>Agent performance</h3><p className='meta-note'>Contextual activity only — not a ranking of employee quality.</p><div className='mi-grid'>{agentPerformance(scoped,role).map((a:any)=><div className='mi-card' key={a.user_id}><b>{a.name}</b> <span className='pill'>{a.role}</span><div className='meta'>{a.leads} assigned leads · {a.contacted} contacted · {a.viewings} viewings ({a.completedViewings} completed) · {a.openFollowUps} open follow-ups</div></div>)}</div></>}
        </section>}

      {tab==='settings'&&<section className='panel'><div className='panel-head'><h2>Agency settings</h2>{settingsDirty&&<span className='pill pill-pink'>Unsaved changes</span>}</div>
        {agency&&settings?<>
        {me?.settingsMigrationPending&&<p className='alert' role='status'>Profile fields need migration 008 in Supabase before logo, description, contact email, website and languages can save.</p>}
        {!['owner','manager'].includes(role)&&<p className='alert' role='status'>You can view these settings. Only the owner or a manager can change them.</p>}
        <fieldset disabled={!['owner','manager'].includes(role)||savingSettings} className='settings-form'>
        <h3>Profile</h3>
        <div className='form-grid'>
          <label>Agency name *<input value={settings.name} onChange={e=>setSetting('name',e.target.value)}/>{settingsErrors.name&&<span className='field-error'>{settingsErrors.name}</span>}</label>
          <label>Office location<input placeholder='e.g. Lefke / Limassol' value={settings.location} onChange={e=>setSetting('location',e.target.value)}/></label>
          <label>Office address<input value={settings.address} onChange={e=>setSetting('address',e.target.value)}/></label>
          <label>Website<input placeholder='https://…' value={settings.website} onChange={e=>setSetting('website',e.target.value)}/>{settingsErrors.website&&<span className='field-error'>{settingsErrors.website}</span>}</label>
        </div>
        <label>Description<textarea rows={3} maxLength={1000} placeholder='What your agency does, in a sentence or two.' value={settings.description} onChange={e=>setSetting('description',e.target.value)}/></label>
        <div className='logo-row'>{settings.logo_url?<img src={settings.logo_url} alt='Agency logo preview'/>:<span className='logo-empty'>No logo</span>}
          <div><label>Logo URL<input placeholder='https://…' value={settings.logo_url} onChange={e=>setSetting('logo_url',e.target.value)}/>{settingsErrors.logo_url&&<span className='field-error'>{settingsErrors.logo_url}</span>}</label>
          <label className='btn btn-ghost btn-sm photo-add'>Upload logo<input type='file' accept='image/jpeg,image/png,image/webp,image/avif' hidden onChange={e=>{uploadLogo(e.target.files?.[0]||null); e.target.value='';}}/></label></div></div>
        <h3>Contact</h3>
        <div className='form-grid'>
          <label>Contact email<input type='email' value={settings.contact_email} onChange={e=>setSetting('contact_email',e.target.value)}/>{settingsErrors.contact_email&&<span className='field-error'>{settingsErrors.contact_email}</span>}</label>
          <label>Phone / WhatsApp ({marketConfig(settings.market).phonePrefix})<input placeholder={settings.market==='republic_of_cyprus'?'+357 …':'+90 …'} value={settings.phone} onChange={e=>setSetting('phone',e.target.value)}/>{settingsErrors.phone&&<span className='field-error'>{settingsErrors.phone}</span>}</label>
          <label>Public enquiry URL<input readOnly value={enquiryUrl}/></label>
          <label>Operating hours<input placeholder='e.g. Mon–Sat 09:00–18:00' value={settings.operating_hours_note} onChange={e=>setSetting('operating_hours_note',e.target.value)}/></label>
        </div>
        <h3>Market &amp; regional</h3>
        <div className='form-grid'>
          <label>Operating market *<select value={settings.market} onChange={e=>{const m=e.target.value; setSettings((p:any)=>({...p,market:m,timezone:marketConfig(m).timezone,currency:marketConfig(m).currency}));}}><option value='' disabled>Choose market</option>{Object.entries(MARKETS).map(([v,c]:any)=><option key={v} value={v}>{c.label} ({c.phonePrefix})</option>)}</select>{settingsErrors.market&&<span className='field-error'>{settingsErrors.market}</span>}</label>
          <label>Currency<select value={settings.currency} onChange={e=>setSetting('currency',e.target.value)}>{CURRENCIES.map((c:string)=><option key={c}>{c}</option>)}</select></label>
          <label>Timezone<select value={settings.timezone} onChange={e=>setSetting('timezone',e.target.value)}>{TIMEZONES.map((t:string)=><option key={t}>{t}</option>)}</select></label>
          <label>Default language<select value={settings.default_language} onChange={e=>setSetting('default_language',e.target.value)}>{SUPPORTED_LANGUAGES.filter(([v]:any)=>settings.supported_languages.includes(v)).map(([v,l]:any)=><option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <p className='meta-note'>Supported languages</p>
        <div className='lang-row'>{SUPPORTED_LANGUAGES.map(([v,l]:any)=><label key={v} className='lang-check'><input type='checkbox' checked={settings.supported_languages.includes(v)} onChange={e=>setSetting('supported_languages',e.target.checked?[...settings.supported_languages,v]:settings.supported_languages.filter((x:string)=>x!==v))}/>{l}</label>)}</div>
        {settingsErrors.supported_languages&&<span className='field-error'>{settingsErrors.supported_languages}</span>}
        <p className='meta-note'>Northern Cyprus (+90, Asia/Famagusta) and Republic of Cyprus (+357, Asia/Nicosia) are distinct markets — choosing one does not mean you operate in the other. Slug: {agency.slug} (enquiry link name, unchanged here).</p>
        <div className='actions settings-actions'>
          <button type='button' className='btn' disabled={!settingsDirty||savingSettings} onClick={saveSettings}>{savingSettings?'Saving…':'Save settings'}</button>
          <button type='button' className='btn btn-ghost' disabled={!settingsDirty||savingSettings} onClick={()=>{setSettings({...agencySettingsFrom(agency),_agencyId:agencyId}); setSettingsErrors({}); setMsg('Settings changes discarded.');}}>Cancel</button>
        </div>
        </fieldset>
        <h3>Notification preferences</h3>
        <p className='meta-note'>In-app notifications for you in this agency. {notifs?.delivery?.label}</p>
        <div className='lang-row'>{NOTIFICATION_CATEGORIES.map(([v,l]:any)=><label key={v} className='lang-check'><input type='checkbox' checked={notifs?.preferences?.[v]!==false} onChange={e=>notifAction('preferences',undefined,{...(notifs?.preferences||{}),[v]:e.target.checked})}/>{l}</label>)}</div>
        <div className='item'><div className='who'><b>AI credits & usage</b><div className='meta'>{aiUsage?(aiUsage.status==='migration_pending'?aiUsage.message:`${aiUsage.summary.remaining} credits remaining · ${aiUsage.summary.used} used this period · allowance ${aiUsage.summary.allowance} · est. cost $${aiUsage.summary.estimatedCostUsd} · provider ${aiUsage.provider}/${aiUsage.model} (${aiUsage.aiStatus.replaceAll('_',' ')}) · AI drafts always need your approval before sending.`):'Loading AI usage…'}</div>{aiUsage?.summary&&<div className='meta'>By feature: {Object.entries(aiUsage.summary.byFeature).map(([k,v]:any)=>`${k} ${v}`).join(' · ')||'no AI usage yet'}{aiUsage.summary.remaining<=0?' · Credits exhausted — CRM still works, AI drafts pause.':''}</div>}</div><span className='pill'>{aiUsage?.summary?`${aiUsage.summary.remaining} left`:'AI'}</span></div>
        <div className='item'><div className='who'><b>Subscription</b><div className='meta'>{(data.subscriptions||[])[0]?`${data.subscriptions[0].plan} · ${data.subscriptions[0].status}`:'Starter trial · manual invoice during pilot'}</div></div><span className='pill'>€49 / €99</span></div>
        <h3>Data &amp; pilot support</h3>
        <p className='meta-note'>Owner/manager: download a JSON export scoped to this agency (tokens/credentials never included). Owner: closure is a verified manual process, not instant deletion. WhatsApp manual only; email/AI only if configured; no online payments or Google Calendar in pilot.</p>
        <div className='actions'><button type='button' className='btn btn-ghost btn-sm' onClick={async()=>{if(!session)return;const r=await fetch(`/api/export?agencyId=${agencyId}`,{headers:{Authorization:`Bearer ${session.access_token}`}});if(!r.ok){setMsg((await r.json().catch(()=>({}))).error||'Export failed');return;}const b=await r.blob();const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`viewingdesk-${agency.slug}-export.json`;a.click();setMsg('Export downloaded.');}}>Download agency export (JSON)</button>
        <button type='button' className='btn btn-ghost btn-sm' onClick={async()=>{if(!session)return;const confirmation=window.prompt(`Owner only. Type agency slug ${agency.slug} to request closure. Nothing is deleted automatically.`);if(!confirmation)return;const r=await fetch('/api/export',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agency_id:agencyId,confirmation})});const j=await r.json().catch(()=>({}));setMsg(j.note||j.error||'Closure request sent.');}}>Request agency closure</button>
        <a className='btn btn-ghost btn-sm' href={`https://wa.me/905338425559?text=${encodeURIComponent('ViewingDesk pilot feedback / issue: ')}`} target='_blank' rel='noreferrer'>Report issue / feedback (WhatsApp)</a></div></>
        :empty(loading?'Loading settings…':'Sign in and create an agency to manage settings.')}</section>}

      {tab==='notifications'&&<section className='panel'><div className='panel-head'><h2>Notification centre</h2><span className='pill pill-hot'>{unread} unread</span></div>
        <div className='toolbar'><label>Category<select value={notifCat} onChange={e=>setNotifCat(e.target.value)}><option value=''>All categories</option>{NOTIFICATION_CATEGORIES.map(([v,l]:any)=><option key={v} value={v}>{l}</option>)}</select></label>
        <button className='btn btn-ghost btn-sm' onClick={()=>notifAction('mark_all_read')}><CheckCheck size={15}/> Mark all read</button></div>
        {notifs?.migrationPending&&<p className='alert' role='status'>Run migration 010 in Supabase to activate notifications, preferences and activity events.</p>}
        {(notifs?.data||[]).filter((n:any)=>!notifCat||(n.category||'enquiries')===notifCat).length===0?empty('No notifications in this category. Meaningful agency events will appear here — no fake alerts.')
        :(notifs.data).filter((n:any)=>!notifCat||(n.category||'enquiries')===notifCat).map((n:any)=><article className={`item notif${n.read_at?'':' unread'}`} key={n.id}><div className='who'><b>{n.title}</b> <span className='pill pill-grey'>{n.category||'enquiries'}</span>{!n.read_at&&<span className='pill pill-hot'>Unread</span>}<div className='meta'>{n.body}<br/>{relativeTime(n.created_at)} · {new Date(n.created_at).toLocaleString('en-GB',{timeZone:tz})}</div></div>
        <div className='actions'><button className='btn btn-ghost btn-sm' onClick={async()=>{await notifAction('read',n.id);go(n.link_tab||'overview');}}>Open record</button>{!n.read_at&&<button className='btn btn-ghost btn-sm' onClick={()=>notifAction('read',n.id)}>Mark read</button>}<button className='btn btn-ghost btn-sm' onClick={()=>notifAction('archive',n.id)}><Archive size={15}/> Archive</button></div></article>)}
        <h3 style={{marginTop:26}}>Activity timeline</h3>
        {activity.length===0?empty('No activity yet.'):activity.slice(0,20).map((e:any,i:number)=><div className='item' key={i}><div className='who'><b>{e.text}</b><div className='meta'>{new Date(e.at).toLocaleString('en-GB',{timeZone:tz})}</div></div><button className='btn btn-ghost btn-sm' onClick={()=>go(e.tab)}>Open</button></div>)}
        <p className='meta-note'>{notifs?.delivery?.label}</p></section>}

      {tab==='follow-ups'&&<section className='panel'><div className='panel-head'><h2>Smart follow-ups</h2><span className='pill pill-hot'>{followUps.filter((f:any)=>isFollowUpOpen(f)).length} open</span></div>
        <p className='meta-note'>Overdue {fuBuckets.overdue.length} · Today {fuBuckets.today.length} · Upcoming {fuBuckets.upcoming.length} · Completed {fuBuckets.completed.length}. Priority is rule-based from CRM facts, not sensitive traits. AI drafts never auto-send.</p>
        <div className='toolbar'><label>Show<select value={fuFilter} onChange={e=>setFuFilter(e.target.value)}><option value='all'>All</option><option value='overdue'>Overdue</option><option value='today'>Today</option><option value='upcoming'>Upcoming</option><option value='completed'>Completed</option><option value='mine'>Assigned to me</option></select></label>
        <label>AI draft type<select value={fuKind} onChange={e=>setFuKind(e.target.value)}>{FOLLOWUP_DRAFT_KINDS.map((k:string)=><option key={k} value={k}>{k.replaceAll('_',' ')}</option>)}</select></label></div>
        {(()=>{const list=(fuFilter==='all'?followUps:fuFilter==='mine'?followUps.filter((f:any)=>f.assigned_agent_id===session?.user?.id):(fuBuckets as any)[fuFilter]||[]);
          return list.length===0?empty('Nothing in this follow-up view. You are all caught up.')
          :list.map((f:any)=>{const lead=leadsAll.find((l:any)=>l.id===f.lead_id);const rec=lead?recommendedFollowUp({lead,followUps,viewings}):null;return <article className='item' key={f.id}><div className='who'><b>{f.message||'Follow up'}</b> {rec&&<span className={`pill ${rec.priority==='urgent'?'pill-hot':rec.priority==='high'?'':'pill-grey'}`}>{rec.priority}</span>}<div className='meta'>{lead?.name||'Lead'} · Due {cyprusTime(f.due_utc)} ({tz}) · {followUpState(f)==='overdue'?'OVERDUE':followUpState(f)}{rec?` · ${rec.reason}`:''}</div>
          {fuAi?.leadId===f.lead_id&&<div className='ai-panel'><b>AI follow-up draft</b> <span className='pill pill-grey'>{fuAi.source==='ai-generated'?'AI-generated — review before use':(fuAi.aiStatus||'unavailable').replaceAll('_',' ')}</span>{fuAi.message&&<p className='meta'>{fuAi.message}</p>}{fuAi.draft&&<><label>Editable draft — never auto-sent<textarea rows={4} value={fuDraft} onChange={e=>setFuDraft(e.target.value)}/></label><div className='actions'><button className='btn btn-teal btn-sm' onClick={()=>{navigator.clipboard?.writeText(fuDraft);setMsg('Draft copied. Review it before sending.');}}>Copy approved draft</button>{lead?.phone&&<a className='btn btn-ghost btn-sm' target='_blank' href={waLink(lead.phone,fuDraft)}>Open WhatsApp with draft (you press send)</a>}</div></>}{fuAi.usage&&<p className='meta'>AI usage: {fuAi.usage.credits} credit(s)</p>}</div>}
          </div><div className='actions'>{assignSelect('follow_ups',f,'assigned_agent_id')}
          <button className='btn btn-ghost btn-sm' onClick={()=>go('leads')}>Open lead</button>
          {lead&&<button className='btn btn-ghost btn-sm' disabled={aiBusy==='fu-'+lead.id} onClick={()=>runFollowUpDraft(lead)}>{aiBusy==='fu-'+lead.id?'Thinking…':'AI draft'}</button>}
          {isFollowUpOpen(f)?<><button className='btn btn-ghost btn-sm' onClick={()=>api('PATCH','follow_ups',{due_utc:new Date(Date.now()+864e5).toISOString()},f.id)}>Reschedule +1 day</button><button className='btn btn-teal btn-sm' onClick={()=>api('PATCH','follow_ups',{completed_at:new Date().toISOString()},f.id)}>Mark complete</button></>
          :<button className='btn btn-ghost btn-sm' onClick={()=>api('PATCH','follow_ups',{completed_at:null,sent_at:null,due_utc:new Date(Date.now()+864e5).toISOString()},f.id)}>Reopen</button>}
          </div></article>;});})()}
        <h3 style={{marginTop:26}}>Add follow-up</h3><div className='form-grid'>
          <label>Lead<select onChange={e=>setForm({...form,flead:e.target.value})}><option value=''>Choose lead</option>{leadsAll.map((l:any)=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
          <label>Due (Cyprus time)<input type='datetime-local' value={form.fdue||''} onChange={e=>setForm({...form,fdue:e.target.value})}/></label>
          <label>Responsible agent<select value={form.fagent||''} onChange={e=>setForm({...form,fagent:e.target.value})}><option value=''>Unassigned</option>{memberOptions.map((m:any)=><option key={m.user_id} value={m.user_id}>{memberLabel(m,session?.user)}</option>)}</select></label><label>Note<input placeholder='Call about viewing' onChange={e=>setForm({...form,fmsg:e.target.value})}/></label></div>
          <button className='btn' disabled={!form.flead||!form.fdue} onClick={async()=>{const due=cyprusLocalToUtc(form.fdue); if(!due||new Date(due)<=new Date()){setMsg('Choose a future due date and time (Cyprus time) for the follow-up.');return;} if(await api('POST','follow_ups',{lead_id:form.flead,assigned_agent_id:form.fagent||null,due_utc:due,message:form.fmsg||'Follow up',completed_at:null,sent_at:null})) setForm((f:any)=>({...f,fmsg:'',fdue:defaultLocalTime(new Date(),9)}));}}>Add follow-up</button></section>}
    </main>
    {session&&agencyId&&<div className='ai-widget'>
      {widgetOpen&&<div className='ai-widget-panel' role='dialog' aria-label='ViewingDesk AI assistant'>
        <div className='ai-widget-head'><b>✨ ViewingDesk AI</b><button aria-label='Close AI widget' onClick={()=>setWidgetOpen(false)}><X size={18}/></button></div>
        <p className='meta'>Ask for a draft, summary or next action. Drafts only — you review and approve before sending. Uses agency AI credits{aiUsage?.summary?` · ${aiUsage.summary.remaining} left`:''}.</p>
        <div className='ai-widget-nav'>{[['leads','Leads'],['properties','Properties'],['viewings','Viewings'],['follow-ups','Follow-ups'],['inbox','Inbox'],['team','Team'],['settings','Settings'],['ai','AI hub']].map(([id,label])=><button key={id} onClick={()=>{go(id);setWidgetOpen(false);}}>{label}</button>)}</div>
        <p className='meta'>Where things are: Leads = enquiries & AI assistant · Properties = listings/photos · Viewings = confirm/reschedule · Follow-ups = smart reminders · Inbox = drafts/translation · Team = invites/roles · Settings = agency, credits, export.</p>
        <textarea rows={3} value={widgetPrompt} onChange={e=>setWidgetPrompt(e.target.value)} placeholder='e.g. Draft a friendly follow-up asking budget, area and viewing time'/>
        <button className='btn btn-teal' disabled={widgetBusy||!widgetPrompt.trim()} onClick={async()=>{setWidgetBusy(true);setWidgetOut(null);try{const r=await fetch('/api/ai/widget',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'content-type':'application/json'},body:JSON.stringify({agencyId,prompt:widgetPrompt,idempotencyKey:crypto.randomUUID()})});setWidgetOut(await r.json());}catch{setWidgetOut({message:'AI request failed. Try again.'});}setWidgetBusy(false);}}>{widgetBusy?'Thinking…':'Generate draft'}</button>
        {widgetOut&&<div className='ai-widget-out'>{widgetOut.text?<><textarea rows={6} value={widgetOut.text} onChange={e=>setWidgetOut({...widgetOut,text:e.target.value})}/><button className='btn btn-ghost btn-sm' onClick={()=>{navigator.clipboard?.writeText(widgetOut.text);setMsg('AI draft copied. Review before sending.');}}>Copy approved draft</button>{widgetOut.usage&&<p className='meta'>{widgetOut.provider}/{widgetOut.model} · {widgetOut.usage.credits} credit(s)</p>}</>:<p className='meta'>{widgetOut.message||widgetOut.error||'AI unavailable.'}</p>}</div>}
      </div>}
      <button className='ai-widget-fab' aria-label='Open AI assistant' onClick={()=>setWidgetOpen(o=>!o)}><Sparkles size={22}/><span>AI</span></button>
    </div>}
    <nav className='mobile-quick-nav' aria-label='Quick navigation'>{[['overview','Overview'],['leads','Leads'],['ai','AI'],['properties','Properties'],['viewings','Viewings'],['follow-ups','Follow-ups']].map(([id,label])=>{const Icon=ICONS[id];return <button key={id} aria-current={tab===id?'page':undefined} className={tab===id?'active':''} onClick={()=>go(id)}>{Icon&&<Icon size={20} aria-hidden='true'/>}<span>{label}</span></button>;})}</nav>
  </div>;
}
