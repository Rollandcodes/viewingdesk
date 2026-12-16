import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {CRUD_RESOURCES,validateRecord,PHOTO_BUCKET,validatePhotoFile,photoPath,PHOTO_MAX_BYTES} from '../lib/domain.mjs';
test('property_images is an agency-scoped CRUD resource',()=>{
  assert.equal(CRUD_RESOURCES.property_images.table,'property_images');
  assert.deepEqual(Object.keys(validateRecord('property_images',{agency_id:'a',property_id:'p',storage_path:'a/p/x.jpg'})),[]);
  assert.ok(validateRecord('property_images',{agency_id:'a'}).storage_path);
});
test('photo validation: type and 5MB limit',()=>{
  assert.equal(validatePhotoFile({type:'image/jpeg',size:1000}),'');
  assert.match(validatePhotoFile({type:'application/pdf',size:1000}),/Only JPG/);
  assert.match(validatePhotoFile({type:'image/png',size:PHOTO_MAX_BYTES+1}),/5 MB/);
  assert.match(validatePhotoFile({type:'image/png',size:0}),/empty/);
});
test('photo path is agency/property scoped with safe extension',()=>{
  assert.equal(photoPath('agency-1','prop-2',{type:'image/webp'},'abc 123'),'agency-1/prop-2/abc123.webp');
  assert.equal(photoPath('a','p',{type:'text/html'},'x'),'');
});
test('migration 005 creates bucket with agency-member write policies only',()=>{
  const sql=fs.readFileSync(new URL('../supabase/migrations/005_property_photos.sql',import.meta.url),'utf8');
  assert.equal(PHOTO_BUCKET,'property-photos');
  assert.match(sql,/insert into storage\.buckets/);
  assert.match(sql,/5242880/);
  for(const op of ['insert','update','delete'])
    assert.match(sql,new RegExp(`for ${op} to authenticated[\\s\\S]*?owns_photo_path`));
  assert.doesNotMatch(sql,/for (insert|update|delete) using \(true\)/);
});
