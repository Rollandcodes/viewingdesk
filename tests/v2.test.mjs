import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('public site: 2.0 positioning, no simulated demo',()=>{
  const page=read('app/page.tsx');
  assert.match(page,/Every property enquiry deserves a response/);
  assert.match(page,/Get started/); assert.match(page,/Book a walkthrough/);
  assert.match(page,/Republic of Cyprus/); assert.match(page,/Northern Cyprus/);
  assert.doesNotMatch(page,/Try the demo|23:47|Sample Tenant/);
  assert.equal(fs.existsSync(new URL('../public/demo.html',import.meta.url)),false);
  assert.equal(fs.existsSync(new URL('../public/landing.html',import.meta.url)),false);
});
test('dashboard: real data, all routes, no demo seed',()=>{
  const d=read('app/dashboard/Dashboard.tsx');
  assert.doesNotMatch(d,/demo-agency|Sample Tenant|createTenantStore/);
  for(const s of ['leads','properties','viewings','inbox','team','analytics','settings']) assert.match(d,new RegExp(s));
  assert.match(d,/\/api\/crud\//); assert.match(d,/No sample data is shown/);
});
test('migration 003 markets + RLS preserved',()=>{
  const m=read('supabase/migrations/003_v2_markets.sql');
  assert.match(m,/republic_of_cyprus/); assert.match(m,/northern_cyprus/);
  assert.doesNotMatch(m,/disable row level security/i);
});
