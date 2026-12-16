// Core EXP-2026-707 (FLD-E6): shallow overflow from a deep slow approach over a bed step onto a crest, CPU solver, with
// and without stepEnergy. Scene after sea level's benchmarks/slr/sandbox/lip-diag.mjs (EXP-2026-602): a lake held at
// stage H above a frictionless 3 m crest at z = 0, the lake bed dz below the crest, a step (ramp 1 m) or a ramp (10 m),
// then a drop to a pool. q is read in the lake (uniform) and compared with the ideal broad-crested weir from rest,
// q = sqrt(g) (2H/3)^1.5. Usage: node benchmarks/core/exp707/step-weir.mjs [--quick]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';

const g = 9.81, here = path.dirname(fileURLToPath(import.meta.url));
export function run({ H, dz, ramp = 1, dx = 1, Lc = 3, stepEnergy = false, T = 3600, extra = {} }) {
  const ny = 3, lake = 12, drop = 4, pool = 10, nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny);
  for (let i = 0; i < nx; i++) { const x = (i + 0.5) * dx; let zz;
    if (x < lake) zz = -dz; else if (x < lake + ramp) zz = -dz + dz * (x - lake) / ramp; else if (x < lake + ramp + Lc) zz = 0;
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) z[j * nx + i] = zz; }
  const s = new CPUSolver({ nx, ny, dx, z, manning: 0, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [0, nx, 2 * nx], stepEnergy, ...extra });
  s.setDepth((x, y, zz) => (x < lake ? H - zz : 0)); s.setStage(H); s.run(T);
  const ref = Math.sqrt(g) * (2 * H / 3) ** 1.5, q = s.hu[s.idx(2, 1)], refE = weirTotalHead(H, dz);
  // A2: the head the model carries mid-lake (x = 6 m), eta + u^2/2g above the crest, and the weir on that head
  const m = s.idx(Math.round(6 / dx - 0.5), 1), hm = s.h[m], um = hm > 0 ? s.hu[m] / hm : 0, Em = hm + z[m] + um * um / (2 * g), refM = Math.sqrt(g) * (2 * Em / 3) ** 1.5;
  return { H, dz, ramp, dx, stepEnergy, q, ref, ratio: q / ref, refE, ratioE: q / refE, headMid: Em, ratioMid: q / refM, books: s.massBalance().rel, ...(extra.stageHead ? { stageHead: true } : {}) };
}
// A1 (16 Dec 2026): the ideal broad-crested weir on the TOTAL head at the held stage, the lake's approach velocity head
// included: q solves q = sqrt(g) (2E/3)^1.5, E = H + q^2 / (2 g (H + dz)^2). Depends on H and dz only, not on the model.
export function weirTotalHead(H, dz) {
  let q = Math.sqrt(g) * (2 * H / 3) ** 1.5;
  for (let k = 0; k < 200; k++) { const E = H + q * q / (2 * g * (H + dz) ** 2), q2 = Math.sqrt(g) * (2 * E / 3) ** 1.5; if (Math.abs(q2 - q) < 1e-15) { q = q2; break; } q = q2; }
  return q;
}
// water at rest over steps stays at rest (well-balanced) with stepEnergy on
export function atRest() {
  const nx = 20, ny = 3, z = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = [0, 0.3, -0.2, 0.5, 0.1][i % 5];
  const s = new CPUSolver({ nx, ny, dx: 1, z, manning: 0.03, stepEnergy: true });
  s.setDepth((x, y, zz) => Math.max(0, 0.4 - zz)); s.run(600);
  let m = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) m = Math.max(m, Math.abs(s.hu[s.idx(i, j)]));
  return m;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const quick = process.argv.includes('--quick'), held = process.argv.includes('--heldout'), rows = [];
  const a1 = process.argv.includes('--a1'), a2 = process.argv.includes('--a2');
  if (a2) { // EXP-2026-707 A2: the same 36 cases with stageHead (the boundary a reservoir at rest), scored against q0
    const ex = { extra: { stageHead: true } };
    for (const H of [0.02, 0.1, 0.2]) for (const dz of [0.1, 0.5, 2.0]) for (const ramp of [1, 10]) for (const se of [false, true]) rows.push({ ...run({ H, dz, ramp, dx: 1, stepEnergy: se, ...ex }), set: 'spent' });
    for (const H of [0.05, 0.1, 0.3]) for (const k of [0.25, 0.5, 0.75]) for (const ramp of [1, 10]) for (const se of [false, true]) rows.push({ ...run({ H, dz: +(k * H).toFixed(6), ramp, dx: 1, stepEnergy: se, ...ex }), set: 'a1' });
  } else if (a1) { // EXP-2026-707 A1: the 18 spent held-out cases rescored, plus 18 new ones with dz/H < 1 (written before the rerun)
    for (const H of [0.02, 0.1, 0.2]) for (const dz of [0.1, 0.5, 2.0]) for (const ramp of [1, 10]) for (const se of [false, true]) rows.push({ ...run({ H, dz, ramp, dx: 1, stepEnergy: se }), set: 'spent' });
    for (const H of [0.05, 0.1, 0.3]) for (const k of [0.25, 0.5, 0.75]) for (const ramp of [1, 10]) for (const se of [false, true]) rows.push({ ...run({ H, dz: +(k * H).toFixed(6), ramp, dx: 1, stepEnergy: se }), set: 'new' });
  } else if (held) { // EXP-2026-707 verdict cases (not seen while building)
    for (const H of [0.02, 0.1, 0.2]) for (const dz of [0.1, 0.5, 2.0]) for (const ramp of [1, 10]) for (const se of [false, true]) rows.push(run({ H, dz, ramp, dx: 1, stepEnergy: se }));
  } else {
  const dzs = quick ? [0.05, 0.25, 1.0] : [0.02, 0.05, 0.1, 0.25, 0.5, 1.0];
  for (const dz of dzs) for (const [ramp, dx] of [[1, 1], [1, 0.5], [10, 1]]) for (const se of [false, true]) rows.push(run({ H: 0.05, dz, ramp, dx, stepEnergy: se }));
  }
  for (const r of rows) console.log(`H ${r.H} dz ${r.dz} (dz/H ${(r.dz / r.H).toFixed(2)}) ramp ${r.ramp} dx ${r.dx} stepEnergy ${r.stepEnergy ? 'on ' : 'off'}: ratio ${r.ratio.toFixed(3)} total-head ratio ${r.ratioE.toFixed(3)} mid-lake head ${(r.headMid / r.H).toFixed(4)} H, ratio on it ${r.ratioMid.toFixed(3)} books ${r.books.toExponential(1)}${r.set ? ' ' + r.set : ''}`);
  const rest = atRest(); console.log(`at rest over steps, stepEnergy on: max |hu| ${rest.toExponential(2)}`);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  fs.mkdirSync(path.join(here, 'results'), { recursive: true });
  fs.writeFileSync(path.join(here, 'results', `step-weir-${stamp}${a2 ? '-a2' : a1 ? '-a1' : held ? '-heldout' : quick ? '-quick' : ''}.json`), JSON.stringify({ exp: 'FloodSim/EXP-2026-707', rows, atRest: rest }, null, 1));
}
