// RT-4 draw (EXP-2026-108): rt3/draw.mjs copied; same pool, filters, seed 20261207 and walk order, with the per-state
// cap raised from 3 to 4. RT-2's 94 rows and RT-3's 46 rows (rt3/candidates.json, incl. the 8 EXP-2026-107 sites) come
// out again in their places, count toward their state's cap, and are not new; RT-1 and round 4 stay excluded by the
// filter. Each new passer is numbered on from 141 in walk order. It stops after --new new passers or at the pool's end.
// Uses ../.cache, which holds RT-3's original cache. Writes rt4/candidates.json (new passers only).
//   node benchmarks/rating/rt4/draw.mjs [--new 60]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { screenSite } from '../screen.mjs';
const RT2 = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'rt2', 'candidates.json'), 'utf8'));
const RT3 = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'rt3', 'candidates.json'), 'utf8'));
const OLD = [...RT2.rows, ...RT3.rows], oldIds = new Set(OLD.map(r => r.id));
import { referenceScatter } from '../score.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(here, '..', '.cache');
const API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections';
const SEED = 20261207, AREA = [5, 400], PER_STATE = 4, TILE = 4, FT = 0.3048, CFS = 0.028316846592;
const argv = process.argv.slice(2), NEW = Number(argv[argv.indexOf('--new') + 1] || 60) || 60;
const DIRECT = /mid-section|acoustic doppler|adcp|current meter|mean-section|velocity/i;

let last = 0;
async function get(url) {   // as ../screen.mjs get(): cached, one request at a time, 429 waits out Retry-After
  const file = path.join(CACHE, createHash('sha256').update(url).digest('hex') + '.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const apiKey = process.env.USGS_API_KEY;
  for (let i = 0; ; i++) {
    const wait = last + 400 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    last = Date.now();
    const r = await fetch(url, apiKey ? { headers: { 'X-Api-Key': apiKey } } : {});
    if (r.ok) { const d = await r.json(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, JSON.stringify(d)); return d; }
    if (i >= 6 || (r.status < 500 && r.status !== 429)) throw new Error(`${r.status} ${url}`);
    const after = +(r.headers.get('retry-after') ?? 0); process.stderr.write(`  ${r.status}: waiting ${after || 10 * (i + 1)} s\n`);
    await new Promise(res => setTimeout(res, 1000 * (after || 10 * (i + 1)) + 1000));
  }
}
async function all(url) { const out = []; for (let u = url; u;) { const d = await get(u); out.push(...(d.features ?? [])); u = d.links?.find(l => l.rel === 'next')?.href; } return out; }

// mulberry32 + Fisher-Yates over ids sorted as strings (REGISTRATION.md step 4)
function shuffle(ids, seed) {
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const s = [...ids].sort(); for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; } return s;
}

const pick = (p, names) => { for (const n of names) if (p[n] !== undefined) return p[n]; return undefined; };

async function pool() {
  const sites = new Map();
  for (let lon = -125; lon < -66; lon += TILE) for (let lat = 24; lat < 50; lat += TILE) {
    const bb = [lon, lat, Math.min(lon + TILE, -66), Math.min(lat + TILE, 50)].join(',');
    const ts = await all(`${API}/time-series-metadata/items?bbox=${bb}&parameter_code=00060&limit=1000&f=json`);
    const withQ = new Set(ts.map(f => f.properties?.monitoring_location_id).filter(Boolean));
    if (!withQ.size) continue;
    for (const f of await all(`${API}/monitoring-locations/items?bbox=${bb}&site_type_code=ST&limit=1000&f=json`)) {
      const p = f.properties ?? {}, id = p.id ?? f.id;
      if (!id || !withQ.has(id)) continue;
      sites.set(id, { ...p, id, lon: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1] });
    }
    process.stderr.write(`tile ${bb}: ${sites.size} sites with discharge so far\n`);
  }
  return [...sites.values()];
}

