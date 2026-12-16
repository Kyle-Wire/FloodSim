// Core EXP-2026-707 A4: sea level's EXP-2026-602 lip boxes (FLD-E6) with and without stepEnergy, CPU. The scene, the
// gradually-varied-flow reference and the verdict are re-written from benchmarks/slr/sandbox/lip.mjs (sea-level branch
// cs2476, not on main): a lake held at stage H (no stageHead, as 602), bed 0.5 m below a flat crest of length Lc and
// Manning n (the only rough cells), a one-cell 1 m step up to it, a 1:2 drop to a pool with a free outfall. q is the
// mean h·u over the crest cells once it changes <= 0.2 % over 10 min (max 3 h).
//   node benchmarks/core/exp707/slr-boxes.mjs   -> results/slr-boxes-<stamp>.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';

const here = path.dirname(fileURLToPath(import.meta.url)), g = 9.81;
export const CRESTS = { S: { Lc: 3, n: 0.03 }, L: { Lc: 60, n: 0.035 } }, TOL = { S: 0.10, L: 0.15 };
export function reference(H, Lc, n) {
  const ideal = Math.sqrt(g) * Math.pow(2 * H / 3, 1.5);
  const energyUp = (q) => {
    const hc = Math.cbrt(q * q / g); let h = hc, x = 0; const dh0 = hc * 1e-5;
    while (x < Lc) {
      const step = Math.max(dh0, h * 1e-4), hm = h + 0.5 * step;
      const Fr2 = q * q / (g * hm ** 3), Sf = n * n * q * q / hm ** (10 / 3), dx = (1 - Fr2) / Sf * step;
      if (x + dx >= Lc) { h += step * (Lc - x) / dx; x = Lc; break; }
      x += dx; h += step; if (h > 10 * H + 1) break;
    }
    return h + q * q / (2 * g * h * h);
  };
  let lo = 0, hi = ideal; for (let it = 0; it < 80; it++) { const m = 0.5 * (lo + hi); if (energyUp(m) > H) hi = m; else lo = m; }
  return 0.5 * (lo + hi);
}
export function runCase({ H, crest, stepEnergy }) {
  const { Lc, n } = CRESTS[crest], dx = 1, ny = 3, lake = 12, ramp = 1, drop = 4, pool = 10, nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny), man = new Float64Array(nx * ny), cr = [];
  for (let i = 0; i < nx; i++) { const x = (i + 0.5) * dx; let zz, nn = 0;
    if (x < lake) zz = -0.5; else if (x < lake + ramp) zz = -0.5 + 0.5 * (x - lake) / ramp; else if (x < lake + ramp + Lc) { zz = 0; nn = n; cr.push(i); }
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) { z[j * nx + i] = zz; man[j * nx + i] = nn; } }
  const s = new CPUSolver({ nx, ny, dx, z, manning: man, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [0, nx, 2 * nx], stepEnergy });
  s.setDepth((x, y, zz) => (x < lake ? H - zz : 0)); s.setStage(H);
  const qNow = () => { let a = 0, m = 0; for (const i of cr) for (let j = 0; j < ny; j++) { a += s.hu[s.idx(i, j)]; m++; } return a / m; };
  const series = []; let steady = false, q = 0, t0 = Date.now();
  for (let T = 120; T <= 3 * 3600; T += 120) { s.run(T); q = qNow(); series.push(q); const k = series.length; if (k >= 6 && Math.abs(q - series[k - 6]) <= 0.002 * Math.abs(q)) { steady = true; break; } }
  const ref = reference(H, Lc, n), books = s.massBalance().rel, ratio = q / ref;
  return { H, crest, stepEnergy, q, ref, ratio, steady, tSteady: series.length * 120, books, pass: steady && Math.abs(ratio - 1) <= TOL[crest] && Math.abs(books) <= 1e-9, wall: (Date.now() - t0) / 1000 };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const rows = [];
  for (const crest of ['S', 'L']) for (const H of [0.02, 0.05, 0.1, 0.2]) for (const se of [false, true]) {
    const r = runCase({ H, crest, stepEnergy: se }); rows.push(r);
    console.log(`${r.pass ? 'PASS' : 'FAIL'} crest ${crest} H ${H} stepEnergy ${se ? 'on ' : 'off'}: ratio ${r.ratio.toFixed(3)} steady ${r.steady} @${r.tSteady}s books ${r.books.toExponential(1)} (${r.wall.toFixed(0)} s)`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-'), dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `slr-boxes-${stamp}.json`); fs.writeFileSync(file, JSON.stringify({ exp: 'FloodSim/EXP-2026-707 A4', written: stamp, engine: `CPUSolver fp64, node ${process.version}`, rows }, null, 1)); console.log('wrote', path.relative(process.cwd(), file));
}
