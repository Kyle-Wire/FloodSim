// EXP-2026-605 (experiments/proposed/EXP-2026-605-hollow-fill-cpu.md): does the real LaPlace hollow (3DEP 1 m, the
// EXP-2026-603 crop) fill behind a rim held at 1.91 m on the CPU reference solver, with and without infiltration?
// Written after the proposal, before any run. Terrain: benchmarks/slr/results/lip-profile-crop.npz, exported to JSON by
// lip_crop_export.py (z, hollow, lake_before; 1 m cells, row 0 = north).
//   node benchmarks/slr/sandbox/hollow.mjs --case A|B [--hours 12] [--n 0.035] [--infil-mmh 1.8] [--thin]
// --thin (EXP-2026-606, added before that run): F26 thinFilm = implicitFriction + stepFlux on the CPU solver; default off.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';

const here = path.dirname(fileURLToPath(import.meta.url)), LAKE = 1.91;
const args = process.argv.slice(2), opt = (k, d) => (args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : d);
const kase = opt('case', 'A'), hours = +opt('hours', 12), nMan = +opt('n', 0.035), mmh = kase === 'B' ? +opt('infil-mmh', 1.8) : 0;
const thin = args.includes('--thin');
const T = JSON.parse(fs.readFileSync(path.join(here, '../results/lip-profile-crop.json')));
const ny = T.ny, nx = T.nx; // the solver's j runs south->north: flip rows
const z = new Float64Array(nx * ny), hollow = new Uint8Array(nx * ny), held = new Uint8Array(nx * ny);
for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) { const k = (ny - 1 - r) * nx + c, q = r * nx + c; z[k] = T.z[q] > 50 ? 5 : T.z[q]; hollow[k] = T.hollow[q]; held[k] = T.lake[q]; }
// speed (added after a 10 min timing try that did not finish in 10 min of wall time, before any result was read): keep
// only the hollow and the held cells within RING cells of it; everything else is a wall (mask 0)
const RING = +opt('ring', 3), mask = new Uint8Array(nx * ny);
{ const d0 = new Int32Array(nx * ny).fill(-1), qq = []; for (let k = 0; k < nx * ny; k++) if (hollow[k]) { d0[k] = 0; qq.push(k); mask[k] = 1; }
  for (let h = 0; h < qq.length; h++) { const k = qq[h], i = k % nx, j = (k / nx) | 0; if (d0[k] >= RING) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = i + a, j2 = j + b, k2 = j2 * nx + i2; if (i2 >= 0 && j2 >= 0 && i2 < nx && j2 < ny && d0[k2] < 0 && held[k2]) { d0[k2] = d0[k] + 1; mask[k2] = 1; qq.push(k2); } } } }
for (let k = 0; k < nx * ny; k++) if (!mask[k]) held[k] = 0;
const s = new CPUSolver({ nx, ny, dx: 1, z, manning: nMan, mask, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, implicitFriction: thin, stepFlux: thin });
if (mmh > 0) for (let k = 0; k < nx * ny; k++) s.infil[s.idx(k % nx, (k / nx) | 0)] = mmh / 1000 / 3600;
const heldC = [], hollowC = []; for (let k = 0; k < nx * ny; k++) { const c = s.idx(k % nx, (k / nx) | 0); if (held[k]) heldC.push([c, Math.max(0, LAKE - z[k])]); if (hollow[k]) hollowC.push([c, k]); }
s.setDepth((x, y, zz) => 0); for (const [c, d] of heldC) s.h[c] = d; s.vol.initial = s.volume();
let still = 0; for (const [, k] of hollowC) still += Math.max(0, LAKE - z[k]);
// distance behind the rim (cells, 4-neighbour BFS from hollow cells touching held cells)
const dist = new Int32Array(nx * ny).fill(-1), q = [];
for (const [, k] of hollowC) { const i = k % nx, j = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = i + a, j2 = j + b; if (i2 >= 0 && j2 >= 0 && i2 < nx && j2 < ny && held[j2 * nx + i2]) { dist[k] = 0; q.push(k); break; } } }
for (let h = 0; h < q.length; h++) { const k = q[h], i = k % nx, j = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = i + a, j2 = j + b, k2 = j2 * nx + i2; if (i2 >= 0 && j2 >= 0 && i2 < nx && j2 < ny && hollow[k2] && dist[k2] < 0) { dist[k2] = dist[k] + 1; q.push(k2); } } }
const bands = [[0, 2], [2, 5], [5, 10], [10, 20], [20, 30], [30, 60], [60, 1e9]];
let injected = 0; const t0 = Date.now(), series = [];
const sample = () => {
  let V = 0, wet = bands.map(() => [0, 0]);
  for (const [c, k] of hollowC) { V += s.h[c]; const b = bands.findIndex(([a, e]) => dist[k] >= a && dist[k] < e); if (b >= 0) { wet[b][1]++; if (s.h[c] > 0.01) wet[b][0]++; } }
  const mb = s.massBalance(), rel = (mb.volume - (mb.expected + injected)) / Math.max(1, mb.volume);
  const row = { t: Math.round(s.t), hollowV: V, frac: V / still, wetByBand: wet.map(([w, n]) => (n ? +(w / n).toFixed(3) : null)), injected, infil: s.vol.infil, books: rel, wall: (Date.now() - t0) / 1000 };
  series.push(row); console.log(`t ${(row.t / 3600).toFixed(2)} h  hollow ${V.toFixed(0)} m3 (${(100 * row.frac).toFixed(1)} % of ${still.toFixed(0)})  wet by band ${row.wetByBand.join(' ')}  infil ${row.infil.toFixed(0)}  books ${rel.toExponential(1)}  ${row.wall.toFixed(0)} s`);
};
sample();
const every = +opt('every', 1800);
for (let Tt = every; Tt <= hours * 3600 + 1e-6; Tt += every) {
  while (s.t < Tt - 1e-9) { s.step(Tt - s.t); for (const [c, d] of heldC) { injected += d - s.h[c]; s.h[c] = d; } }
  sample();
}
const out = { exp: thin ? 'FloodSim/EXP-2026-606' : 'FloodSim/EXP-2026-605', case: kase, thin, n: nMan, infilMmH: mmh, still, bands, series, engine: `CPUSolver fp64, node ${process.version}` };
const file = path.join(here, 'results', `hollow-${kase}${thin ? '-thin' : ''}-n${nMan}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify(out)); console.log('wrote', path.relative(process.cwd(), file));
