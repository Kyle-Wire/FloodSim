// Regional surge at tide gauges for one storm, on several cores (EXP-2026-415, -416). The scoring recipe is the one
// frozen in EXP-2026-414 (run-michael.mjs with --forcing): total level = model surge + predicted tide + background,
// background = mean(observed - predicted - model surge) over a pre-storm window; peak in the scoring window; core
// median |miss| against the leave-one-out gauge (nearest other core gauge's observed peak).
//   node benchmarks/surge/regional/run-regional.mjs <grid.bin> <hurdat2.txt> <era5.bin> <outDir> --storm michael|sandy
//        [--forcing H|E|V] [--tag x] [--workers 4] [--wind-scale 1] [--cd-cap 0.0025] [--blend-dx 0 (m, EXP-418)] [--rm-scale 1 (EXP-419)] [--b-scale 1 (EXP-420)] [--coast-series]
//        [--land-z0 <z0dir.bin> (EXP-422/423: directional land roughness on this grid, build-land-z0.py)] [--land-part all|vortex]
//        [--ckpt <file> (EXP-420 c: state every 6 model hours; rerun with the same --ckpt to resume from it)]
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { makeGrid, prepareTrack, parseHurdat2, stableDt } from '../../../src/regional-surge.js';
import { runStormParallel } from '../../../src/regional-surge-parallel.js';

const [, , gridPath, hurdatPath, era5Path, outDir, ...rest] = process.argv;
const arg = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const storm = arg('--storm', 'michael'), mode = arg('--forcing', 'H'), tag = arg('--tag', `${storm}-${mode}`);
const workers = +arg('--workers', 4), windScale = +arg('--wind-scale', 1), cdCap = +arg('--cd-cap', 0.0025), blendDx = +arg('--blend-dx', 0), rmScale = +arg('--rm-scale', 1), bScale = +arg('--b-scale', 1);

// Storm set-ups. Michael = EXP-2026-414 exactly. Sandy = EXP-2026-416 (frozen in its proposal before any run).
const STORMS = {
  michael: { id: 'AL142018', coops: 'michael-coops-series.json', core: ['8727520', '8728690', '8729108', '8729210'], region: [],
    t0: '2018-10-05T00:00Z', t1: '2018-10-11T06:00Z', bg: ['2018-10-06T00:00Z', '2018-10-08T00:00Z'], win: ['2018-10-09T12:00Z', '2018-10-11T06:00Z'] },
  sandy: { id: 'AL182012', coops: 'sandy-coops-series.json', core: ['8518750', '8516945', '8534720', '8536110'], region: ['8545240', '8551910', '8557380'],
    t0: '2012-10-24T00:00Z', t1: '2012-10-30T12:00Z', bg: ['2012-10-25T00:00Z', '2012-10-26T12:00Z'], win: ['2012-10-28T12:00Z', '2012-10-30T12:00Z'] },
};
const S = STORMS[storm]; if (!S) throw new Error(`unknown storm ${storm}`);
mkdirSync(outDir, { recursive: true });
function readGrid(p) {
  const b = readFileSync(p), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString());
  return { ...h, z: new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + h.nx * h.ny * 4)) };
}
const H = readGrid(gridPath), g = makeGrid(H);
const T = prepareTrack(parseHurdat2(readFileSync(hurdatPath, 'utf8'), S.id));
if (rmScale !== 1) for (const p of T) p.rm *= rmScale; // EXP-419: vortex size input budget
if (bScale !== 1) for (const p of T) p.B *= bScale; // EXP-420: outer profile (Rmax held as fitted)
const CO = Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL(`../data/${S.coops}`, import.meta.url), 'utf8')).stations).filter(([, s]) => s.obs.t.length && s.pred.t.length));
const ms = (s) => Date.parse(s.replace(' ', 'T') + 'Z'), D = (s) => Date.parse(s);
const inside = (s) => s.lon > g.lon0 && s.lon < g.lon0 + g.nx * g.dlon && s.lat > g.lat0 && s.lat < g.lat0 + g.ny * g.dlat;

