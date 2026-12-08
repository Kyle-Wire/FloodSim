import fs from 'node:fs';
import { loadBed3, bed3Predict } from '../../../../src/bed3.js';
await loadBed3();
const R = new URL('../../../rating/rt3/', import.meta.url).pathname;
const cand = JSON.parse(fs.readFileSync(R + 'candidates.json'));
const pool = Object.fromEntries([...cand.rows, ...JSON.parse(fs.readFileSync(new URL('../../../rating/rt2/candidates.json', import.meta.url).pathname)).rows].filter(x=>x&&x.id).map(x => [x.id.replace('USGS-', ''), x]));
const inter = JSON.parse(fs.readFileSync(R + 'intermediate.json')).sites.filter(s => s.scored);
const b3 = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('../../../rating/bed3/results/2026-12-08_005256/bed3-dev.json', import.meta.url).pathname)).gauges.map(g => [g.id, g]));
const BR = { '010965852': 23, '01672500': 16, '03202750': 70, '03307000': 6, '03431060': 24, '05063398': 14, '06836500': 12, '06923250': 0, '13047600': 2 };
const out = [];
for (const s of inter) {
  const d = JSON.parse(fs.readFileSync(R + `results/${s.id}.json`)); const p = pool[s.id]; const g = b3[s.id];
  if (!p) { console.error('no pool', s.id); }
  const lat = p?.lat, lon = p?.lon, alt = p ? p.altitudeFt * 0.3048 : NaN, q2 = g?.Q2 ?? d.q2;
  const at = (r) => bed3Predict({ areaKm2: s.areaKm2, q2, q: r * q2, lat, lon, alt });
  const ms = d.measurements, minObs = Math.min(...ms.map(m => m.obs));
  const sc = ms.filter(m => m.e != null);
  const qtop = Math.max(...d.levels.map(l => l.q));
  out.push({ id: s.id, state: s.state, error: s.error, areaKm2: s.areaKm2, slope: s.slope, q2, qMean: d.qMean, qtop, lat, lon, alt,
    bedLow: d.reference.modelBedLowM, minObs, hidden: Math.max(0, d.reference.modelBedLowM - minObs), deficit: d.reference.modelBedLowM - minObs,
    underBedShare: d.reference.measuredUnderBed.all / ms.length,
    bridge: s.id in BR ? 1 : 0, xg: BR[s.id] ?? 1e4, Wm: g?.Wm, Dm: g?.Dm, W3bf: g?.W3, D3bf: g?.D3,
    D3_05: at(0.05).D, D3_10: at(0.10).D, D3_20: at(0.20).D, W3_10: at(0.10).W, D3_qmean: bed3Predict({ areaKm2: s.areaKm2, q2, q: d.qMean, lat, lon, alt }).D,
    meas: sc.map(m => ({ q: m.q, obs: m.obs, model: m.model, e: m.e })) });
}
fs.writeFileSync(new URL('./c2-sites.json', import.meta.url).pathname, JSON.stringify(out, null, 1));
console.table(out.map(o => ({ id: o.id, st: o.state.slice(0, 5), err: o.error, def: +o.deficit.toFixed(2), D10: +o.D3_10.toFixed(2), Dqm: +o.D3_qmean.toFixed(2), Dbf: o.D3bf?.toFixed(2), br: o.bridge, S: o.slope.toFixed(4), qt_q2: (o.qtop / o.q2).toFixed(1) })));
