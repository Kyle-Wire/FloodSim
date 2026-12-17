// Core EXP-2026-713 A2: replay a coupled run's SWMM side alone from its exchange log (Coupler exchangeLog), to see
// whether SWMM by itself loses the water the coupled books miss, or the loss is in the exchange books.
//   node benchmarks/core/exp713/replay.mjs <network.inp> <exchange.json> [coupled swmm_report.rpt] [--start-stage[=dry]] [--tide-from=<outfall>]
import fs from 'node:fs';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const [inpF, xF, rptF] = process.argv.slice(2).filter(a => !a.startsWith('--')), START = process.argv.some(a => a.startsWith('--start-stage')), DRY = process.argv.includes('--start-stage=dry'), TIDE = process.argv.find(a => a.startsWith('--tide-from='))?.slice(12); // Core EXP-2026-708 A8: =dry starts flap-gated outfalls at their invert; --tide-from=<outfall> puts that outfall's logged stage (max with invert) on every outfall instead of the logged stages (no held rule)
const inp = fs.readFileSync(inpF, 'utf8'), X = JSON.parse(fs.readFileSync(xF, 'utf8')), N = X.nodes.length;
const s = await loadSWMM(), r0 = X.rows[0];
const sec = n => (inp.split('[' + n + ']')[1] ?? '').split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.trim().split(/\s+/));
const OF = Object.fromEntries(sec('OUTFALLS').map(a => [a[0], { invert: +a[1], gated: a.at(-1) === 'YES' }])), kT = TIDE ? X.outfalls.indexOf(TIDE) : -1;
if (TIDE && kT < 0) throw new Error('replay: no outfall ' + TIDE);
const stageOf = (row, k) => { const n = X.outfalls[k], z = kT >= 0 ? row[1 + N + kT] : row[1 + N + k]; return z == null ? null : kT >= 0 && OF[n] ? Math.max(z, OF[n].invert) : z; };
s.open(inp, START ? { outfallStages: X.outfalls.map((n, k) => [n, DRY && OF[n]?.gated ? OF[n].invert : stageOf(r0, k)]).filter(([, z]) => z != null) } : {});
const ni = X.nodes.map(n => s.index('NODE', n)), oi = X.outfalls.map(n => s.index('NODE', n)); // after open: no model, no index
let prev = new Float64Array(N), tPrev = 0, asked = 0;
for (const row of X.rows) {
  const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue;
  for (let i = 0; i < N; i++) { const v = row[1 + i] - prev[i]; if (ni[i] >= 0 && (v !== 0 || prev[i] !== 0)) { s.setLatFlow(ni[i], v / dt); asked += v; } prev[i] = row[1 + i]; }
  oi.forEach((j, k) => { const z = stageOf(row, k); if (j >= 0 && z != null) s.setOutfallStage(j, z); });
  s.stepTo(t); tPrev = t;
}
const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft), out = { replay: c, lateralNetM3: +asked.toFixed(1), rows: X.rows.length, every: X.every };
if (rptF) out.coupled = SWMM.continuity(fs.readFileSync(rptF, 'utf8'));
console.log(JSON.stringify(out, null, 1));
