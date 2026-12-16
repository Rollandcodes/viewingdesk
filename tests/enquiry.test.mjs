import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {validAgencySlug,publicEnquiryUrl,qrImageUrl} from '../lib/enquiry.mjs';
test('slug validation',()=>{assert.equal(validAgencySlug('northstay'),true);assert.equal(validAgencySlug('../etc'),false);assert.equal(validAgencySlug('a'),false)});
test('public link + qr',()=>{assert.equal(publicEnquiryUrl('https://viewingdesk.vercel.app/','northstay'),'https://viewingdesk.vercel.app/enquire/northstay');assert.match(qrImageUrl('https://x/enquire/a'),/api\.qrserver\.com/)});
test('enquiry route has no email relay or fake success',()=>{const s=fs.readFileSync('app/api/enquiry/route.ts','utf8');assert.doesNotMatch(s,/body\.agencyEmail|body\.agencyId|simulated/);assert.match(s,/status:503/);assert.match(s,/eq\('slug',body\.agencySlug\)/)});
