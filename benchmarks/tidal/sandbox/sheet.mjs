// EXP-2026-300 (T2, CPU): does the 2D solver fill an open tidal street to still water within one high tide?
// Cuts a box out of a built project's own 1 m layers (pathcheck/dump.mjs output: z.f32 = conditioned ground with the
// curb drop, bld.u8, road.u8, nlcd.u8, meta.json), coarsens it exactly as the app does (terrain.js coarsen()), holds the
// observed gauge level on the tidal water cells next to land, and runs the fp64 CPU solver with no rain and no drains.
// Prints, per sensor, level against time, peak level, arrival time and the gap to the edge peak.
//
//   node benchmarks/tidal/sandbox/sheet.mjs --project <dir with pathcheck/> --tide tide.json [--F 2] [--nscale 1]
//        [--from 2026-04-18T23:00Z --to 2026-04-19T04:00Z] [--pad 150] [--fbed 0.5] [--out out.json]
//   --fbed d: beds of held tidal water cells raised to (lowest gauge level in the window - d): same held level, longer step
//   node benchmarks/tidal/sandbox/sheet.mjs --selftest        (synthetic box: lake at rest, books, a slow sheet)
//
// tide.json: [[isoUTC, level_m_NAVD88], ...] (e.g. USGS 01311850 parameter 62620, fetched on THE-COW by fetch_tide.mjs).
// Water held at the gauge level = NLCD open water (11) within 6 m of land with ground below the start level; tidal water
// farther from land is masked out (it only shortens the time step). The outer edge is a wall. No code in src/ changes.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CPUSolver, GH } from '../../../src/solver-cpu.js';
import { MANNING, MANNING_ROAD, coarsen } from '../../../src/terrain.js';
import { GridRef } from '../../../src/geo.js';

const A = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? a.push([v.slice(2), arr[i + 1]?.startsWith('--') || arr[i + 1] === undefined ? true : arr[i + 1]]) : 0, a), []));
const IN = 0.0254;

export function buildBox({ nx, ny, dx, z, bld, road, nlcd }, crop, F, nscale) {
  const [i0, j0, i1, j1] = crop, w = (i1 - i0) - ((i1 - i0) % F), h = (j1 - j0) - ((j1 - j0) % F);
  const N = w * h, fz = new Float32Array(N), fb = new Uint8Array(N), fr = new Uint8Array(N), fn = new Float32Array(N), cls = new Uint8Array(N);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const K = (j + j0) * nx + i + i0, k = j * w + i;
    fz[k] = z[K]; fb[k] = bld[K]; fr[k] = road[K]; cls[k] = nlcd ? nlcd[K] : 0;
    fn[k] = nscale * (fb[k] ? (MANNING[cls[k]] ?? 0.045) : fr[k] ? MANNING_ROAD : (MANNING[cls[k]] ?? 0.045));
  }
  const fine = { nx: w, ny: h, dx, z: fz, bld: fb, road: fr, manning: fn, infil: new Float32Array(N) };
  const c = coarsen(fine, F);
  // NLCD class of each coarse cell (centre sample, as pathcheck.py)
  const ccls = new Uint8Array(c.nx * c.ny);
  for (let J = 0; J < c.ny; J++) for (let I = 0; I < c.nx; I++) ccls[J * c.nx + I] = cls[(J * F + (F >> 1)) * w + I * F + (F >> 1)];
  return { fine, c, ccls, w, h };
}

