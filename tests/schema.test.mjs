import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {CRUD_RESOURCES} from '../lib/domain.mjs';

// Regression test for "column follow_ups.created_at does not exist":
// the CRUD list route orders by created_at, so every CRUD table must have that column in the migrations.
const sql = readdirSync(new URL('../supabase/migrations/', import.meta.url)).sort()
  .map(f => readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8')).join('\n');

function hasCreatedAt(table) {
  const create = new RegExp('create table(?: if not exists)? ' + table + '\\s*\\(([\\s\\S]*?)\\);', 'i').exec(sql);
  const inCreate = create && /\bcreated_at\b/.test(create[1]);
  const added = new RegExp('alter table ' + table + ' add column(?: if not exists)? created_at', 'i').test(sql);
  return Boolean(inCreate || added);
}

test('every CRUD resource table has created_at in the migrations', () => {
  for (const [name, cfg] of Object.entries(CRUD_RESOURCES)) {
    assert.ok(hasCreatedAt(cfg.table), `${name} (${cfg.table}) is ordered by created_at but has no such column`);
  }
});
