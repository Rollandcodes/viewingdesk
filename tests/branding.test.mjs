import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

test('ViewingDesk branding is By NorthStay Studio, never NorthStay Tech', () => {
  const sources = [...files('app'), ...files('lib'), ...files('docs')]
    .filter((path) => /\.(tsx?|mjs|md)$/.test(path))
    .map((path) => [path, readFileSync(path, 'utf8')]);
  for (const [path, text] of sources) {
    assert.doesNotMatch(text, /NorthStay Tech/i, `${path} must not use NorthStay Tech branding`);
  }
  const nav = readFileSync('app/_home/Nav.tsx', 'utf8');
  const home = readFileSync('app/page.tsx', 'utf8');
  assert.match(nav, /by NorthStay Studio/);
  assert.match(home, /ViewingDesk is a product of NorthStay Studio/);
});

test('ViewingDesk logo is favicon, apple touch icon and OG image', () => {
  const layout = readFileSync('app/layout.tsx', 'utf8');
  assert.match(layout, /\/favicon\.svg/);
  assert.match(layout, /\/apple-icon/);
  assert.match(layout, /\/opengraph-image/);
  const favicon = readFileSync('public/favicon.svg', 'utf8');
  assert.match(favicon, /#0f1b2d/);
  assert.match(favicon, /#f2b233/);
  assert.match(readFileSync('app/icon.tsx', 'utf8'), /logoIconResponse\(512\)/);
  assert.match(readFileSync('app/apple-icon.tsx', 'utf8'), /logoIconResponse\(180\)/);
});
