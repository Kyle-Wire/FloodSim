// Core EXP-2026-718: K5's pipe with no gate (dead-end junction J1, no outfall link), driven by V1's logged J0 inflow
// (EXP-708 A9 run, exchange log every 2 s), on the vendored SWMM build. Do SWMM's books close after shaft water?
//   node run718.mjs [swmm.mjs]  -> JSON lines, one per case
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url)), wasm = process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])).href : undefined;
const base = fs.readFileSync(path.join(here, 'v1-K5-local.inp'), 'utf8'), X = JSON.parse(fs.readFileSync(path.join(here, 'v1-K5-local.exchange.json'), 'utf8'));
const deadEnd = (inp) => inp
  .replace(/^O1 .*$/m, 'OX               -5.000     FREE                        NO')
  .replace(/^(J0 .*)$/m, '$1\nJ1               -0.600     30.000     0          0          0')
  .replace(/^(C0\s+J0\s+)O1/m, '$1J1')
  .replace(/^O1(\s+61\.00 75\.00)$/m, 'J1$1\nOX               90.00 75.00');
const opt = (inp, k, v) => inp.replace(new RegExp(`^${k} .*$`, 'm'), `${k} ${v}`);
const j = X.nodes.indexOf('J0');
const CASES = { base: [(i) => i, Infinity], minsurf01: [(i) => opt(i, 'MIN_SURFAREA', 0.1), Infinity], extran: [(i) => opt(i, 'SURCHARGE_METHOD', 'EXTRAN'), Infinity], below8: [(i) => i, 8] };
for (const [name, [edit, cap]] of Object.entries(CASES)) {
  const s = await loadSWMM(wasm); s.open(edit(deadEnd(base)));
  const j0 = s.index('NODE', 'J0'), j1 = s.index('NODE', 'J1'); let prev = 0, tPrev = 0, asked = 0; const tr = [];
  for (const row of X.rows) {
    const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue;
    let v = row[1 + j] - prev; prev = row[1 + j]; if (asked + v > cap) v = Math.max(0, cap - asked); asked += v;
    s.setLatFlow(j0, v / dt); s.stepTo(t); tPrev = t;
    if (t % 600 < dt) tr.push([t, +s.node('HEAD', j0).toFixed(3), +s.node('HEAD', j1).toFixed(3), +asked.toFixed(2)]);
  }
  const c = SWMM.continuity(s.finish(), s.shaft);
  console.log(JSON.stringify({ case: name, askedM3: +asked.toFixed(2), raw: c.errorPct, shaft: c.correctedPct, shaftStartM3: c.shaftStartM3, shaftEndM3: c.shaftEndM3, inflowML: c.externalInflow, finalStoredML: c.finalStored, trace: tr }));
}
