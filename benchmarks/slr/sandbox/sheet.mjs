// EXP-2026-607 (experiments/proposed/EXP-2026-607-flat-sheet-front.md): wet front of a sheet fed at a held depth h0 across
// a horizontal Manning strip, on the CPU reference solver. Compare with refs/zeroinertia.mjs (independent, no src/ import).
//   node benchmarks/slr/sandbox/sheet.mjs [--h0 0.09] [--n 0.035] [--L 800] [--ny 3] [--thin] [--relief 0.02] [--hours 2]
// --relief a: planted micro-relief, uniform +-a per 1 m cell (seeded), reported not judged (use --ny 20).
import { CPUSolver } from '../../../src/solver-cpu.js';
const a = process.argv.slice(2), o = (k, d) => (a.includes('--' + k) ? +a[a.indexOf('--' + k) + 1] : d);
const h0 = o('h0', 0.09), nMan = o('n', 0.035), nx = o('L', 800) + 1, ny = o('ny', 3), relief = o('relief', 0), thin = a.includes('--thin'), wet = 0.01;
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
const z = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) z[j * nx + i] = relief ? (2 * rnd() - 1) * relief : 0;
const s = new CPUSolver({ nx, ny, dx: 1, z, manning: nMan, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, implicitFriction: thin, stepFlux: thin });
const res = []; for (let j = 0; j < ny; j++) res.push(s.idx(0, j));
s.setDepth(() => 0); for (const c of res) s.h[c] = h0;
const front = () => { // farthest column whose mean depth > wet, distance from the reservoir column's east face (m), interpolated
  const m = (i) => { let v = 0; for (let j = 0; j < ny; j++) v += s.h[s.idx(i, j)]; return v / ny; };
  for (let i = nx - 1; i >= 1; i--) { const hi = m(i); if (hi > wet) { const hn = i + 1 < nx ? m(i + 1) : 0; return i - 0.5 + (hi - wet) / Math.max(1e-12, hi - hn); } } return 0; };
const t0 = Date.now();
for (const T of [60, 300, 600, 1800, 3600, 7200].filter((t) => t <= o('hours', 2) * 3600)) {
  while (s.t < T - 1e-9) { s.step(T - s.t); for (const c of res) s.h[c] = h0; }
  let V = 0; for (let i = 1; i < nx; i++) for (let j = 0; j < ny; j++) V += s.h[s.idx(i, j)];
  const r = { t: T, front: +front().toFixed(3), volPerWidth: +(V / ny).toFixed(4), wall: (Date.now() - t0) / 1000 };
  console.log(JSON.stringify(r));
}
console.log(JSON.stringify({ solver: 'CPUSolver fp64', h0, n: nMan, ny, relief, thin }));
