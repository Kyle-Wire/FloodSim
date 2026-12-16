// EXP-2026-412: Michael 2018 regional surge from HURDAT2, scored at CO-OPS gauges (DEV). Recipe frozen in the
// proposal (experiments/.../EXP-2026-412-*.md, amendment A1).
//   node benchmarks/surge/regional/run-michael.mjs <grid.bin> <hurdat2.txt> <outDir> [--tag 1km]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { makeGrid, runStorm, prepareTrack, parseHurdat2, stableDt, hybridForcing } from '../../../src/regional-surge.js';

const [, , gridPath, hurdatPath, outDir, ...rest] = process.argv;
const arg = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const tag = arg('--tag', '1km'), mode = arg('--forcing', null), era5Path = arg('--era5', null);  // mode set = EXP-414 recipe
mkdirSync(outDir, { recursive: true });
export function readGrid(p) {
  const b = readFileSync(p), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString());
  const z = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + h.nx * h.ny * 4));
  return { ...h, z };
}
const H = readGrid(gridPath), g = makeGrid(H);
const T = prepareTrack(parseHurdat2(readFileSync(hurdatPath, 'utf8'), 'AL142018'));
const here = new URL('../data/', import.meta.url);
const CO = JSON.parse(readFileSync(new URL('michael-coops-series.json', here), 'utf8')).stations;
const CORE = ['8727520', '8728690', '8729108', '8729210'];
const ms = (s) => Date.parse(s.replace(' ', 'T') + 'Z');

// gauge cell: nearest cell with bed below -0.5 m (A1)
const gauge = {};
for (const [id, s] of Object.entries(CO)) {
  let best = null;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i; if (!g.mask[k] || g.z[k] > -0.5) continue;
    const d = Math.hypot((g.lon[i] - s.lon) * Math.cos(s.lat * Math.PI / 180), g.lat[j] - s.lat) * 111.2;
    if (!best || d < best.d) best = { k, d, i, j };
  }
  gauge[id] = { ...best, name: s.name, series: [] };
}
const t0 = Date.parse(mode ? '2018-10-05T00:00Z' : '2018-10-09T00:00Z'), t1 = Date.parse('2018-10-11T06:00Z'), dt = stableDt(g);
console.log(`grid ${g.nx}x${g.ny}, dt ${dt.toFixed(2)} s, ${((t1 - t0) / 1000 / dt) | 0} steps`);
const wall0 = Date.now();
// --coast-series: keep the level every 6 min at every cell with bed between -3 and +6 m (marks and box edges read it)
const band = rest.includes('--coast-series') ? Int32Array.from([...g.z.keys()].filter(k => g.mask[k] && g.z[k] > -3 && g.z[k] < 6)) : null, bandRows = [], bandT = [];
let forceFn;
if (mode) {
  const b = readFileSync(era5Path), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()), plane = h.nt * h.ny * h.nx;
  const all = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + 3 * plane * 4));
  const bg = { ...h, t0: Date.parse(h.t0), dtH: h.dt_h, u10: all.subarray(0, plane), v10: all.subarray(plane, 2 * plane), msl: all.subarray(2 * plane) };
  forceFn = hybridForcing(g, T, bg, mode);
}
const s = runStorm(g, T, t0, t1, { dt, forceFn, onProgress: (f) => console.log(`progress ${(100 * f).toFixed(1)} %  ${((Date.now() - wall0) / 1000).toFixed(0)} s`), sampleS: 360, onSample: (t, st) => { for (const G of Object.values(gauge)) G.series.push([t, st.eta[G.k]]); if (band) { bandT.push(t); const r = new Float32Array(band.length); for (let q = 0; q < band.length; q++) r[q] = st.eta[band[q]]; bandRows.push(r); } } });
console.log(`ran in ${((Date.now() - wall0) / 1000).toFixed(0)} s`);

