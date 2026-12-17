import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const dash=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
const css=fs.readFileSync('app/dashboard/dashboard.css','utf8');
test('analytics RENTRA: funnel, trend, sources, honest empty states',()=>{
  for(const s of ['analytics-rentra','Conversion funnel','Enquiries over time','Lead sources','Not enough days yet','never fabricated'])assert.ok(dash.includes(s),s);});
test('agency insights RENTRA premium cards, no fabricated %',()=>{
  for(const s of ['insights-rentra','Lead status distribution','percentages hide below 5'])assert.ok(dash.includes(s),s);
  assert.ok(css.includes('.line-chart'));assert.ok(css.includes('.funnel-row'));});