export function run({ c, ccls }, { dx, tide, t0, t1, sensors, startLevel, reportEvery = 300, fringeM = 6, fbedDepth = 0, log = console.log }) {
  const { nx, ny } = c, N = nx * ny, cdx = dx * c.F;
  const water = new Uint8Array(N); for (let k = 0; k < N; k++) water[k] = (ccls[k] === 11 && c.mask[k] && c.z[k] < startLevel) ? 1 : 0;
  // distance (cells) from land, 8-neighbour sweeps; keep only water within fringeM of land
  const dist = new Float32Array(N).fill(1e9); for (let k = 0; k < N; k++) if (!water[k]) dist[k] = 0;
  for (let pass = 0; pass < 2; pass++) for (let s = 0; s < 2; s++) for (let jj = 0; jj < ny; jj++) for (let ii = 0; ii < nx; ii++) {
    const i = s ? nx - 1 - ii : ii, j = s ? ny - 1 - jj : jj, k = j * nx + i;
    for (const [di, dj] of [[-1, 0], [0, -1], [-1, -1], [1, -1], [1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      dist[k] = Math.min(dist[k], dist[b * nx + a] + Math.hypot(di, dj));
    }
  }
  const mask = Uint8Array.from(c.mask), forced = [];
  for (let k = 0; k < N; k++) if (water[k]) { if (dist[k] * cdx <= fringeM) forced.push(k); else mask[k] = 0; }
  if (!forced.length) throw new Error('no tidal water next to land in the box');
  // held water is the gauge level, whatever the bed under it: raising beds deeper than fbedDepth below the lowest level
  // of the window shortens nothing on land and doubles the time step (dt is set by the deepest wet cell)
  const z = Float32Array.from(c.z);
  if (fbedDepth > 0) { let lmin = Infinity; for (const [tt, l] of tide) if (tt >= t0 && tt <= t1) lmin = Math.min(lmin, l);
    for (const k of forced) z[k] = Math.max(z[k], lmin - fbedDepth); }
  const s = new CPUSolver({ nx, ny, dx: cdx, z, mask, manning: Float32Array.from(c.manning), hdry: 1e-5, hfront: 1e-3, dtDry: 1.0 });
  const NX = nx + 2 * GH, cell = (k) => (Math.floor(k / nx) + GH) * NX + (k % nx) + GH;
  const level = (t) => { // linear in time between gauge readings
    let a = 0; while (a < tide.length - 2 && tide[a + 1][0] <= t) a++;
    const [ta, la] = tide[a], [tb, lb] = tide[a + 1]; return t <= ta ? la : t >= tb ? lb : la + (lb - la) * (t - ta) / (tb - ta);
  };
  // start: only the forced water holds water (land dry, as the replay starts below every crest)
  s.setDepth(() => 0);
  const L0 = level(t0); for (const k of forced) s.h[cell(k)] = Math.max(0, L0 - z[k]);
  const vol = () => { let v = 0; for (let k = 0; k < N; k++) if (mask[k]) v += s.h[cell(k)]; return v * cdx * cdx; };
  const v0 = vol(); let injected = 0;
  // sensor read (A5): median water surface on open wet cells within 5 m of the point; depth vs the point's 1 m ground
  const near = sensors.map(p => { const out = []; for (let J = 0; J < ny; J++) for (let I = 0; I < nx; I++) {
    const k = J * nx + I; if (!mask[k] || water[k]) continue; if (Math.hypot((I + 0.5) * cdx - p.x, (J + 0.5) * cdx - p.y) <= 5) out.push(k); } return out; });
  const read = (q) => { const ws = near[q].filter(k => s.h[cell(k)] >= 0.005).map(k => s.h[cell(k)] + z[k]).sort((a, b) => a - b); return ws.length ? ws[ws.length >> 1] : null; };
  const series = sensors.map(() => []), peak = sensors.map(() => ({ level: null, t: null })), arrive = sensors.map(() => null);
  let t = t0, next = t0, steps = 0, edgePeak = -1e9, edgePeakT = t0; const wall = Date.now();
  while (t < t1) {
    const L = level(t); if (L > edgePeak) { edgePeak = L; edgePeakT = t; }
    for (const k of forced) { const C = cell(k), want = Math.max(0, L - z[k]); injected += (want - s.h[C]) * cdx * cdx; s.h[C] = want; }
    s.step(Math.min(5, t1 - t)); steps++; t = t0 + s.t;
    for (let q = 0; q < sensors.length; q++) { const r = read(q); if (r !== null) {
      if (peak[q].level === null || r > peak[q].level) peak[q] = { level: r, t };
      if (arrive[q] === null && r - sensors[q].ground >= 2 * IN) arrive[q] = t; } }
    if (t >= next) { for (let q = 0; q < sensors.length; q++) series[q].push([t, read(q)]);
      log(`  ${new Date(t * 1000).toISOString().slice(11, 16)}Z edge ${L.toFixed(3)} m  ` + sensors.map((p, q) => `${p.short} ${read(q)?.toFixed(3) ?? 'dry'}`).join('  ') + `  (${steps} steps, ${((Date.now() - wall) / 1000).toFixed(0)} s)`);
      next += reportEvery; }
  }
  const books = (vol() - v0 - injected) / Math.max(1, injected);
  return { forcedCells: forced.length, cdx, edgePeak, edgePeakT, steps, wallS: (Date.now() - wall) / 1000, booksRel: books,
    sensors: sensors.map((p, q) => ({ name: p.name, ground: p.ground, crest: p.crest ?? null, peakLevel: peak[q].level, peakT: peak[q].t,
      gapIn: peak[q].level === null ? null : (edgePeak - peak[q].level) / IN, arriveT: arrive[q], depthIn: peak[q].level === null ? 0 : Math.max(0, peak[q].level - p.ground) / IN,
      lagMinAfterEdgePeak: peak[q].t === null ? null : (peak[q].t - edgePeakT) / 60, series: series[q] })) };
}

function lakeAtRest(box, dx) { // constant level, everything that can be wet is wet: nothing should move
  const { c } = box, N = c.nx * c.ny, z = Float32Array.from(c.z), lvl = Array.from(z).reduce((m, v, k) => c.mask[k] && v < m ? v : m, Infinity) + 0.3; // no spread: 100k+ cells overflow the stack
  const s = new CPUSolver({ nx: c.nx, ny: c.ny, dx: dx * c.F, z, mask: c.mask, manning: Float32Array.from(c.manning), hdry: 1e-5, hfront: 1e-3 });
  s.setDepth((x, y, zz) => Math.max(0, lvl - zz)); const NX = c.nx + 2 * GH;
  const ws0 = []; for (let k = 0; k < N; k++) ws0.push(s.h[(Math.floor(k / c.nx) + GH) * NX + k % c.nx + GH] + z[k]);
  while (s.t < 600) s.step(5);
  let mx = 0; for (let k = 0; k < N; k++) { const h = s.h[(Math.floor(k / c.nx) + GH) * NX + k % c.nx + GH]; if (c.mask[k] && h > 1e-4) mx = Math.max(mx, Math.abs(h + z[k] - ws0[k])); }
  return mx;
}

if (A.selftest) {
  // 100 x 30 m at 1 m: canal (z 0.4, NLCD 11) on the west 10 m, a bank crest at 1.20 m, then a flat street at 1.25 m
  // falling to 1.20 m at the far end, kerb strip as road. Tide 0.9 -> 1.45 m in 30 min -> 0.9 m in 30 min.
  const nx = 100, ny = 30, dx = 1, Nn = nx * ny, z = new Float32Array(Nn), bld = new Uint8Array(Nn), road = new Uint8Array(Nn), nlcd = new Uint8Array(Nn).fill(22);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i;
    if (i < 10) { z[k] = 0.4; nlcd[k] = 11; } else if (i < 12) z[k] = 1.20; else z[k] = 1.25 - 0.05 * (i - 12) / 88;
    if (j >= 12 && j < 18 && i >= 10) road[k] = 1; if ((j < 5 || j > 25) && i > 20 && i % 20 < 10) bld[k] = 1; }
  const tide = [[0, 0.9], [1800, 1.45], [3600, 0.9]];
  for (const F of [2, 1]) {
    const box = buildBox({ nx, ny, dx, z, bld, road, nlcd }, [0, 0, nx, ny], F, 1);
    const lar = lakeAtRest(box, dx);
    const r = run(box, { dx, tide, t0: 0, t1: 3600, startLevel: 0.9, sensors: [{ name: 'far end', short: 'far', x: 95, y: 15, ground: 1.20 }, { name: 'near', short: 'near', x: 20, y: 15, ground: 1.247 }], reportEvery: 900 });
    console.log(`selftest F=${F}: lake-at-rest drift ${(lar * 1000).toFixed(3)} mm, books ${(r.booksRel * 100).toFixed(4)} %, forced ${r.forcedCells}, ` +
      r.sensors.map(q => `${q.name}: peak ${q.peakLevel?.toFixed(3)} gap ${q.gapIn?.toFixed(1)} in lag ${q.lagMinAfterEdgePeak?.toFixed(0)} min`).join('; '));
    if (!(lar < 1e-3 && Math.abs(r.booksRel) < 0.003)) { console.log('SELFTEST FAIL'); process.exit(1); }
  }
  console.log('SELFTEST PASS'); process.exit(0);
}

// ---- real box ----
const proj = A.project; if (!proj || !A.tide) { console.log('usage: --project <dir> --tide tide.json (or --selftest)'); process.exit(2); }
const meta = JSON.parse(readFileSync(join(proj, 'pathcheck', 'meta.json'), 'utf8')), g = meta.grid;
const read = (f, T) => { const b = readFileSync(join(proj, 'pathcheck', f)); return new T(b.buffer, b.byteOffset, b.byteLength / T.BYTES_PER_ELEMENT); };
const layers = { nx: g.nx, ny: g.ny, dx: g.dx, z: read('z.f32', Float32Array), bld: read('bld.u8', Uint8Array), road: read('road.u8', Uint8Array),
  nlcd: existsSync(join(proj, 'pathcheck', 'nlcd.u8')) ? read('nlcd.u8', Uint8Array) : null };
const ref = new GridRef({ zone: g.zone, x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1, dx: g.dx });
const here = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const inputs = JSON.parse(readFileSync(join(here, '..', 'pathcheck', 'inputs.json'), 'utf8'));
const want = (A.sensors ?? '161st Ave/99th St,102nd St/160th Ave,1st St/104th St,Russell St 1,Davenport Ct 1').split(',');
const sens = want.map(n => inputs.rows.find(r => r.sensor.endsWith(n))).filter(Boolean).map(r => {
  const [fi, fj] = ref.lonlatToCell(r.lon, r.lat); return { name: r.sensor, short: r.sensor.split(' - ')[1].split('/')[0].slice(0, 10), fi, fj, ground: r.g_model, onset: r.onset }; });
const pad = +(A.pad ?? 150) / g.dx;
const crop = [Math.max(0, Math.floor(Math.min(...sens.map(s => s.fi)) - pad)), Math.max(0, Math.floor(Math.min(...sens.map(s => s.fj)) - pad)),
  Math.min(g.nx, Math.ceil(Math.max(...sens.map(s => s.fi)) + pad)), Math.min(g.ny, Math.ceil(Math.max(...sens.map(s => s.fj)) + pad))];
const F = +(A.F ?? 2), nscale = +(A.nscale ?? 1);
const box = buildBox(layers, crop, F, nscale);
const tideRaw = JSON.parse(readFileSync(A.tide, 'utf8')).map(([ts, l]) => [Date.parse(ts) / 1000, +l]).filter(r => Number.isFinite(r[1])).sort((a, b) => a[0] - b[0]);
const t0 = A.from ? Date.parse(A.from) / 1000 : tideRaw[0][0], t1 = A.to ? Date.parse(A.to) / 1000 : tideRaw.at(-1)[0];
const startLevel = tideRaw.find(r => r[0] >= t0)[1];
const sensors = sens.map(s => ({ ...s, x: (s.fi - crop[0]) * g.dx, y: (s.fj - crop[1]) * g.dx }));
console.log(`EXP-2026-300 ${proj}  box ${box.w} x ${box.h} m at ${g.dx * F} m (F=${F}), n x${nscale}, ${new Date(t0 * 1000).toISOString()} to ${new Date(t1 * 1000).toISOString()}, start level ${startLevel.toFixed(3)} m`);
const lar = lakeAtRest(box, g.dx); console.log(`lake at rest: max drift ${(lar * 1000).toFixed(3)} mm over 600 s`);
const r = run(box, { dx: g.dx, tide: tideRaw, t0, t1, sensors, startLevel, fbedDepth: +(A.fbed ?? 0) });
console.log(`edge peak ${r.edgePeak.toFixed(3)} m at ${new Date(r.edgePeakT * 1000).toISOString().slice(11, 16)}Z; books ${(r.booksRel * 100).toFixed(4)} %; ${r.steps} steps, ${r.wallS.toFixed(0)} s wall`);
for (const q of r.sensors) console.log(`  ${q.name.padEnd(28)} peak ${q.peakLevel?.toFixed(3) ?? 'dry  '} m  gap to edge ${q.gapIn?.toFixed(1) ?? '-'} in  peak lag ${q.lagMinAfterEdgePeak?.toFixed(0) ?? '-'} min  arrival ${q.arriveT ? new Date(q.arriveT * 1000).toISOString().slice(11, 16) + 'Z' : 'never'}`);
const out = A.out ?? join(here, 'results', `sheet-F${F}-n${nscale}-${new Date().toISOString().replace(/[-:]/g, '').slice(0, 13)}Z.json`);
mkdirSync(join(out, '..'), { recursive: true });
writeFileSync(out, JSON.stringify({ exp: 'FloodSim/EXP-2026-300', project: proj, F, nscale, fbed: +(A.fbed ?? 0), crop, t0, t1, lakeAtRestM: lar, ...r }, null, 1));
console.log('wrote', out);
