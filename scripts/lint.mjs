// Lightweight lint (no new deps): fail on secrets-in-code patterns + stale claims.
import {readFileSync,readdirSync,statSync} from 'node:fs';import {join} from 'node:path';
const roots=['app','lib'];let bad=[];
function walk(d){for(const f of readdirSync(d)){const p=join(d,f);if(statSync(p).isDirectory())walk(p);else if(/\.(ts|tsx|mjs|js)$/.test(p)){const s=readFileSync(p,'utf8');
 if(/sb_secret_[A-Za-z0-9]|service_role.*eyJ|Demo data stays in browser/.test(s))bad.push(p);
 if(/console\.log\(.*(password|token|secret)/i.test(s))bad.push(p+': secret logging');}}}
roots.forEach(walk);
if(bad.length){console.error('Lint failed:',bad);process.exit(1)}
console.log('Lint ok: no secret patterns or stale privacy claim in app/lib');
