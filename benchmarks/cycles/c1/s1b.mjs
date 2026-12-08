// Cycle 1 sandbox S1b (CANDIDATE.md A6): F1b's section carve on an unflattened creek. Answer fixed in A6 before code.
//   node benchmarks/cycles/c1/s1b.mjs
import fs from 'node:fs';
import { flatWater, carveChannels, sectionCarve } from '../../../src/bathymetry.js';

const nx = 80, ny = 600, dx = 1, x0 = 40, Wt = 28, Dc = 2.4, hide = 0.9, S = 0.005, W = 28, D = 1.6;
let seed = 20261208; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const bank = (j) => 100 - S * j, bed = (i, j) => { const u = (i - x0) / (Wt / 2); return Math.abs(u) < 1 ? bank(j) - Dc * (1 - u * u) : bank(j); };
const z = new Float64Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const g = bed(i, j) + (Math.abs(i - x0) >= Wt / 2 ? 0.02 * Math.max(0, Math.abs(i - x0) - Wt / 2) : 0), w = bank(j) - Dc + hide;
  z[j * nx + i] = (g < w ? w : g) + (rnd() - 0.5) * 0.04; // unflattened: ±2 cm on water and ground alike
}
const line = { pts: [[x0 + 6, 0], [x0 + 6, ny - 1]], W, D };
const sec = sectionCarve(z, nx, ny, dx, [line]);
const seeds = []; for (let j = 0; j < ny; j++) seeds.push(j * nx + x0 + 6);
const water = flatWater(z, nx, ny, seeds), old = carveChannels(z, nx, ny, dx, water, { bankfullAt: () => ({ W, D }) });
const res = { area: [], width: [], deep: [], oldWidth: [] };
for (let j = 100; j < 500; j++) {
  let A = 0, wN = 0, wO = 0, kmax = -1, dmax = 0;
  for (let i = 0; i < nx; i++) {
    const k = j * nx + i, zc = z[k] - Math.max(sec.dz[k], old.dz[k]); // F1b combine: the deeper of the two
    if (Math.abs(i - x0) < Wt / 2) A += Math.max(0, bank(j) - zc) * dx;
    if (sec.dz[k] > 0.05) wN++; if (old.dz[k] > 0.05) wO++;
    if (sec.dz[k] > dmax) { dmax = sec.dz[k]; kmax = i; }
  }
  res.area.push(A); res.width.push(wN * dx); res.deep.push(Math.abs(kmax - x0) * dx); res.oldWidth.push(wO * dx);
}
const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
const target = 2 / 3 * Wt * Dc, A = med(res.area), w = med(res.width), dpos = med(res.deep), ow = med(res.oldWidth);
const checks = [
  ['(a) section area below bankfull within ±10 % of W·D', Math.abs(A / target - 1) <= 0.10, `${A.toFixed(2)} m² vs ${target.toFixed(1)}`],
  ['(b) carved top width ≥ 0.6 W on the median section', w >= 0.6 * W, `${w} m vs ${0.6 * W}`],
  ['(c) deepest carved point within 2 m of the true thalweg', dpos <= 2, `${dpos} m`],
  ['(e) today\'s carve covers < 10 % of the top width (fault reproduced)', ow < 0.1 * Wt, `${ow} m of ${Wt}`],
];
let fail = 0; for (const [n, ok, v] of checks) { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${v}`); }
console.log('(d) switch off = today\'s path: checked by the app guard (steadyTest.bedMask) and npm test');
const lidarA = (() => { let a = 0; const j = 300; for (let i = 0; i < nx; i++) if (Math.abs(i - x0) < Wt / 2) a += Math.max(0, bank(j) - z[j * nx + i]); return a; })();
const out = { case: 'S1b', time: new Date().toISOString(), target, medianArea: A, lidarAreaBefore: lidarA, medianCarvedWidth: w, thalwegOffset: dpos, oldCarvedWidth: ow, meanDc: sec.lines[0]?.meanDc, pass: !fail };
fs.mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`./results/${out.time.replace(/[:.]/g, '-')}-S1b.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log(fail ? `${fail} FAILED` : 'ALL PASS', JSON.stringify(out));
process.exit(fail ? 1 : 0);
