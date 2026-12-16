import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {onboardingChecklist,validateFirstProperty,advanceOnboarding} from '../lib/onboarding.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('checklist from actual data only',()=>{
 const empty=onboardingChecklist({agency:{name:'A',slug:'a',market:'northern_cyprus'},data:{}});
 assert.equal(empty.done,2); assert.equal(empty.complete,false);
 const full=onboardingChecklist({agency:{name:'A',slug:'a',market:'republic_of_cyprus',contact_email:'a@b.cy',location:'Limassol'},
  data:{properties:[{}],members:[{},{}],leads:[{}],viewings:[{}]}});
 assert.equal(full.complete,true); assert.equal(full.percent,100);
 const pending=onboardingChecklist({agency:{},data:{agency_invitations:[{accepted_at:null,revoked_at:null}]}});
 assert.equal(pending.steps.find(s=>s.id==='team').done,true);
});
test('first property validation rent/sale distinct',()=>{
 assert.equal(validateFirstProperty({title:'',area:''}).ok,false);
 const r=validateFirstProperty({title:'2-bed',area:'Lefke',listing_type:'rent',rent:350,bedrooms:2,bathrooms:1});
 assert.equal(r.ok,true); assert.equal(r.value.price,null); assert.equal(r.value.available,true);
 const s=validateFirstProperty({title:'Villa',area:'Limassol',listing_type:'sale',price:300000,status:'draft'});
 assert.equal(s.value.rent,null); assert.equal(s.value.available,false);
});
test('resume progress state',()=>{
 const s=advanceOnboarding({step:'profile',skipped:['team']},{step:'property',agencyId:'x'});
 assert.equal(s.step,'property'); assert.deepEqual(s.skipped,['team']);
 assert.equal(advanceOnboarding({},{step:'bogus'}).step,'agency');
});
test('wizard wiring: duplicate guard, skip, resume, honest invite/test',()=>{
 const p=read('app/onboarding/page.tsx');
 for(const x of ['vd-onboarding-','Skip for now','no duplicate agency','dedicated test agency','Delivery is only claimed','Northern Cyprus and Republic of Cyprus are distinct','Preview public form','Add photos','email confirmation']) assert.ok(p.includes(x),x);
 assert.ok(!p.includes('sample property is created')||p.includes('no sample'));
});
test('dashboard checklist + mobile css',()=>{
 const d=read('app/dashboard/Dashboard.tsx'); assert.ok(d.includes('Getting started')); assert.ok(d.includes('Resume guided setup')); assert.ok(d.includes('actual saved records'));
 const css=read('app/globals.css')+read('app/dashboard/dashboard.css');
 assert.ok(css.includes('.onboarding-card')); assert.ok(css.includes('@media(max-width:640px)')); assert.ok(css.includes('min-height:48px'));
});