// total level = model surge + predicted tide + pre-storm anomaly (mean obs - pred, 6-8 Oct)
const interp = (ts, vs, t) => { let k = ts.findIndex(x => x >= t); if (k <= 0) return vs[Math.max(0, k)]; const w = (t - ts[k - 1]) / (ts[k] - ts[k - 1]); return vs[k - 1] + w * (vs[k] - vs[k - 1]); };
const w0 = Date.parse('2018-10-09T12:00Z'), w1 = t1, res = {};
for (const [id, G] of Object.entries(gauge)) {
  const c = CO[id], pt = c.pred.t.map(ms), pv = c.pred.v, ot = c.obs.t.map(ms), ov = c.obs.v;
  const pre = ot.map((t, k) => [t, ov[k]]).filter(([t, v]) => v !== null && t >= Date.parse('2018-10-06T00:00Z') && t < Date.parse('2018-10-09T00:00Z'));
  const mt_ = G.series.map(x => x[0]), mv_ = G.series.map(x => x[1]);
  const pre2 = mode ? ot.map((t, k) => [t, ov[k]]).filter(([t, v]) => v !== null && t >= Date.parse('2018-10-06T00:00Z') && t < Date.parse('2018-10-08T00:00Z')) : pre;
  const anom = pre2.reduce((a, [t, v]) => a + v - interp(pt, pv, t) - (mode ? interp(mt_, mv_, t) : 0), 0) / pre2.length;
  const model = G.series.map(([t, e]) => [t, e + interp(pt, pv, t) + anom]);
  const mw = model.filter(([t]) => t >= w0 && t <= w1), pk = mw.reduce((a, b) => (b[1] > a[1] ? b : a));
  const obs = ot.map((t, k) => [t, ov[k]]).filter(([t, v]) => v !== null && t >= w0 && t <= w1), opk = obs.reduce((a, b) => (b[1] > a[1] ? b : a));
  res[id] = { name: G.name, cell_km: +G.d.toFixed(2), bed: +g.z[G.k].toFixed(2), anomaly: +anom.toFixed(3),
    model_peak: +pk[1].toFixed(3), model_peak_utc: new Date(pk[0]).toISOString(), obs_peak: +opk[1].toFixed(3), obs_peak_utc: new Date(opk[0]).toISOString(),
    miss: +(pk[1] - opk[1]).toFixed(3), lag_h: +((pk[0] - opk[0]) / 3.6e6).toFixed(2), surge_peak: +Math.max(...G.series.filter(([t]) => t >= w0).map(x => x[1])).toFixed(3),
    series: { t: model.map(x => new Date(x[0]).toISOString()), model: model.map(x => +x[1].toFixed(3)), surge: G.series.map(x => +x[1].toFixed(3)) } };
}
// leave-one-out gauge baseline at the core four: peak of the nearest OTHER complete core gauge
const km = (a, b) => Math.hypot((CO[a].lon - CO[b].lon) * Math.cos(CO[a].lat * Math.PI / 180), CO[a].lat - CO[b].lat) * 111.2;
for (const id of CORE) { const o = CORE.filter(x => x !== id).sort((a, b) => km(id, a) - km(id, b))[0]; res[id].loo_gauge = o; res[id].loo_miss = +(res[o].obs_peak - res[id].obs_peak).toFixed(3); }
const med = (v) => { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const core = CORE.map(id => res[id]);
const summary = { tag, forcing: mode ?? 'vortex (412 recipe)', grid: { nx: g.nx, ny: g.ny, dlon: H.dlon, source: H.source }, dt, track_rmax: T.filter(p => p.t >= t0 && p.t <= t1).map(p => ({ t: new Date(p.t).toISOString(), lat: p.lat, lon: p.lon, vmax: p.vmax, pc: p.pc, B: +p.B.toFixed(2), rm_km: +(p.rm / 1e3).toFixed(1), src: p.rmSrc })),
  core: { model_median_abs: +med(core.map(r => Math.abs(r.miss))).toFixed(3), model_lean: +med(core.map(r => r.miss)).toFixed(3), loo_median_abs: +med(core.map(r => Math.abs(r.loo_miss))).toFixed(3), median_abs_lag_h: +med(core.map(r => Math.abs(r.lag_h))).toFixed(2) },
  far: Object.fromEntries(Object.keys(res).filter(id => !CORE.includes(id)).map(id => [id, res[id].miss])) };
summary.core.gain_m = +(summary.core.loo_median_abs - summary.core.model_median_abs).toFixed(3);
summary.verdict = summary.core.model_median_abs <= 0.30 && summary.core.gain_m >= 0.0508 ? 'PASS' : 'FAIL';
writeFileSync(`${outDir}/michael-regional-${tag}.json`, JSON.stringify({ summary, gauges: res }, null, 1));
// peak field for later use (EXP-413 reads it only if 412 passes)
const pk = new Float32Array(s.etaMax), tm = new Float32Array(s.tMax.map(x => x / 3600));
writeFileSync(`${outDir}/michael-etamax-${tag}.bin`, Buffer.concat([Buffer.from(pk.buffer), Buffer.from(tm.buffer)]));
if (band) {
  const head = Buffer.from(JSON.stringify({ n: band.length, nt: bandT.length, t0: bandT[0], dtS: 360, note: 'Int32 cells, then Float32 eta [time][cell] (model surge, m, from rest at 0)' }).padEnd(256, ' '));
  writeFileSync(`${outDir}/michael-coast-${tag}.bin`, Buffer.concat([head, Buffer.from(band.buffer), ...bandRows.map(r => Buffer.from(r.buffer))]));
}
console.log(JSON.stringify(summary.core), summary.verdict);
for (const [id, r] of Object.entries(res)) console.log(id, r.name.padEnd(18), 'model', r.model_peak, 'obs', r.obs_peak, 'miss', r.miss, 'lag', r.lag_h, 'h', CORE.includes(id) ? `loo ${r.loo_miss}` : '(far)');
