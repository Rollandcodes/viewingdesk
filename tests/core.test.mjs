
import test from 'node:test'; import assert from 'node:assert';
import {scoreLead,validateEnquiry,waLink,templateReply,hasDoubleBooking,rateLimit} from '../lib/core.mjs';
test('scoring hot/warm/cold explainable, no personal traits',()=>{
 const hot=scoreLead({name:'A',phone:'+3571',area:'Lefke',budget:400,moveIn:new Date(Date.now()+3*864e5).toISOString(),language:'en',preferredViewingTime:'tomorrow'});
 assert.equal(hot.band,'hot'); assert.ok(hot.reasons.length>=3);
 const cold=scoreLead({name:'B',phone:'',area:'Girne',budget:100,moveIn:'2030-01-01',language:'tr'});
 assert.equal(cold.band,'cold');
});
test('form validation + consent + honeypot',()=>{
 assert.ok(validateEnquiry({}).name);
 assert.equal(Object.keys(validateEnquiry({name:'A B',phone:'+905338425559',area:'Lefke',budget:350,language:'el',consent:true})).length,0);
 assert.ok(validateEnquiry({name:'A B',phone:'+905338425559',area:'Lefke',budget:350,language:'en',consent:true,website:'x'}).spam);
});
test('wa.me + templates 4 languages',()=>{assert.match(waLink('+90 533','hi there'),/wa\.me\/90533\?text=hi%20there/); for(const l of['en','tr','ru','el']) assert.ok(templateReply({name:'A',area:'Lefke',budget:350,language:l}).length>10)});
test('double booking',()=>{assert.ok(hasDoubleBooking([{agentId:'1',propertyId:'p',timeUtc:'t',status:'confirmed'}],{agentId:'1',propertyId:'q',timeUtc:'t'})); assert.ok(!hasDoubleBooking([{agentId:'1',propertyId:'p',timeUtc:'t',status:'cancelled'}],{agentId:'1',propertyId:'p',timeUtc:'t'}))});
test('rate limit',()=>{let ok=true; for(let i=0;i<11;i++) ok=rateLimit('test-ip',10,60000,1000+i); assert.equal(ok,false)});
test('RLS migration present',async()=>{const fs=await import('node:fs');const s=fs.readFileSync(new URL('../supabase/migrations/001_init.sql',import.meta.url),'utf8'); for(const t of['leads','properties','viewings','follow_ups','activity_log']) assert.match(s,new RegExp(`alter table ${t} enable row level security`)); assert.match(s,/is_member\(agency_id\)/)});