async function main() {
  const exclude = new Set(JSON.parse(fs.readFileSync(path.join(here, '..', 'rt2', 'exclude-round4.json'), 'utf8')).map(s => 'USGS-' + s));
  for (const r of JSON.parse(fs.readFileSync(path.join(here, '..', 'candidates.json'), 'utf8')).rows) exclude.add(r.id);   // RT-1's screened sites
  const P = await pool();
  const keys = Object.keys(P[0] ?? {});
  const methodKey = ['altitude_method_code', 'altitude_method'].find(k => keys.includes(k)), acyKey = ['altitude_accuracy'].find(k => keys.includes(k));
  const stateKey = ['state_name', 'state_code', 'state'].find(k => keys.includes(k));
  if (!methodKey || !acyKey || !stateKey) throw new Error(`site fields not found (method ${methodKey}, accuracy ${acyKey}, state ${stateKey}); keys: ${keys.join(', ')}`);
  const why = {};
  const fails = (s) => {
    if (!(s.drainage_area >= AREA[0] && s.drainage_area <= AREA[1])) return 'drainage area';
    if (s.vertical_datum !== 'NAVD88') return 'datum not NAVD88';
    const acy = Number(s[acyKey]); if (s[acyKey] == null || s[acyKey] === '' || !(acy <= 1.0)) return 'altitude accuracy > 1 ft or blank';
    if (/^[MNR]$/i.test(String(s[methodKey] ?? '').trim())) return 'altitude from a map, DEM or reported';
    if (!(s.altitude > -1000)) return 'no altitude';
    if (exclude.has(s.id)) return 'spent (round 4 or RT-1)';
    return null;
  };
  const kept = P.filter(s => { const w = fails(s); if (w) why[w] = (why[w] ?? 0) + 1; return !w; });
  const byId = new Map(kept.map(s => [s.id, s])), order = shuffle(kept.map(s => s.id), SEED);
  process.stderr.write(`pool ${P.length}; after the metadata filters ${kept.length}; excluded: ${JSON.stringify(why)}\n`);
  const rows = [], perState = {}, screened = [];
  let nNew = 0, nOld = 0, nSeen = 0;
  for (const id of order) {
    if (nNew >= NEW) break;
    const s = byId.get(id), st = String(s[stateKey]);
    if (++nSeen % 100 === 0) process.stderr.write(`walked ${nSeen} of ${order.length}; ${nNew} new\n`);
    if ((perState[st] ?? 0) >= PER_STATE) { screened.push({ id, out: 'state full' }); continue; }
    let m; try { m = await screenSite(id); } catch (e) { screened.push({ id, out: 'error: ' + e.message }); continue; }
    const base = { id, name: s.monitoring_location_name, state: st, areaMi2: s.drainage_area, datum: s.vertical_datum, altitudeFt: s.altitude, acyFt: Number(s[acyKey]), method: s[methodKey], lon: s.lon, lat: s.lat, ...m };
    if (!(m.direct >= 10)) { screened.push({ id, out: 'fewer than 10 direct' }); continue; }
    if (!(m.nPeaks >= 10)) { screened.push({ id, out: 'fewer than 10 peaks' }); continue; }
    if (!(m.aboveHalfQ2 >= 3)) { screened.push({ id, out: 'fewer than 3 at or above Q2/2' }); continue; }
    // the reference scatter on the direct measurements (the same visits screenSite counted, cached)
    const fm = (await all(`${API}/field-measurements/items?monitoring_location_id=${id}&limit=10000&f=json`)).map(f => f.properties);
    const v = new Map();
    for (const p of fm) { if (+p.year < 2010) continue; const x = v.get(p.field_visit_id) ?? {}; v.set(p.field_visit_id, x);
      if (p.parameter_code === '00060' && p.reading_type === 'Discharge') Object.assign(x, { q: +p.value * CFS, how: p.observing_procedure, rated: p.measurement_rated });
      if (p.parameter_code === '00065' && p.reading_type === 'MeanGageHeight') x.gh = +p.value * FT; }
    const ms = [...v.values()].filter(x => Number.isFinite(x.q) && Number.isFinite(x.gh) && x.q > 0 && DIRECT.test(x.how ?? '') && !/poor/i.test(x.rated ?? '')).sort((a, b) => a.q - b.q);
    const scatter = referenceScatter(ms);
    if (!(scatter <= 0.15)) { screened.push({ id, out: `reference scatter ${Number.isFinite(scatter) ? scatter.toFixed(3) : '?'} m` }); continue; }
    perState[st] = (perState[st] ?? 0) + 1;
    if (oldIds.has(id)) { nOld++; screened.push({ id, out: 'passed (RT-2 or RT-3 row)' }); continue; }
    nNew++; rows.push({ ...base, scatterM: +scatter.toFixed(3), drawRank: OLD.length + nNew });
    screened.push({ id, out: 'passed' });
    process.stderr.write(`${OLD.length + nNew}. ${id} ${s.monitoring_location_name} (${st}) direct ${m.direct}, ≥Q2/2 ${m.aboveHalfQ2}, scatter ${scatter.toFixed(3)} m\n`);
  }
  if (nOld !== OLD.length) process.stderr.write(`WARNING: ${nOld} of the ${OLD.length} RT-2 and RT-3 rows came out again
`);
  fs.writeFileSync(path.join(here, 'candidates.json'), JSON.stringify({ made: new Date().toISOString(), seed: SEED, perState: PER_STATE, oldRowsAgain: nOld, oldRows: OLD.length, pool: P.length, afterFilters: kept.length, excluded: why,
    fields: { method: methodKey, accuracy: acyKey, state: stateKey }, rows, screened }, null, 1));
  console.log(`${rows.length} new candidates (RT-2 and RT-3 rows again: ${nOld} of ${OLD.length}) of ${screened.length} screened → rt4/candidates.json`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