// gauge cell: nearest cell with bed below -0.5 m (EXP-412 A1)
const gauge = {};
for (const [id, s] of Object.entries(CO)) {
  if (!inside(s)) continue;
  let best = null;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i; if (!g.mask[k] || g.z[k] > -0.5) continue;
    const d = Math.hypot((g.lon[i] - s.lon) * Math.cos(s.lat * Math.PI / 180), g.lat[j] - s.lat) * 111.2;
    if (!best || d < best.d) best = { k, d, i, j };
  }
  gauge[id] = { ...best, name: s.name, series: [] };
}
const t0 = D(S.t0), t1 = D(S.t1), dt = stableDt(g);
console.log(`${storm} ${mode} x${windScale} cap ${cdCap}: grid ${g.nx}x${g.ny}, dt ${dt.toFixed(2)} s, ${((t1 - t0) / 1000 / dt) | 0} steps, ${workers} workers`);
const band = rest.includes('--coast-series') ? Int32Array.from([...g.z.keys()].filter(k => g.mask[k] && g.z[k] > -3 && g.z[k] < 6)) : null, bandRows = [], bandT = [];
const b = readFileSync(era5Path), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()), plane = h.nt * h.ny * h.nx;
const all = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + 3 * plane * 4));
const bg = { ...h, t0: Date.parse(h.t0), dtH: h.dt_h, u10: all.subarray(0, plane), v10: all.subarray(plane, 2 * plane), msl: all.subarray(2 * plane) };
// EXP-2026-420 arm c: checkpoint every 6 model hours; a rerun with the same --ckpt resumes bit for bit (runStormParallel resume)
const z0p = arg('--land-z0', null);
let landZ0 = null;
if (z0p) {
  const zb = readFileSync(z0p), zn = zb.readUInt32LE(0), zh = JSON.parse(zb.subarray(4, 4 + zn).toString());
  if (zh.nx !== g.nx || zh.ny !== g.ny || Math.abs(zh.lon0 - H.lon0) > 1e-9 || Math.abs(zh.lat0 - H.lat0) > 1e-9) throw new Error('land z0 file is for another grid');
  landZ0 = new Float32Array(zb.buffer.slice(zb.byteOffset + 4 + zn, zb.byteOffset + 4 + zn + 12 * g.nx * g.ny * 4));
}
const ckpt = arg('--ckpt', null), KS = ['eta', 'qx', 'qy', 'etaMax', 'tMax'];
if (ckpt && rest.includes('--coast-series')) throw new Error('--ckpt does not keep the coast series; run without one of them');
let resume = null, nSamp = 0;
if (ckpt && existsSync(ckpt)) {
  const cb = readFileSync(ckpt), cn = cb.readUInt32LE(0), ch = JSON.parse(cb.subarray(4, 4 + cn).toString()), N = g.nx * g.ny;
  if (ch.nx !== g.nx || ch.ny !== g.ny || ch.tag !== tag) throw new Error('checkpoint is for another grid or tag');
  const f = new Float64Array(cb.buffer.slice(cb.byteOffset + 4 + cn)); resume = { t: ch.t };
  KS.forEach((k, q) => { resume[k] = f.subarray(q * N, (q + 1) * N); });
  for (const [id, sr] of Object.entries(ch.series)) gauge[id].series = sr;
  nSamp = ch.nSamp; console.log(`resuming from model hour ${(ch.t / 3600).toFixed(2)}`);
}
const saveCkpt = (s) => {
  const hb = Buffer.from(JSON.stringify({ tag, nx: g.nx, ny: g.ny, t: s.t, nSamp, series: Object.fromEntries(Object.entries(gauge).map(([id, G]) => [id, G.series])) }));
  const pad = Buffer.alloc((8 - ((hb.length + 4) % 8)) % 8, 32), len = Buffer.alloc(4); len.writeUInt32LE(hb.length + pad.length);
  writeFileSync(ckpt + '.tmp', Buffer.concat([len, hb, pad, ...KS.map(k => Buffer.from(Float64Array.from(s[k]).buffer))])); renameSync(ckpt + '.tmp', ckpt);
};
const wall0 = Date.now();
const st = await runStormParallel(g, T, t0, t1, { dt, workers, sampleS: 360, forcing: { kind: 'hybrid', mode, bg, windScale, cdCap, blendDx, landZ0, landZ0Part: arg('--land-part', 'all') }, resume,
  onProgress: (f) => console.log(`progress ${(100 * f).toFixed(1)} %  ${((Date.now() - wall0) / 1000).toFixed(0)} s`),
  onSample: (t, s) => { for (const G of Object.values(gauge)) G.series.push([t, s.eta[G.k]]); if (ckpt && ++nSamp % 60 === 0) saveCkpt(s); if (band) { bandT.push(t); const r = new Float32Array(band.length); for (let q = 0; q < band.length; q++) r[q] = s.eta[band[q]]; bandRows.push(r); } } });
