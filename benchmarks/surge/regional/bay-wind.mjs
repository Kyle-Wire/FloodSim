// EXP-2026-421: the modelled 10 m wind (hybrid H, EXP-418 blend R, as the 418 R / 420 b x1 line) read hourly at each
// measured-wind station, against the station's hourly vector mean (fetch-station-wind.py). No solve: forcing only.
//   node benchmarks/surge/regional/bay-wind.mjs <hurdat2.txt> <era5.bin> <outDir> [--blend-dx 28000] [--rm-scale 1] [--b-scale 1] [--tag x]
//        [--land-z0 <z0dir.bin> (EXP-422: directional land roughness from build-land-z0.py; each station takes its grid cell)] [--land-part all|vortex (EXP-423)]
// Writes <outDir>/<tag>.json (per station: hourly model and measured wind, window metrics) and <tag>-residuals.csv
// (one row per station-hour, residual = model - measured, m/s) with a sidecar <tag>-residuals.meta.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { prepareTrack, parseHurdat2, hybridForcing, OMEGA } from '../../../src/regional-surge.js';

const [, , hurdatPath, era5Path, outDir, ...rest] = process.argv;
const arg = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const blendDx = +arg('--blend-dx', 28000), rmScale = +arg('--rm-scale', 1), bScale = +arg('--b-scale', 1), mode = arg('--forcing', 'H'), tag = arg('--tag', `bay-wind-${mode}`);
mkdirSync(outDir, { recursive: true });
const T = prepareTrack(parseHurdat2(readFileSync(hurdatPath, 'utf8'), 'AL142018'));
if (rmScale !== 1) for (const p of T) p.rm *= rmScale;
if (bScale !== 1) for (const p of T) p.B *= bScale;
const b = readFileSync(era5Path), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()), plane = h.nt * h.ny * h.nx;
const all = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + 4 + n + 3 * plane * 4));
const bg = { ...h, t0: Date.parse(h.t0), dtH: h.dt_h, u10: all.subarray(0, plane), v10: all.subarray(plane, 2 * plane), msl: all.subarray(2 * plane) };
const W = JSON.parse(readFileSync(new URL('../data/michael-station-wind.json', import.meta.url), 'utf8')).stations;
const ids = Object.keys(W), m = ids.length;
// one "grid" row per station: nx = 1 column per station would mix lon/lat; use nx = m, ny = 1 is wrong too (lat per row).
// So one 1x1 grid per station.
const grids = ids.map(id => ({ nx: 1, ny: 1, lon: [W[id].lon], lat: [W[id].lat], f: [2 * OMEGA * Math.sin(W[id].lat * Math.PI / 180)] }));
const z0p = arg('--land-z0', null);
let z0At = () => null;
if (z0p) {
  const zb = readFileSync(z0p), zn = zb.readUInt32LE(0), zh = JSON.parse(zb.subarray(4, 4 + zn).toString()), N = zh.nx * zh.ny;
  const za = new Float32Array(zb.buffer.slice(zb.byteOffset + 4 + zn, zb.byteOffset + 4 + zn + 12 * N * 4));
  z0At = (S) => { const j = Math.floor((S.lat - zh.lat0) / zh.dlat), i = Math.floor((S.lon - zh.lon0) / zh.dlon); return Float32Array.from({ length: 12 }, (_, q) => za[q * N + j * zh.nx + i]); };
}
const F = grids.map((g, q) => ({ fn: hybridForcing(g, T, bg, mode, { blendDx, landZ0: z0At(W[ids[q]]), landZ0Part: arg('--land-part', 'all') }), out: { tx: [0], ty: [0], pa: [0], etaOpen: [0], ue: [0], vn: [0], wv: [0] } }));
const t0 = Date.parse('2018-10-08T00:00Z'), t1 = Date.parse('2018-10-11T06:00Z');
const res = {}, rows = [];
const dirFrom = (ue, vn) => (Math.atan2(-ue, -vn) * 180 / Math.PI + 360) % 360;
ids.forEach((id, q) => {
  const S = W[id], ser = [];
  for (let t = t0; t <= t1; t += 3.6e6) {
    const key = new Date(t).toISOString().slice(0, 13) + ':00Z';
    F[q].fn(t, F[q].out);
    const mo = { ue: F[q].out.ue[0], vn: F[q].out.vn[0], wv: F[q].out.wv[0] }, ob = S.hourly[key] ?? null;
    ser.push({ t: key, m: mo, o: ob });
    if (ob) rows.push([id, key, mo.ue - ob.ue, mo.vn - ob.vn, Math.hypot(mo.ue, mo.vn) - ob.spd, Math.hypot(mo.ue, mo.vn), ob.spd, dirFrom(mo.ue, mo.vn), dirFrom(ob.ue, ob.vn), mo.wv]);
  }
  res[id] = { name: S.name, lat: S.lat, lon: S.lon, source: S.source, last: S.last, series: ser };
});
// window metrics (proposal lines 3-4)
const win = (id, a, z) => res[id].series.filter(s => s.o && s.t >= a && s.t <= z);
const vmean = (L, f) => L.reduce((s, x) => s + f(x), 0) / L.length;
function metrics(id, a, z) {
  const L = win(id, a, z); if (!L.length) return null;
  const mu = vmean(L, x => x.m.ue), mv = vmean(L, x => x.m.vn), ou = vmean(L, x => x.o.ue), ov = vmean(L, x => x.o.vn);
  const ms = vmean(L, x => Math.hypot(x.m.ue, x.m.vn)), os = vmean(L, x => x.o.spd);
  let dd = dirFrom(mu, mv) - dirFrom(ou, ov); dd = ((dd + 540) % 360) - 180;
  return { n: L.length, from: L[0].t, to: L[L.length - 1].t, modelSpd: ms, obsSpd: os, ratio: ms / os, modelDir: dirFrom(mu, mv), obsDir: dirFrom(ou, ov), dirDiff: dd,
    modelOff: -mv, obsOff: -ov, offExcess: -mv + ov, vortexW: vmean(L, x => x.m.wv) };
}
const peak = { '8729108': '2018-10-10T18', '8729210': '2018-10-10T15', KPAM: '2018-10-10T18', KECP: '2018-10-10T18' };
const hh = (s, dH) => new Date(Date.parse(s + ':00Z') + dH * 3.6e6).toISOString().slice(0, 13) + ':00Z';
const out = { exp: 'FloodSim/EXP-2026-421', forcing: { mode, blendDx, rmScale, bScale, landZ0: z0p, landZ0Part: arg('--land-part', 'all') }, landfall: {}, forerunner: {} };
for (const [id, p] of Object.entries(peak)) out.landfall[id] = metrics(id, hh(p, -3), hh(p, 0));
for (const id of ids) out.forerunner[id] = metrics(id, '2018-10-09T00:00Z', '2018-10-10T06:00Z');
out.landfallLeads = Object.values(out.landfall).filter(x => x && x.offExcess > 3).length;
out.forerunnerLeads = Object.values(out.forerunner).filter(x => x && (x.ratio < 0.9 || Math.abs(x.dirDiff) > 30)).length;
out.stations = res;
writeFileSync(`${outDir}/${tag}.json`, JSON.stringify(out));
writeFileSync(`${outDir}/${tag}-residuals.csv`, 'station,time,res_ue,res_vn,res_spd,model_spd,obs_spd,model_dir_from,obs_dir_from,vortex_weight\n' + rows.map(r => r.map(x => typeof x === 'number' ? +x.toFixed(3) : x).join(',')).join('\n') + '\n');
writeFileSync(`${outDir}/${tag}-residuals.meta.json`, JSON.stringify({ residual: 'model minus measured 10 m wind; positive res_spd = model too strong', unit: 'm/s (directions deg, wind from)', group: 'station',
  measured_inputs: [], bucket: 'DEV', made_by: 'benchmarks/surge/regional/bay-wind.mjs (EXP-2026-421)', note: 'model = open-water 10-min wind; stations = pier/airfield exposure; 0.9-1.5 ratio band = right' }, null, 1));
const f = (x) => x == null ? '  -  ' : x.toFixed(1);
console.log('LANDFALL (3 h before gauge peak): id model_spd obs_spd ratio dir_m dir_o ddir off_m off_o excess wV');
for (const [id, x] of Object.entries(out.landfall)) console.log(id.padEnd(8), x ? [x.modelSpd, x.obsSpd, x.ratio, x.modelDir, x.obsDir, x.dirDiff, x.modelOff, x.obsOff, x.offExcess, x.vortexW].map(f).join(' ') + ` n${x.n}` : 'no obs');
console.log('FORERUNNER 9 Oct 00Z - 10 Oct 06Z:');
for (const [id, x] of Object.entries(out.forerunner)) console.log(id.padEnd(8), x ? [x.modelSpd, x.obsSpd, x.ratio, x.modelDir, x.obsDir, x.dirDiff, x.modelOff, x.obsOff, x.offExcess, x.vortexW].map(f).join(' ') + ` n${x.n}` : 'no obs');
console.log(`landfall leads ${out.landfallLeads}/4 (line >= 2), forerunner leads ${out.forerunnerLeads}/7 (line >= 4)`);
