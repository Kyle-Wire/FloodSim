// Surge fast loop P6 sandbox (made-up cases, CPU solver; answers fixed before running, FASTLOOP.md Amendment P6).
// Case 1, through-flow: a water level held on the south edge of a channel that drains freely north, with a pier in
//   mid-channel. The sea outside is still, so by Bernoulli no point inside can stand above the held level: the
//   stagnation level at the pier's upstream face and the total head (level + v²/2g) just inside the edge are <= stage.
// Case 2, closed basin on a rising and falling tide: the basin follows the edge; its highest level is the edge's peak
//   within 1 cm, with the switch on or off.
import { CPUSolver } from '../../src/solver-cpu.js';
const g = 9.81;
export function throughFlow(stageZ, stageHead, { dx = 4, nx = 24, ny = 60, T = 900 } = {}) {
  const z = new Float64Array(nx * ny).fill(8), i0 = 6, i1 = 18, stage = [];
  for (let j = 0; j < ny; j++) for (let i = i0; i < i1; i++) z[j * nx + i] = -2;
  for (let j = 30; j < 33; j++) for (let i = 11; i < 13; i++) z[j * nx + i] = 8; // the pier
  for (let i = i0; i < i1; i++) stage.push(i);
  const s = new CPUSolver({ nx, ny, dx, z, manning: 0.02, bc: { west: 'wall', east: 'wall', south: 'outflow', north: 'outflow' }, stageCells: stage, stageHead, hdry: 1e-5, hfront: 1e-3 });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = s.idx(i, j); s.h[c] = Math.max(0, 0 - z[j * nx + i]); }
  s.setStage(stageZ); while (s.t < T) s.step();
  const eta = (i, j) => { const c = s.idx(i, j); return s.h[c] + s.z[c]; }, vel = (i, j) => { const c = s.idx(i, j); return Math.hypot(s.hu[c], s.hv[c]) / s.h[c]; };
  let v = 0, e = 0; for (let i = i0; i < i1; i++) { v += vel(i, 0) / (i1 - i0); e += eta(i, 0) / (i1 - i0); }
  return { stage: stageZ, edgeLevel: e, edgeSpeed: v, edgeHead: e + v * v / (2 * g), stagnation: Math.max(eta(11, 29), eta(12, 29)) };
}
export function closedBasin(stageHead, { dx = 8, nx = 30, ny = 40, peak = 3, hours = 2 } = {}) {
  const z = new Float64Array(nx * ny).fill(8), stage = [];
  for (let j = 0; j < ny - 3; j++) for (let i = 3; i < nx - 3; i++) z[j * nx + i] = j < 6 ? (i >= 12 && i < 18 ? -1 : 8) : 1.5; // a 48 m inlet into a flat at 1.5 m
  for (let j = 6; j < ny - 3; j++) for (let i = 12; i < 18; i++) z[j * nx + i] = -1;
  for (let i = 12; i < 18; i++) stage.push(i);
  const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, bc: { west: 'wall', east: 'wall', south: 'outflow', north: 'wall' }, stageCells: stage, stageHead, hdry: 1e-5, hfront: 1e-3 });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = s.idx(i, j); s.h[c] = Math.max(0, 1 - z[j * nx + i]); }
  const T = hours * 3600, lvl = t => 1 + (peak - 1) * Math.sin(Math.PI * t / T) ** 2, far = s.idx(nx - 5, ny - 6); let hi = -9, edgeHi = -9;
  while (s.t < T) { const L = lvl(s.t); s.setStage(L); edgeHi = Math.max(edgeHi, L); s.step(); if (s.h[far] > 1e-3) hi = Math.max(hi, s.h[far] + s.z[far]); }
  return { edgePeak: edgeHi, basinPeak: hi };
}
if (process.argv[1]?.endsWith('stage-head-sandbox.mjs')) {
  const r = (o) => JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v);
  for (const L of [0.5, 1, 2]) for (const on of [false, true]) console.log(`through-flow, stageHead ${on ? 'on ' : 'off'}`, r(throughFlow(L, on)));
  for (const on of [false, true]) console.log(`closed basin, stageHead ${on ? 'on ' : 'off'}`, r(closedBasin(on)));
}
