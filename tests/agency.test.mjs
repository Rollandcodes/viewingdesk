import test from 'node:test'; import assert from 'node:assert/strict';
import {slugifyAgency,validateAgencyInput,friendlyAgencyError} from '../lib/agency.mjs';
test('slugify: spaces, caps, Turkish accents, punctuation',()=>{
  assert.equal(slugifyAgency('Banyana Property Cyprus!'),'banyana-property-cyprus');
  assert.equal(slugifyAgency('  Girne  Evleri  '),'girne-evleri');
  assert.equal(slugifyAgency('Şahin Emlak'),'sahin-emlak');
  assert.equal(slugifyAgency('!!!'),'');
});
test('validate: empty/short name, unusable slug, auto slug',()=>{
  assert.equal(validateAgencyInput('').ok,false);
  assert.equal(validateAgencyInput('A').ok,false);
  assert.equal(validateAgencyInput('!!!').ok,false);
  assert.deepEqual(validateAgencyInput(' NorthStay Homes '),{ok:true,name:'NorthStay Homes',slug:'northstay-homes'});
  assert.equal(validateAgencyInput('NorthStay Homes','My Slug!').slug,'my-slug');
});
test('friendly errors: duplicate slug, auth, RLS, network, unknown',()=>{
  assert.match(friendlyAgencyError({code:'23505',message:'duplicate key value violates unique constraint "agencies_slug_key"'}),/already taken/);
  assert.match(friendlyAgencyError({message:'authentication required'}),/session has expired/);
  assert.match(friendlyAgencyError({message:'permission denied for function create_agency'}),/Permission was denied/);
  assert.match(friendlyAgencyError({message:'Failed to fetch'}),/Network problem/);
  assert.match(friendlyAgencyError({message:'boom'}),/boom/);
  assert.match(friendlyAgencyError(null),/try again/);
});
