// FloodSim/EXP-2026-120 side task (T0, CPU, coordinator relay 16 Dec): the two EXP-114 runs read again with benchmarks/rating/score.mjs
// at PR 93 42f7324 (Core EXP-2026-709: per-step outletShare and the sideLoss flag). Keeps only setup, steady, and per step
// q, outletShare, steadyLevel/steadyFlow and the sideLoss steps; no model level and no measurement is written or printed.
//   node benchmarks/cycles/c4/exp114/rescan-exp709.mjs
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { score } from '../../../rating/score.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), P = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const RUNS = [['03202750', '2026-12-12_141317'], ['01452000', '2026-12-12_150004']];
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), out = { experiment: 'FloodSim/EXP-2026-120 side task', scorer: 'benchmarks/rating/score.mjs at 42f7324 (Core EXP-2026-709)', made: new Date().toISOString(), sites: [] };
for (const [id, run] of RUNS) {
  const dir = path.join(P, `RT-3 ${id} A peaks`), rd = path.join(dir, 'runs', run);
  const s = score(J(path.join(dir, 'rt1.json')), { gaugeCells: J(path.join(rd, 'gauge_cells.json')), lines: J(path.join(rd, 'lines.json')), summary: J(path.join(rd, 'summary.json')) });
  const e = { id, run, setup: s.setup, steady: s.steady, steps: s.levels.map((l, i) => ({ step: i + 1, q: l.q, qOutlet: l.qOutlet, outletShare: l.outletShare, steadyLevel: l.steadyLevel, steadyFlow: l.steadyFlow })), sideLoss: s.sideLoss };
  out.sites.push(e);
  console.log(`${id} (${run}): setup ${e.setup}; ${e.steady}; ` + e.steps.map(x => `q ${x.q}: outletShare ${x.outletShare}${s.sideLoss.steps.some(y => y.step === x.step) ? ' SIDE LOSS' : ''}`).join('; '));
}
fs.writeFileSync(path.join(here, 'rescan-exp709.json'), JSON.stringify(out, null, 1));
