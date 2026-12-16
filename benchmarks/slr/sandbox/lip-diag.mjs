// EXP-2026-602 post-hoc diagnostics (written AFTER the verdict, not part of the pass line): where does the shortfall
// over the lip come from? Same scene as lip.mjs, with the lip's upstream face either a one-cell step (as in lip.mjs) or
// a ramp resolved over 10 m, and the approach depth below the crest varied. q is read in the deep approach (uniform).
//   node benchmarks/slr/sandbox/lip-diag.mjs   -> results/lip-diag-<stamp>.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';
import { reference } from './lip.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export function run({ H, Lc, n, ramp, dz = 0.5, dx = 1, T }) {
  const ny = 3, lake = 12, drop = 4, pool = 10, nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny), man = new Float64Array(nx * ny);
  for (let i = 0; i < nx; i++) { const x = (i + 0.5) * dx; let zz, nn = 0;
    if (x < lake) zz = -dz; else if (x < lake + ramp) zz = -dz + dz * (x - lake) / ramp; else if (x < lake + ramp + Lc) { zz = 0; nn = n; }
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) { z[j * nx + i] = zz; man[j * nx + i] = nn; } }
  const s = new CPUSolver({ nx, ny, dx, z, manning: man, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [0, nx, 2 * nx] });
  s.setDepth((x, y, zz) => (x < lake ? H - zz : 0)); s.setStage(H); s.run(T ?? (Lc > 10 ? 7200 : 3600));
  const ref = reference(H, Lc, n).q, q = s.hu[s.idx(2, 1)];
  return { H, Lc, n, ramp, dz, dx, q, ref, ratio: q / ref, books: s.massBalance().rel };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const out = { written: new Date().toISOString().replace(/[:.]/g, '-'), exp: 'FloodSim/EXP-2026-602 (post hoc)', heads: [], steps: [] };
  for (const H of [0.02, 0.05, 0.1, 0.2]) for (const [Lc, n] of [[3, 0], [3, 0.03], [60, 0.035]]) for (const ramp of [1, 10]) out.heads.push(run({ H, Lc, n, ramp }));
  for (const dz of [0.02, 0.05, 0.1, 0.25, 0.5, 1.0]) for (const [ramp, dx] of [[1, 1], [1, 0.5], [10, 1]]) out.steps.push(run({ H: 0.05, Lc: 3, n: 0, ramp, dz, dx }));
  for (const r of [...out.heads, ...out.steps]) console.log(`H ${r.H} Lc ${r.Lc} n ${r.n} ramp ${r.ramp} dz ${r.dz} dx ${r.dx}: ratio ${r.ratio.toFixed(3)} books ${r.books.toExponential(1)}`);
  const file = path.join(here, 'results', `lip-diag-${out.written}.json`); fs.writeFileSync(file, JSON.stringify(out)); console.log('wrote', path.relative(process.cwd(), file));
}
