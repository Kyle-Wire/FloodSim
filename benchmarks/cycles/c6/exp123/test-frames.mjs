// FloodSim/EXP-2026-123 T1: planted series for the read-window frames rule (../frames.mjs). No run data, no level.
//   node benchmarks/cycles/c6/exp123/test-frames.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { framesRule, oldFramesRule } from '../frames.mjs';

// Two steps like EXP-122-r2's schedule: step 1 ends at 18000 s, step 2 at 72000 s (rt1 steps; windows only need t1).
const W = [{ t1: 18000 }, { t1: 72000 }], dt = 90;
const clean = () => { const t = [300]; while (t.at(-1) + dt <= 72000) t.push(t.at(-1) + dt); return t; };
const cut = (t, a, b) => t.filter(x => x <= a || x >= b);           // remove readings strictly inside (a, b): one hole a -> b
const at = (t, x) => t.reduce((p, q) => (Math.abs(q - x) < Math.abs(p - x) ? q : p));
const cases = [];
const add = (name, ts, expect, kind) => { const n = framesRule(ts, W), o = oldFramesRule(ts); cases.push({ name, kind, expect, got: n.ok, old: o.ok, hit: n.ok === expect, why: n.why, gaps: n.gaps }); };
const c = clean();
add('clean 90 s series', c, true, 'control');
{ let t = c; for (const x of [32500, 43260, 63120]) { const a = at(t, x); t = cut(t, a, a + 540); } add('three 540 s gaps mid-hold, none in a window (EXP-122-r2 shape)', t, true, 'control'); }
{ const a = at(c, 71000); add('540 s gap inside step 2 read window', cut(c, a, a + 540), false, 'spoiling'); }
{ const a = at(c, 17000); add('540 s gap inside step 1 20 min window (before the 10 min read)', cut(c, a, a + 540), false, 'spoiling'); }
// (as first written this case removed only one reading, so it planted nothing; fixed 16 Dec, rule unchanged: 4 readings 150 s apart; second fix: the reading at 71400 s sits on the window edge, which the scorer counts, so it is dropped too)
add('< 5 readings in step 2 last 10 min (4, 150 s apart)', [...c.filter(x => x < 71400), 71550, 71700, 71850, 72000], false, 'spoiling');
{ const a = at(c, 40000); add('2000 s hole mid-hold', cut(c, a, a + 2000), false, 'spoiling'); }
{ let t = c; // (as first written: 32 gaps of 360 s = 4.0 % missing, under the cap, so it planted nothing; fixed 16 Dec to 600 s gaps, rule unchanged)
for (let x = 20000; x < 68000; x += 1500) { const a = at(t, x); t = cut(t, a, a + 600); } add('many 600 s gaps adding to > 5 % missing time', t, false, 'spoiling'); }
add('9 readings only', c.slice(0, 9), false, 'spoiling');
// window equivalence: a gap of every size from 3 x m + 1 s to 1800 s anywhere in a read window fails both rules
let looser = 0, tried = 0;
for (const w of W) for (let off = 1200; off >= 60; off -= 90) for (const g of [271, 400, 900, 1500]) {
  const a = at(c, w.t1 - off); if (a + g > w.t1) continue; const t = cut(c, a, a + g); tried++;
  if (!oldFramesRule(t).ok && framesRule(t, W).ok) looser++; }
const out = { experiment: 'FloodSim/EXP-2026-123', cases: cases.map(({ gaps, ...r }) => r), equivalence: { tried, newPassesWhereOldFails: looser, ok: looser === 0 } };
out.pass = cases.every(r => r.hit) && looser === 0;
const dir = path.dirname(fileURLToPath(import.meta.url));
fs.writeFileSync(path.join(dir, 'planted.json'), JSON.stringify(out, null, 1));
for (const r of cases) console.log(`${r.hit ? 'ok  ' : 'MISS'} ${r.kind.padEnd(8)} new ${r.got ? 'pass' : 'fail'} (want ${r.expect ? 'pass' : 'fail'}), old ${r.old ? 'pass' : 'fail'}  ${r.name}`);
console.log(`window equivalence: ${tried} gaps in read windows, new rule looser than old on ${looser}`);
console.log(out.pass ? 'EXP-2026-123 planted: PASS' : 'EXP-2026-123 planted: FAIL');
process.exit(out.pass ? 0 : 1);
