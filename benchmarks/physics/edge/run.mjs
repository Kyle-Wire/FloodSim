// Edge sandbox: the 2D CPU solver (src/solver-cpu.js) on the valley of ref.mjs, one case per process.
//   node benchmarks/physics/edge/run.mjs <B1|B2|B3|B4|B5> [--hours 4] [--dx 10]   → edge/raw/<case>.json
// The river comes in at the upstream (east) end as a source over the last two columns, shared across the valley in
// proportion to the uniform-flow discharge per metre; the downstream (west) edge is held at a level (B1, B2, B4, B5)
// or left free (B3, FloodSim's outflow edge); the sides are walls. The water starts at normal depth and runs `hours`.
// Measured: the water surface above the bed line at the channel's centre cells, averaged over the last 30 minutes, at
// fixed distances from the downstream edge, and the books (inflow, outflow, storage).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';
import { V, bedAt, section, normalDepth } from './ref.mjs';
import { carveChannels, bed3Bankfull, loadBed3 } from '../../../src/bathymetry.js';
import { AREA_KM2, BED1 } from './ref-carve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const CASES = {
  B1: { nFp: 0.06, edge: 'held', above: 0 },
  B2: { nFp: 0.06, edge: 'held', above: 1.0 },
  B3: { nFp: 0.06, edge: 'free' },
  B4: { nFp: 0.12, edge: 'held', above: 0 },
  B5: { nFp: 0.06, edge: 'held', above: 0, fill: 2 },
  B6: { nFp: 0.06, edge: 'held', above: 0, bridge: { x: 1000, open: 60 } },   // a road embankment across the floodplain
  B9: { nFp: 0.06, edge: 'held', above: 0, ridge: true },                         // a second valley beyond a ridge (dry)
  B10a: { nFp: 0.06, edge: 'held', above: 1.0, ramp: { x0: 1000, x1: 1100, h: 3 } }, // rapids; edge 1 m high
  B10b: { nFp: 0.06, edge: 'held', above: 0, ramp: { x0: 1000, x1: 1100, h: 3 } },   // rapids; edge at normal
  B18a: { nFp: 0.06, edge: 'held', above: 0, fill: 2, carve: { rW: 1, rD: 1 } },      // B5 + FloodSim's carve, Bieger nationwide
  B18b: { nFp: 0.06, edge: 'held', above: 0, fill: 2, carve: BED1 },                  // B5 + the carve scaled by BED-1
  B18c: { nFp: 0.06, edge: 'held', above: 0, fill: 2, carve: { rW: 1, rD: 1 }, bed3: true }, // B5 + the carve sized by BED-3 (--bed3 lat,lon,alt --q2 m³/s)
};
// B9's cross-valley ground (above the bed line): the B1 valley to 330 m, a ridge 8 m high to 400 m, a second valley
// floor 2 m high to 900 m, a 10 m wall to 920 m. Only |y| <= 330 m gets the held edge, the inflow and the start water.
const bed9 = (y) => { const a = Math.abs(y); return a <= 330 ? bedAt(y) : a <= 400 ? 8 : a <= 900 ? 2 : 10; };
const id = argv[0], C = CASES[id]; if (!C) throw new Error(`case ${id}?`);
const dx = Number(opt('dx', 10)), hours = Number(opt('hours', 4)), W = C.ridge ? 1840 : V.b + 2 * V.fp, CONN = C.ridge ? 330 : W / 2;
const rampAt = (x) => (C.ramp ? C.ramp.h * Math.min(1, Math.max(0, (x - C.ramp.x0) / (C.ramp.x1 - C.ramp.x0))) : 0);
const bedY = (y, g) => (C.ridge ? bed9(y) : bedAt(y, g));
const nx = Math.round(V.Lx / dx), ny = Math.round(W / dx);
const yOf = (j) => -W / 2 + (j + 0.5) * dx, xOf = (i) => (i + 0.5) * dx;
const geo = { fill: C.fill ?? 0 };
const z = new Float64Array(nx * ny), n = new Float64Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const k = j * nx + i, y = yOf(j);
  z[k] = V.z0 + V.S * xOf(i) + rampAt(xOf(i)) + bedY(y, geo); n[k] = Math.abs(y) <= V.b / 2 ? V.nCh : C.nFp;
  if (C.bridge && Math.abs(xOf(i) - C.bridge.x) < dx && Math.abs(y) > C.bridge.open) z[k] += 10;   // 20 m embankment, opening |y| <= open
}
// B18: FloodSim's carve on the grid (the 40 m channel band is the flattened water; the area is given at every water cell)
let carve = null, ynCarved = null;
if (C.carve) {
  const water = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) if (Math.abs(yOf(j)) <= V.b / 2) for (let i = 0; i < nx; i++) water[j * nx + i] = 1;
  const curve = { w: [2.70 * C.carve.rW, 0.352], d: [0.30 * C.carve.rD, 0.213] };
  // B18c: BED-3 (src/bed3.js) at a stated place and Q2; the valley has no place of its own, so the place is an input
  const b3 = C.bed3 ? opt('bed3', '38.5,-98,450').split(',').map(Number) : null, q2 = Number(opt('q2', 0));
  if (C.bed3) { if (!(q2 > 0)) throw new Error('B18c needs --q2'); await loadBed3(); }
  const r = carveChannels(z, nx, ny, dx, water, { areaAt: () => AREA_KM2, curve, bankfullAt: C.bed3 ? (c) => bed3Bankfull(c.areaKm2, q2, b3[0], b3[1], b3[2]) : null });
  for (let k = 0; k < z.length; k++) z[k] -= r.dz[k];
  carve = r.comps.map(({ areaKm2, W, D, bank, Dmax, dc, volume }) => ({ areaKm2: +areaKm2.toFixed(1), W: +W.toFixed(2), D: +D.toFixed(3), bank: +bank.toFixed(3), dc: +dc.toFixed(3), volume_m3: Math.round(volume) }));
  // 1D normal depth of the section as carved on the grid (mid-valley column, 1 m strips taking each cell's ground)
  const i0 = Math.round(nx / 2), sec = [];
  for (let y = -W / 2 + 0.5; y < W / 2; y += 1) { const j = Math.min(ny - 1, Math.floor((y + W / 2) / dx)), k = j * nx + i0; sec.push({ z: z[k] - (V.z0 + V.S * xOf(i0)), n: Math.abs(y) <= V.b / 2 ? V.nCh : C.nFp }); }
  ynCarved = normalDepth(sec);
  console.log(`${id} carve: ${JSON.stringify(carve)}; 1D normal depth of the carved grid section ${ynCarved.toFixed(3)}`);
}
const yn = ynCarved ?? normalDepth(section({ nFp: C.nFp, fill: geo.fill }));
const stageCells = C.edge === 'held' ? Array.from({ length: ny }, (_, j) => j).filter(j => Math.abs(yOf(j)) <= CONN).map(j => j * nx) : [];
const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: C.edge === 'free' ? 'outflow' : 'wall', east: 'wall', south: 'wall', north: 'wall' }, stageCells });
// the edge's level: the bed line at the edge's cell centre plus normal depth plus `above`
if (C.edge === 'held') s.setStage(V.z0 + V.S * xOf(0) + yn + C.above);
// inflow: a source on the last two columns, by uniform-flow discharge per metre at normal depth
const gAt = (j) => (C.carve ? z[j * nx + nx - 1] - (V.z0 + V.S * xOf(nx - 1)) : bedAt(yOf(j), geo));
const qy = Array.from({ length: ny }, (_, j) => { const h = Math.abs(yOf(j)) <= CONN ? yn - gAt(j) : 0; return h > 0 ? h ** (5 / 3) * Math.sqrt(V.S) / n[j * nx] : 0; });
const qsum = qy.reduce((a, b) => a + b, 0) * dx;
s.rainRate = 1; s.rainField = new Float64Array(s.NX * s.NY);
for (let j = 0; j < ny; j++) for (const i of [nx - 2, nx - 1]) s.rainField[s.idx(i, j)] = (V.Q * qy[j] / qsum) / (2 * dx);
// start at normal depth, moving downstream at the uniform-flow speed
s.setDepth((x, y, zz) => (Math.abs(y - W / 2) <= CONN ? V.z0 + V.S * x + rampAt(x) + yn - zz : 0));
s.setVelocity((x, y) => { const j = Math.min(ny - 1, Math.floor(y / dx)), h = Math.abs(yOf(j)) <= CONN ? yn - gAt(j) : 0; return [h > 0 ? -qy[j] / h : 0, 0]; });
s.vol.initial = s.volume();
const xs = C.ramp ? [500, 900, 1600, 2100, 3100, 4000] : C.bridge ? [500, 1500, 2000, 3000, 4000] : [250, 500, 1000, 2000, 3000], chJ = [...Array(ny).keys()].filter(j => Math.abs(yOf(j)) <= V.b / 2);
const read = () => xs.map(x => { const i = Math.round(x / dx - 0.5); return chJ.reduce((a, j) => { const c = s.idx(i, j); return a + s.h[c] + s.z[c] - (V.z0 + V.S * xOf(i) + rampAt(xOf(i))); }, 0) / chJ.length; });
const T = hours * 3600, avgFrom = T - 1800, acc = xs.map(() => 0); let nAcc = 0; const trace = [];
const t0 = Date.now();
for (let t = 0; t < T;) {
  const next = Math.min(T, t + 300); await Promise.resolve();
  while (s.t < next - 1e-9) s.step(next - s.t);
  t = s.t; const r = read(); trace.push([+(t / 3600).toFixed(3), ...r.map(v => +v.toFixed(4))]);
  if (t > avgFrom) { r.forEach((v, q) => { acc[q] += v; }); nAcc++; }
  if (Math.round(t) % 1800 === 0) process.stdout.write(`${id} ${(t / 3600).toFixed(2)} h  ${r.map(v => v.toFixed(3)).join(' ')}  (${((Date.now() - t0) / 60e3).toFixed(1)} min)\n`);
}
const ws = acc.map(v => +(v / nAcc).toFixed(3)), V2 = s.vol, vol = s.volume();
const out = { case: id, ...C, carve_result: carve, dx, hours, nx, ny, normal_depth_1d: +yn.toFixed(3), held_level: C.edge === 'held' ? +(V.z0 + V.S * xOf(0) + yn + C.above).toFixed(3) : null,
  xs, ws_above_bedline: ws, books: { inflow_m3: V2.rain, outflow_m3: V2.outflow, initial_m3: V2.initial, now_m3: vol, error_frac: (V2.initial + V2.rain - V2.outflow - vol) / Math.max(1, V2.rain) },
  steps: s.steps, wall_min: +((Date.now() - t0) / 60e3).toFixed(1), trace };
fs.mkdirSync(path.join(here, 'raw'), { recursive: true });
fs.writeFileSync(path.join(here, 'raw', `${id}${opt('tag', '') ? '-' + opt('tag', '') : ''}.json`), JSON.stringify(out, null, 1));
console.log(`${id} done: ws ${ws.join(', ')} (1D normal ${yn.toFixed(3)}), books ${(out.books.error_frac * 100).toFixed(3)} %, ${out.wall_min} min`);
