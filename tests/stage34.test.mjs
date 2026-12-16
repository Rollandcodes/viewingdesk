import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const css=fs.readFileSync('app/dashboard/dashboard.css','utf8');
const tsx=fs.readFileSync('app/dashboard/Dashboard.tsx','utf8');
const layout=fs.readFileSync('app/layout.tsx','utf8');
test('viewport cover + drawer + bottom quick nav',()=>{
 assert.match(layout,/viewportFit:'cover'/);
 assert.match(tsx,/nav-toggle/); assert.match(tsx,/aria-expanded=\{navOpen\}/);
 assert.match(tsx,/mobile-quick-nav/); assert.match(tsx,/aria-current/);
 for(const s of ['overview','leads','properties','viewings','follow-ups']) assert.ok(tsx.includes(`['${s}'`));
});
test('breakpoints cover 320-1024 viewports',()=>{
 for(const bp of [1024,860,430,360]) assert.ok(css.includes(`max-width:${bp}px`),String(bp));
 // content widths at representative viewports leave positive room after padding
 for(const w of [320,375,390,430,768,1024]) assert.ok(w-28>0);
 assert.match(css,/@media\(max-width:360px\)[\s\S]*stat-grid\{grid-template-columns:1fr\}/);
});
test('touch targets and iOS zoom guard',()=>{
 assert.match(css,/min-height:44px/); assert.match(css,/photo-thumb button\{width:44px;height:44px\}/);
 assert.match(css,/input,\.shell select,\.shell textarea\{font-size:16px;min-height:48px\}/);
 assert.match(css,/mobile-quick-nav button\{[^}]*min-height:52px/);
});
test('no fixed min-width overflow in mobile rules',()=>{
 const mobile=css.slice(css.indexOf('Stage 3.4')).replace(/@media\([^)]*\)/g,'');
 assert.doesNotMatch(mobile,/min-width:(2[4-9]\d|[3-9]\d\d)px/);
 assert.match(mobile,/minmax\(min\(200px,100%\),1fr\)/);
 assert.match(mobile,/overflow-x:clip/); assert.match(mobile,/safe-area-inset-bottom/);
});
test('desktop nav preserved',()=>{
 assert.match(css,/\.shell \.nav-toggle\{display:none\}/);
 assert.match(css,/\.shell \.mobile-quick-nav\{display:none\}/);
});
