// Core EXP-2026-708 A8 post hoc: replay a sandbox K run's SWMM side (Coupler exchangeLog) on a given wasm and trace the
// gated outfall: J0 head, O1 head, the stage given, C0 flow, cumulative forward/back through C0.
//   node k5-trace.mjs <swmm.mjs> <case.inp> <case.exchange.json>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const [w, inpF, xF] = process.argv.slice(2), X = JSON.parse(fs.readFileSync(xF, 'utf8')), N = X.nodes.length;
const s = await loadSWMM(pathToFileURL(path.resolve(w)).href); s.open(fs.readFileSync(inpF, 'utf8'));
const ni = X.nodes.map(n => s.index('NODE', n)), oi = X.outfalls.map(n => s.index('NODE', n)), j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', process.env.ONODE || 'O1'), lk = s.index('LINK', process.env.GLINK || 'C0');
let prev = new Float64Array(N), tPrev = 0, fwd = 0, back = 0, asked = 0; const tr = [];
for (const row of X.rows) {
  const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue;
  for (let i = 0; i < N; i++) { const v = row[1 + i] - prev[i]; if (ni[i] >= 0) { s.setLatFlow(ni[i], v / dt); asked += v; } prev[i] = row[1 + i]; }
  oi.forEach((j, k) => { const z = row[1 + N + k]; if (j >= 0 && z != null) s.setOutfallStage(j, z); });
  while (s.time?.() < t || false) s.stride(1);
  s.stepTo(t); const f = s.link('FLOW', lk); if (f > 0) fwd += f * dt; else back -= f * dt; tPrev = t;
  if (t % 300 < dt) tr.push([t, +s.node('HEAD', j0).toFixed(3), +s.node('HEAD', o1).toFixed(3), row[1 + N], +f.toFixed(4), +fwd.toFixed(2), +asked.toFixed(1)]);
}
const c = SWMM.continuity(s.finish());
console.log(JSON.stringify({ errorPct: c.errorPct, inflow: c.externalInflow, outflow: c.externalOutflow, fwdM3: +fwd.toFixed(2), backM3: +back.toFixed(2), askedM3: +asked.toFixed(1) }));
for (const r of tr) console.log(r.join('\t'));
