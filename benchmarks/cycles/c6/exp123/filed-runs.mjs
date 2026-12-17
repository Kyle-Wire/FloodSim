// FloodSim/EXP-2026-123: frames answers of the old and new rules on the filed river runs (records only: reading times, no level).
//   node benchmarks/cycles/c6/exp123/filed-runs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stepWindows } from '../../../../src/steady.js';
import { framesRule, oldFramesRule } from '../frames.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), c5 = path.join(here, '..', '..', 'c5');
const runs = [['EXP-2026-120 Pennypack', 'exp120/01467048'], ['EXP-2026-121 Sicklerville', 'exp121/01410784'], ['EXP-2026-122-r2 Sicklerville (not rescored)', 'exp122/01410784']];
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), t0 = Date.UTC(2000, 0, 1), out = [];
for (const [name, d] of runs) {
  const rt1 = J(path.join(c5, d, 'rt1.json')), g = J(path.join(c5, d, 'gauge_cells.json')).gauges[0];
  const W = stepWindows({ steps: rt1.steps, ramp: Number.isFinite(Number(rt1.ramp)) ? Number(rt1.ramp) : 10 }), ts = g.t.map(t => (t - t0) / 1000);
  const n = framesRule(ts, W), o = oldFramesRule(ts);
  out.push({ run: name, steps: W.length, readings: ts.length, old: o, new: { ok: n.ok, why: n.why, medianSpacingS: n.medianSpacingS, r2: n.r2, gaps: n.gaps } });
  console.log(`${name}: ${ts.length} readings, median ${n.medianSpacingS} s; old ${o.ok ? 'ok' : 'MISSING'} (max ${o.maxGapS} s); new ${n.ok ? 'ok' : 'FAIL ' + n.why.join('; ')}; gaps over 3x: ${n.gaps.map(x => `${x.gapS}s${x.inReadWindow ? ' IN WINDOW' : ''}`).join(', ') || 'none'}`);
}
fs.writeFileSync(path.join(here, 'filed-runs.json'), JSON.stringify(out, null, 1));