const wallS = (Date.now() - wall0) / 1000;
console.log(`ran in ${wallS.toFixed(0)} s`);

const interp = (ts, vs, t) => { let k = ts.findIndex(x => x >= t); if (k <= 0) return vs[Math.max(0, k)]; const w = (t - ts[k - 1]) / (ts[k] - ts[k - 1]); return vs[k - 1] + w * (vs[k] - vs[k - 1]); };
const w0 = D(S.win[0]), w1 = D(S.win[1]), res = {};
for (const [id, G] of Object.entries(gauge)) {
  const c = CO[id], pt = c.pred.t.map(ms), pv = c.pred.v, ot = c.obs.t.map(ms), ov = c.obs.v;
  const mt_ = G.series.map(x => x[0]), mv_ = G.series.map(x => x[1]);
  const pre = ot.map((t, k) => [t, ov[k]]).filter(([t, v]) => v !== null && t >= D(S.bg[0]) && t < D(S.bg[1]));
  const anom = pre.reduce((a, [t, v]) => a + v - interp(pt, pv, t) - interp(mt_, mv_, t), 0) / pre.length;
  const model = G.series.map(([t, e]) => [t, e + interp(pt, pv, t) + anom]);
  const mw = model.filter(([t]) => t >= w0 && t <= w1), pk = mw.reduce((a, q) => (q[1] > a[1] ? q : a));
  const obs = ot.map((t, k) => [t, ov[k]]).filter(([t, v]) => v !== null && t >= w0 && t <= w1), opk = obs.reduce((a, q) => (q[1] > a[1] ? q : a));
  // complete = no gap over 1 h in the scoring window (Sandy Hook's gauge failed near its peak)
  let gap = 0; for (let k = 1; k < obs.length; k++) gap = Math.max(gap, obs[k][0] - obs[k - 1][0]);
  gap = Math.max(gap, obs.length ? obs[0][0] - w0 : Infinity, obs.length ? w1 - obs[obs.length - 1][0] : Infinity);
  res[id] = { name: G.name, cell_km: +G.d.toFixed(2), bed: +g.z[G.k].toFixed(2), anomaly: +anom.toFixed(3), obs_complete: gap <= 3.6e6,
    model_peak: +pk[1].toFixed(3), model_peak_utc: new Date(pk[0]).toISOString(), obs_peak: +opk[1].toFixed(3), obs_peak_utc: new Date(opk[0]).toISOString(),
    miss: +(pk[1] - opk[1]).toFixed(3), lag_h: +((pk[0] - opk[0]) / 3.6e6).toFixed(2), surge_peak: +Math.max(...G.series.filter(([t]) => t >= w0).map(x => x[1])).toFixed(3),
    series: { t: model.map(x => new Date(x[0]).toISOString()), model: model.map(x => +x[1].toFixed(3)), surge: G.series.map(x => +x[1].toFixed(3)),
      obs_t: c.obs.t, obs: c.obs.v, pred: c.pred.v } };
}
const km = (a, q) => Math.hypot((CO[a].lon - CO[q].lon) * Math.cos(CO[a].lat * Math.PI / 180), CO[a].lat - CO[q].lat) * 111.2;
for (const id of S.core) { const o = S.core.filter(x => x !== id).sort((a, q) => km(id, a) - km(id, q))[0]; res[id].loo_gauge = o; res[id].loo_miss = +(res[o].obs_peak - res[id].obs_peak).toFixed(3); }
const med = (v) => { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const core = S.core.map(id => res[id]);
const summary = { storm, tag, forcing: mode, windScale, cdCap, blendDx, landZ0: z0p, landZ0Part: z0p ? arg('--land-part', 'all') : null, workers, wall_s: +wallS.toFixed(0), grid: { nx: g.nx, ny: g.ny, dlon: H.dlon, lon0: H.lon0, lat0: H.lat0, source: H.source }, dt,
  core: { model_median_abs: +med(core.map(r => Math.abs(r.miss))).toFixed(3), model_lean: +med(core.map(r => r.miss)).toFixed(3), loo_median_abs: +med(core.map(r => Math.abs(r.loo_miss))).toFixed(3), median_abs_lag_h: +med(core.map(r => Math.abs(r.lag_h))).toFixed(2) },
  region: Object.fromEntries(S.region.filter(id => res[id]).map(id => [id, { name: res[id].name, miss: res[id].miss, cell_km: res[id].cell_km }])),
  far: Object.fromEntries(Object.keys(res).filter(id => !S.core.includes(id) && !S.region.includes(id)).map(id => [id, res[id].obs_complete ? res[id].miss : `${res[id].miss} (obs incomplete)`])) };
summary.core.gain_m = +(summary.core.loo_median_abs - summary.core.model_median_abs).toFixed(3);
summary.verdict = summary.core.model_median_abs <= 0.30 && summary.core.gain_m >= 0.0508 ? 'PASS' : 'FAIL';
writeFileSync(`${outDir}/${storm}-regional-${tag}.json`, JSON.stringify({ summary, gauges: res }));
const pkF = new Float32Array(st.etaMax), tm = new Float32Array(Array.from(st.tMax, x => x / 3600));
writeFileSync(`${outDir}/${storm}-etamax-${tag}.bin`, Buffer.concat([Buffer.from(pkF.buffer), Buffer.from(tm.buffer)]));
if (band) {
  const head = Buffer.from(JSON.stringify({ n: band.length, nt: bandT.length, t0: bandT[0], dtS: 360, note: 'Int32 cells, then Float32 eta [time][cell] (model surge, m, from rest at 0)' }).padEnd(256, ' '));
  writeFileSync(`${outDir}/${storm}-coast-${tag}.bin`, Buffer.concat([head, Buffer.from(band.buffer), ...bandRows.map(r => Buffer.from(r.buffer))]));
}
console.log(JSON.stringify(summary.core), summary.verdict);
for (const id of [...S.core, ...S.region, ...Object.keys(res).filter(x => !S.core.includes(x) && !S.region.includes(x))]) { const r = res[id]; if (r) console.log(id, r.name.padEnd(18), 'model', r.model_peak, 'obs', r.obs_peak, 'miss', r.miss, 'lag', r.lag_h, 'h', S.core.includes(id) ? `loo ${r.loo_miss}` : S.region.includes(id) ? '(region)' : '(far)', r.obs_complete ? '' : 'OBS INCOMPLETE', `cell ${r.cell_km} km bed ${r.bed}`); }
