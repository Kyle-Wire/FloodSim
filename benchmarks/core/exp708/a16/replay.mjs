// Core EXP-2026-708 A16 (c): V4 exchange-log replay (SWMM alone, vendored wasm) on an .inp, books read with nodePct;
// prints a JSON line then t, J0 head, O1 head, stage, gate-link flow, forward m3 every 300 s (as a8/k5-trace.mjs).
//   node replay.mjs <case.inp> <exchange.json[.gz]> [gate link]
import fs from 'node:fs'; import zlib from 'node:zlib';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const [inpF, xF, glink = 'O1_g'] = process.argv.slice(2);
const raw = fs.readFileSync(xF), X = JSON.parse((xF.endsWith('.gz') ? zlib.gunzipSync(raw) : raw).toString()), N = X.nodes.length;
const s = await loadSWMM(); s.open(fs.readFileSync(inpF, 'utf8'));
const ni = X.nodes.map(n => s.index('NODE', n)), oi = X.outfalls.map(n => s.index('NODE', n)), j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), lk = s.index('LINK', glink);
let prev = new Float64Array(N), tPrev = 0, fwd = 0, asked = 0; const tr = [];
for (const row of X.rows) {
  const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue;
  for (let i = 0; i < N; i++) { const v = row[1 + i] - prev[i]; if (ni[i] >= 0) { s.setLatFlow(ni[i], v / dt); asked += v; } prev[i] = row[1 + i]; }
  oi.forEach((j, k) => { const z = row[1 + N + k]; if (j >= 0 && z != null) s.setOutfallStage(j, z); });
  s.stepTo(t); const f = lk >= 0 ? s.link('FLOW', lk) : 0; if (f > 0) fwd += f * dt; tPrev = t;
  if (t % 300 < dt) tr.push([t, +s.node('HEAD', j0).toFixed(3), +s.node('HEAD', o1).toFixed(3), row[1 + N], +f.toFixed(4), +fwd.toFixed(2)]);
}
const c = SWMM.continuity(s.finish(), s.shaft);
console.log(JSON.stringify({ rawPct: c.errorPct, bookedPct: c.bookedPct, nodePct: c.nodePct, fwdM3: +fwd.toFixed(2), askedM3: +asked.toFixed(1) }));
for (const r of tr) console.log(r.join('\t'));
