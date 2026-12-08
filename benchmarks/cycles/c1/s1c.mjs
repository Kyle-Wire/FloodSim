// Cycle 1 sandbox S1c (CANDIDATE.md A6b): F1b sizes each station by its own drainage area. Answer fixed in A6b before code.
//   node benchmarks/cycles/c1/s1c.mjs
import fs from 'node:fs';
import { accumulation, stationAreas, sectionCarve } from '../../../src/bathymetry.js';

const nx = 120, ny = 600, dx = 1, x0 = 40, S = 0.005, entryKm2 = 100;
const law = (a) => ({ W: 3 * a ** 0.4, D: 0.3 * a ** 0.3 }), Wm = law(entryKm2).W, Dm = law(entryKm2).D;
const Wt = Wm, Dc = 1.5 * Dm, hide = 0.6; // the true main channel matches the law; its lower part hidden under unflattened water
let seed = 20261208; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const bank = (j) => 100 - S * j;
const d0 = [x0 + Wt / 2, 250], d1 = [110, 440]; // side ditch, 2 m × 0.3 m, leaving the main channel's bank
const ditchDist = (i, j) => { const vx = d1[0] - d0[0], vy = d1[1] - d0[1], t = Math.max(0, Math.min(1, ((i - d0[0]) * vx + (j - d0[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(i - d0[0] - t * vx, j - d0[1] - t * vy); };
const z = new Float64Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const u = (i - x0) / (Wt / 2); let g = Math.abs(u) < 1 ? bank(j) - Dc * (1 - u * u) : bank(j) + 0.02 * (Math.abs(i - x0) - Wt / 2);
  if (Math.abs(u) >= 1 && ditchDist(i, j) < 1) g -= 0.3;
  const w = bank(j) - Dc + hide; z[j * nx + i] = (Math.abs(u) < 1 && g < w ? w : g) + (rnd() - 0.5) * 0.04;
}
// the entry: its area at the highest-accumulation cell within 40 m of where the river enters (top edge, on the channel)
const acc0 = accumulation(z, nx, ny); let best = -1;
for (let j = 0; j <= 40; j++) for (let i = 0; i < nx; i++) if (Math.hypot(i - x0, j) <= 40 && (best < 0 || acc0[j * nx + i] > acc0[best])) best = j * nx + i;
const acc = accumulation(z, nx, ny, { inject: [{ k: best, cells: entryKm2 * 1e6 / (dx * dx) }] });
const ways = [[[x0 + 3, 0], [x0 + 3, 300]], [[x0 + 3, 300], [x0 + 3, ny - 1]], [d0, d1]];
const lines = ways.map((p) => { const sa = stationAreas(acc, nx, ny, dx, p); return { pts: sa.pts, Wp: sa.area.map(a => law(a).W), Dp: sa.area.map(a => law(a).D) }; });
const sec = sectionCarve(z, nx, ny, dx, lines, { minW: 2 });
// (a) main stem: carved top width per row
let ok = 0, tot = 0; const widths = [];
for (let j = 50; j <= 550; j++) { let w = 0; for (let i = 0; i < nx; i++) if (Math.abs(i - x0) < Wt && sec.dz[j * nx + i] > 0.05) w++; widths.push(w); tot++; if (w >= 0.6 * Wm) ok++; }
// (b) side ditch beyond 25 m from the junction: carved length across it, every 5 m
const L = Math.hypot(d1[0] - d0[0], d1[1] - d0[1]), tx = (d1[0] - d0[0]) / L, ty = (d1[1] - d0[1]) / L, dw = [];
for (let s = 25; s <= L; s += 5) { let c = 0; for (let q = -15; q <= 15; q += 0.5) { const i = Math.round(d0[0] + tx * s - ty * q), j = Math.round(d0[1] + ty * s + tx * q); if (i >= 0 && j >= 0 && i < nx && j < ny && Math.abs(i - x0) >= Wt && sec.dz[j * nx + i] > 0.05) c += 0.5; } dw.push(c); }
const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
const checks = [
  ['(a) main stem carved width ≥ 0.6 W on ≥ 90 % of rows 50-550, both ways', ok / tot >= 0.9, `${(100 * ok / tot).toFixed(1)} % of rows (W ${Wm.toFixed(1)} m, need ${(0.6 * Wm).toFixed(1)} m; median ${med(widths)} m)`],
  ['(b) side ditch beyond 25 m: median carved width ≤ 0.3 W', med(dw) <= 0.3 * Wm, `${med(dw)} m vs ${(0.3 * Wm).toFixed(1)} m`],
];
console.log('(c) S1b unchanged: run s1b.mjs');
let fail = 0; for (const [n, pass, v] of checks) { if (!pass) fail++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}  ${v}`); }
const out = { case: 'S1c', time: new Date().toISOString(), Wmain: Wm, Dmain: Dm, rowsShare: ok / tot, medianMainWidth: med(widths), ditchMedianWidth: med(dw), lines: sec.lines, pass: !fail };
fs.mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`./results/${out.time.replace(/[:.]/g, '-')}-S1c.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log(fail ? `${fail} FAILED` : 'ALL PASS', JSON.stringify(out));
process.exit(fail ? 1 : 0);
