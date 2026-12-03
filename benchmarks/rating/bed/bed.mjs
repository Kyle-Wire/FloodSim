// BED-1 (PROTOCOL.md): the Bieger nationwide bankfull curve against USGS channel measurements near bankfull, on gauges
// RT-2 screened but does not score. Cached replies (../.cache). Writes bed/results.json.
//   node benchmarks/rating/bed/bed.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { bankfull, CURVES } from '../../../src/bathymetry.js';

const here = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(here, '..', '.cache');
const API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections', FT = 0.3048, CFS = 0.028316846592, MI2 = 2.58999;
let last = 0;
async function get(url) {
  const file = path.join(CACHE, createHash('sha256').update(url).digest('hex') + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const apiKey = process.env.USGS_API_KEY;
  for (let i = 0; ; i++) {
    const wait = last + 400 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); last = Date.now();
    const r = await fetch(url, apiKey ? { headers: { 'X-Api-Key': apiKey } } : {});
    if (r.ok) { const d = await r.json(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, JSON.stringify(d)); return d; }
    if (i >= 6 || (r.status < 500 && r.status !== 429)) throw new Error(`${r.status} ${url}`);
    const after = +(r.headers.get('retry-after') ?? 0); await new Promise(res => setTimeout(res, 1000 * (after || 10 * (i + 1)) + 1000));
  }
}
async function all(url) { const out = []; for (let u = url; u;) { const d = await get(u); out.push(...(d.features ?? [])); u = d.links?.find(l => l.rel === 'next')?.href; } return out; }
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };

async function main() {
  const cand = JSON.parse(fs.readFileSync(path.join(here, '..', 'rt2', 'candidates.json'), 'utf8'));
  const rt2 = new Set(JSON.parse(fs.readFileSync(path.join(here, '..', 'rt2', 'sites.json'), 'utf8')).sites.map(s => 'USGS-' + s.id));
  for (const r of cand.rows) rt2.add(r.id);   // every RT-2 candidate, site or reserve, is left out
  const pool = cand.screened.filter(s => /fewer than 3 at or above|reference scatter/.test(s.out) && !rt2.has(s.id)).map(s => s.id);
  const out = []; let keysShown = false;
  for (const id of pool) {
    try {
      const loc = (await get(`${API}/monitoring-locations/items/${id}?f=json`)).properties;
      const peaks = (await all(`${API}/peaks/items?monitoring_location_id=${id}&parameter_code=00060&limit=1000&f=json`)).map(f => f.properties).filter(p => +p.water_year >= 1990 && Number.isFinite(+p.value)).map(p => +p.value);
      if (peaks.length < 10 || !(loc.drainage_area > 0)) continue;
      const q2 = median(peaks) * CFS;
      const cm = (await all(`${API}/channel-measurements/items?monitoring_location_id=${id}&limit=10000&f=json`)).map(f => f.properties);
      if (!cm.length) continue;
      const keys = Object.keys(cm[0]);
      const kW = keys.find(k => /width/i.test(k)), kA = keys.find(k => /area/i.test(k)), kQ = keys.find(k => /flow|discharge/i.test(k) && !/unit/i.test(k)), kT = keys.find(k => /^time$|date/i.test(k));
      if (!keysShown) { console.error(`channel-measurements fields: ${keys.join(', ')} → width ${kW}, area ${kA}, flow ${kQ}, time ${kT}`); keysShown = true; }
      if (!kW || !kA || !kQ) throw new Error(`fields not found: ${keys.join(', ')}`);
      const near = cm.filter(m => (!kT || String(m[kT]).slice(0, 4) >= '2010') && +m[kQ] * CFS >= 0.5 * q2 && +m[kQ] * CFS <= 1.5 * q2 && +m[kW] > 0 && +m[kA] > 0);
      if (near.length < 2) continue;
      const Wm = median(near.map(m => +m[kW] * FT)), Am = median(near.map(m => +m[kA] * FT * FT)), Dm = Am / Wm;
      const { W, D } = bankfull(loc.drainage_area * MI2, CURVES.USA);
      out.push({ id, state: loc.state_name, areaKm2: +(loc.drainage_area * MI2).toFixed(1), q2: +q2.toFixed(2), n: near.length, Wm: +Wm.toFixed(2), Dm: +Dm.toFixed(2), Wb: +W.toFixed(2), Db: +D.toFixed(2), rW: +(Wm / W).toFixed(3), rD: +(Dm / D).toFixed(3), rA: +(Am / (W * D)).toFixed(3) });
      const o = out.at(-1); console.log(`${o.id} ${o.state}: n ${o.n}, rW ${o.rW}, rD ${o.rD}, rA ${o.rA}`);
    } catch (e) { console.error(`${id}: ${e.message}`); }
  }
  const m = (k) => +median(out.map(o => o[k])).toFixed(3), spread = (k) => [+pct(out.map(o => o[k]), 0.1).toFixed(3), +pct(out.map(o => o[k]), 0.9).toFixed(3)];
  const n = out.length, rA = m('rA'), scale = n < 30 ? null : rA >= 0.75 && rA <= 1.33 ? { W: 1, D: 1 } : { W: m('rW'), D: m('rD') };
  const res = { made: new Date().toISOString(), counted: n, pool: pool.length, median: { rW: m('rW'), rD: m('rD'), rA }, p10p90: { rW: spread('rW'), rD: spread('rD'), rA: spread('rA') },
    rule: n < 30 ? 'fewer than 30 gauges: no scale, B uses the curve as it is' : scale.W === 1 ? 'median rA within 0.75-1.33: the curve as it is' : 'scaled by the median rW and rD', scale, gauges: out };
  fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify(res, null, 1));
  console.log(`\nBED-1: ${n} gauges; median rW ${res.median.rW}, rD ${res.median.rD}, rA ${rA} → ${res.rule}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
