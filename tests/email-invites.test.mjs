import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {invitationDelivery} from '../lib/team.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('resend delivery requires both env vars, manual fallback otherwise',()=>{
 assert.equal(invitationDelivery({}).mode,'manual');
 assert.equal(invitationDelivery({RESEND_API_KEY:'x'}).mode,'manual');
 assert.equal(invitationDelivery({ALERT_FROM_EMAIL:'a@b.com'}).mode,'manual');
 assert.equal(invitationDelivery({RESEND_API_KEY:'x',ALERT_FROM_EMAIL:'a@b.com'}).mode,'email');
 assert.match(invitationDelivery({}).label,/copy the invite link/);
});
test('email sender: both env required, no body/token logging, failure-safe',()=>{
 const e=read('lib/email.ts');
 assert.match(e,/!key\|\|!from/); assert.match(e,/api\.resend\.com\/emails/);
 assert.doesNotMatch(e,/console\.log/); assert.match(e,/catch/);
 const s=read('app/api/crud/_shared.ts');
 assert.match(s,/manual_copy_link/); assert.match(s,/email_sent/); assert.match(s,/email_failed_copy_link/);
 const d=read('app/dashboard/Dashboard.tsx');
 assert.match(d,/Copy invite link always remains as fallback/); assert.match(d,/Copy invite link/);
});
test('setup doc: domain, secure key, vercel env, honest verify',()=>{
 const doc=read('docs/RESEND-EMAIL-SETUP.md');
 assert.match(doc,/RESEND_API_KEY/); assert.match(doc,/ALERT_FROM_EMAIL/);
 assert.match(doc,/onboarding@resend\.dev/); assert.match(doc,/never into chat/i);
 assert.match(doc,/Redeploy/);
});
