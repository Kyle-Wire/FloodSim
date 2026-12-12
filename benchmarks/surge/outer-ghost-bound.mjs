// EXP-2026-405 (T2, CPU): how much does the GPU's outer stage ghost differ from the CPU's?
// On a side that mirrors (a wall side, or an outflow side whose edge cell moves inward) the GPU kernel (primAt) gives the
// OUTER stage ghost the velocity of the SECOND interior cell (the mirror partner), the CPU gives every stage ghost the
// edge cell's. This script copies the GPU rule into the CPU solver (fp64, nothing else changed) and compares it with
// the CPU rule on the stageHead sandbox cases, with the switch off and on. Pass line in
// experiments/proposed/EXP-2026-405-stagehead-outer-ghost.md, written before this ran.
import { CPUSolver } from '../../src/solver-cpu.js';
import { throughFlow, closedBasin } from './stage-head-sandbox.mjs';

let GPU_RULE = false;
const orig = CPUSolver.prototype._fillGhost;
CPUSolver.prototype._fillGhost = function (h, hu, hv) {
  orig.call(this, h, hu, hv);
  if (!GPU_RULE) return;
  const NX = this.NX, hdry = this.hdry ?? 1e-5;
  for (const [c, s, ax, ay] of this.stageGhosts) {
    const step = ax + ay * NX; if (Math.abs(c - s) !== 2 * Math.abs(step)) continue; // outer ghost only (GH = 2)
    const side = ax === 1 ? 'west' : ax === -1 ? 'east' : ay === 1 ? 'south' : 'north', bc = this.bc?.[side] ?? 'wall';
    const inward = (hu[s] * ax + hv[s] * ay) > 0, mirror = bc === 'wall' || (bc === 'outflow' && inward);
    if (!mirror) continue;
    const s2 = s + step, z = this.z; let hs = this.stage - z[c]; if (!(hs > hdry)) continue;
    const u = h[s2] > hdry ? hu[s2] / h[s2] : 0, v = h[s2] > hdry ? hv[s2] / h[s2] : 0;
    if (this.stageHead) { const un = u * ax + v * ay; if (un > 0) hs -= Math.min(un * un / (2 * this.g), hs / 3); }
    h[c] = hs; hu[c] = hs * u; hv[c] = hs * v;
  }
};
const rows = [];
for (const on of [false, true]) {
  for (const L of [0.5, 1, 2]) {
    GPU_RULE = false; const a = throughFlow(L, on); GPU_RULE = true; const b = throughFlow(L, on);
    rows.push({ case: `through-flow L=${L}`, stageHead: on, cpuEdge: a.edgeLevel, gpuRuleEdge: b.edgeLevel, dEdge: b.edgeLevel - a.edgeLevel, cpuStag: a.stagnation, gpuRuleStag: b.stagnation, dStag: b.stagnation - a.stagnation, speed: a.edgeSpeed });
  }
  GPU_RULE = false; const a = closedBasin(on); GPU_RULE = true; const b = closedBasin(on);
  rows.push({ case: 'closed basin', stageHead: on, cpuPeak: a.basinPeak, gpuRulePeak: b.basinPeak, dPeak: b.basinPeak - a.basinPeak });
}
GPU_RULE = false;
const f = (o) => JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v);
for (const r of rows) console.log(f(r));
const fs = await import('node:fs');
fs.mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('./results/outer-ghost-bound.json', import.meta.url), JSON.stringify(rows, null, 1));
