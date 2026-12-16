import test from 'node:test'; import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateAgencySettings,agencySettingsFrom} from '../lib/agency.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base={name:'Test Agency',market:'northern_cyprus',contact_email:'a@b.com',phone:'+90 533 000 0000',website:'https://example.com',logo_url:'',supported_languages:['en','tr'],default_language:'tr',currency:'EUR',timezone:'Asia/Famagusta',location:'Lefke',address:'',description:'Rentals',operating_hours_note:'Mon-Sat'};
test('settings validation accepts north and south distinctly',()=>{
  assert.equal(validateAgencySettings(base).ok,true);
  const south=validateAgencySettings({...base,market:'republic_of_cyprus',phone:'+357 99 000000',timezone:'Asia/Nicosia',supported_languages:['en','el'],default_language:'el'});
  assert.equal(south.ok,true); assert.equal(south.value.market,'republic_of_cyprus');
});
test('settings validation rejects bad email/url/market/languages/currency/timezone',()=>{
  const v=validateAgencySettings({...base,market:'other',contact_email:'nope',website:'example.com',supported_languages:[],currency:'XXX',timezone:'UTC',name:'A'});
  assert.equal(v.ok,false);
  for(const k of ['name','market','contact_email','website','supported_languages','currency','timezone']) assert.ok(v.errors[k],k);
});
test('settings round-trip from agency row',()=>{
  const s=agencySettingsFrom({name:'A Agency',market:'republic_of_cyprus',default_language:'el',supported_languages:['el','en'],currency:'EUR',timezone:'Asia/Nicosia',operating_hours:{note:'9-5'}});
  assert.equal(s.default_language,'el'); assert.deepEqual(s.supported_languages,['el','en']); assert.equal(s.operating_hours_note,'9-5');
  assert.deepEqual(agencySettingsFrom({default_language:'tr'}).supported_languages,['tr']);
});
test('migration 008 adds profile fields, constraints, no RLS weakening',()=>{
  const m=read('supabase/migrations/008_agency_settings.sql');
  for(const c of ['logo_url','description','contact_email','website','supported_languages']) assert.match(m,new RegExp('add column if not exists '+c));
  assert.match(m,/supported_languages <@ array\['en','tr','ru','el'\]/);
  assert.doesNotMatch(m,/disable row level security|drop policy/i);
});
test('dashboard settings UI: save/cancel/unsaved/role gate, api fallback pre-008',()=>{
  const d=read('app/dashboard/Dashboard.tsx'), me=read('app/api/me/route.ts');
  for(const t of ['Save settings','Unsaved changes','beforeunload','Only the agency owner or a manager','Upload logo','Operating market','Supported languages','migration 008']) assert.ok(d.includes(t),t);
  assert.match(me,/settingsMigrationPending/); assert.match(me,/logo_url,description,contact_email/);
});
