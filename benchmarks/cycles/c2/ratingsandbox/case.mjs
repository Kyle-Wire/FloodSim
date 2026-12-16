// P10 step 5 rating-slope sandbox. See CASE.md. Usage: node case.mjs [--quick] [--wall] > out.json
import { CPUSolver } from '../../../../src/solver-cpu.js';
const quick = process.argv.includes('--quick'), wall = process.argv.includes('--wall');
const HB = 1.5, Z = 2, WF = 20, NCH = 0.035, dx = 1, L = 200;
// cross-section: ground height above channel bed at lateral offset y from centre (m)
function section(b) {
  const half = b / 2 + Z * HB + WF, ny = Math.ceil(2 * (half + 2 * dx) / dx), y0 = -ny * dx / 2;
  const g = [], nn = [];
  for (let j = 0; j < ny; j++) { const y = Math.abs(y0 + (j + 0.5) * dx);
    const e = y <= b / 2 ? 0 : y <= b / 2 + Z * HB ? (y - b / 2) / Z : y <= half ? HB : 99; g.push(e); nn.push(e < HB - 1e-9 ? 'ch' : 'fp'); }
  return { ny, g, nn };
}
const qA = (sec, y, S, nfp) => sec.g.reduce((q, e, j) => { const h = y - e; return h > 0 && e < 50 ? q + (1 / (sec.nn[j] === 'ch' ? NCH : nfp)) * h ** (5 / 3) * Math.sqrt(S) * dx : q; }, 0);
function qB(b, y, S, nfp) { // divided channel: main channel to bank top width, vertical division, no interface perimeter
  const hc = y; const top = b + 2 * Z * Math.min(y, HB);
  const A = y <= HB ? (b + Z * y) * y : (b + Z * HB) * HB + (y - HB) * (b + 2 * Z * HB);
  const P = b + 2 * Math.min(y, HB) * Math.sqrt(1 + Z * Z);
  let Q = (1 / NCH) * A * (A / P) ** (2 / 3) * Math.sqrt(S);
  if (y > HB) { const hf = y - HB; Q += 2 * (1 / nfp) * WF * hf * hf ** (2 / 3) * Math.sqrt(S); }
  return Q;
}
const solve = (f, Q) => { let lo = 0, hi = 20; for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; f(m) < Q ? lo = m : hi = m; } return (lo + hi) / 2; };
function run(b, S, nfp, Q, yA) {
  const sec = section(b), nx = Math.round(L / dx), N = nx * sec.ny, z = new Float64Array(N), n = new Float64Array(N), mask = new Uint8Array(N);
  for (let j = 0; j < sec.ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, e = sec.g[j];
    mask[k] = e < 50 ? 1 : 0; z[k] = 100 - S * (i + 0.5) * dx + (e < 50 ? e : 0); n[k] = sec.nn[j] === 'ch' ? NCH : nfp; }
  const stageCells = []; for (let j = 0; j < sec.ny; j++) if (mask[j * nx + nx - 1]) stageCells.push(j * nx + nx - 1);
  const s = new CPUSolver({ nx, ny: sec.ny, dx, z, manning: n, mask, wallFriction: wall, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, stageCells });
  const zEdge = 100 - S * (nx - 0.5) * dx; s.setStage(zEdge + yA);
  s.setDepth((x, y, zz) => Math.max(0, (100 - S * x + yA) - zz)); s.setVelocity(() => [0.5, 0]);
  const inlet = []; for (let j = 0; j < sec.ny; j++) if (mask[j * nx] && sec.g[j] < yA) inlet.push(s.idx(0, j));
  const A = dx * dx, T = quick ? 900 : 1500;
  s.run(T, (sv, dt) => { const dV = Q * dt / inlet.length / A; for (const c of inlet) { const h = sv.h[c]; sv.h[c] += dV; sv.hu[c] += dV * (h > 1e-6 ? sv.hu[c] / h : 0.5); } });
  const H = s.field('h'); let a = 0, m = 0;
  for (let i = Math.floor(nx * 0.3); i < Math.floor(nx * 0.6); i++) { // level above the local channel bed: max wet column level
    const zb = 100 - S * (i + 0.5) * dx; let lv = -1; for (let j = 0; j < sec.ny; j++) { const k = j * nx + i; if (mask[k] && H[k] > 1e-3) lv = Math.max(lv, z[k] + H[k] - zb); }
    if (lv > 0) { a += lv; m++; } }
  return { y: a / m, mass: s.massBalance().rel };
}
const out = [];
const bs = quick ? [3, 20] : [3, 8, 20], Ss = quick ? [0.002] : [0.002, 0.01], nfps = quick ? [0.12] : [0.04, 0.12], mult = [0.25, 0.5, 1, 2, 4];
for (const b of bs) for (const S of Ss) for (const nfp of nfps) {
  const sec = section(b), Qbf = qA(sec, HB, S, nfp), rows = [];
  for (const k of mult) { const Q = Qbf * k, yA = solve((y) => qA(sec, y, S, nfp), Q), yB = solve((y) => qB(b, y, S, nfp), Q), r = run(b, S, nfp, Q, yA);
    rows.push({ k, Q: +Q.toFixed(3), yA: +yA.toFixed(3), yB: +yB.toFixed(3), yModel: +r.y.toFixed(3), mass: r.mass });
    console.error(`b ${b} S ${S} nfp ${nfp} x${k}: A ${yA.toFixed(3)} B ${yB.toFixed(3)} model ${r.y.toFixed(3)}`); }
  const slope = (key) => { const xs = rows.map(r => Math.log2(r.Q)), ys = rows.map(r => r[key]), mx = xs.reduce((p, q) => p + q) / xs.length, my = ys.reduce((p, q) => p + q) / ys.length;
    return xs.reduce((p, x, i) => p + (x - mx) * (ys[i] - my), 0) / xs.reduce((p, x) => p + (x - mx) ** 2, 0); };
  const sA = slope('yA'), sB = slope('yB'), sM = slope('yModel');
  out.push({ b, S, nfp, wall, Qbf: +Qbf.toFixed(3), slopeA: +sA.toFixed(3), slopeB: +sB.toFixed(3), slopeModel: +sM.toFixed(3), modelOverA: +(sM / sA).toFixed(3), BoverA: +(sB / sA).toFixed(3),
    maxLevelErrA: +Math.max(...rows.map(r => Math.abs(r.yModel - r.yA))).toFixed(3), rows });
  console.error(`== b ${b} S ${S} nfp ${nfp}: per doubling A ${sA.toFixed(3)} B ${sB.toFixed(3)} model ${sM.toFixed(3)}`);
}
console.log(JSON.stringify(out, null, 1));
