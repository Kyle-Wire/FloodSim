// NBI-1 (PROTOCOL.md): National Bridge Inventory waterway structures along each DEV river's NHD main stem,
// matched against the OSM structures the site screen found. CPU and network only; no model runs.
// usage: node benchmarks/rating/nbi/nbi-check-fixed.mjs [--log <file>]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const NLDI = 'https://api.water.usgs.gov/nldi/linked-data';
const NBI = ['https://geo.dot.gov/server/rest/services/Hosted/National_Bridge_Inventory/FeatureServer/0/query',
  'https://services.arcgis.com/xOi1kZaI0eWDREZv/ArcGIS/rest/services/NTAD_National_Bridge_Inventory/FeatureServer/0/query'];
const CACHE = path.join(here, '.cache');  // NLDI/NBI answers reused
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const logArg = process.argv.indexOf('--log'); const LOG = logArg > 0 ? process.argv[logArg + 1] : null;
const log = m => { const l = `${new Date().toISOString()} ${m}`; console.log(l); if (LOG) fs.appendFileSync(LOG, l + '\n'); };

async function cached(key, fn) {
  const f = path.join(CACHE, key.replace(/[^\w.-]+/g, '_') + '.json');
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const d = await fn(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); return d;
}
async function json(url, init) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, init); if (r.ok) return await r.json(); if (i >= 3) throw new Error(`${r.status} ${url.slice(0, 140)}`); }
    catch (e) { if (i >= 3) throw e; }
    await new Promise(res => setTimeout(res, 5000 * (i + 1)));
  }
}
const R = 6371000, rad = Math.PI / 180;
const xy = ([lon, lat], lat0) => [lon * rad * R * Math.cos(lat0 * rad), lat * rad * R];
// FIX (8 Dec): the old chain() (as in ../check-sites.mjs) walked UM and DM point sets outward from the gauge. When the gauge's
// own flowline is longer than the navigation distance, UM and DM return the SAME single flowline, so both halves covered the
// same ground and along() always picked the upstream copy (s < 0): nothing could ever be downstream. Here the stem is one
// polyline in flow order, built by joining flowline end points, and s is measured from the gauge's projection onto it (+ downstream).
function chain(up, down, gauge, comid) {
  const lat0 = gauge[1];
  const coords = f => f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : f.geometry.coordinates;
  const id = f => String(f.properties?.nhdplus_comid ?? f.properties?.comid ?? '');
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
  const all = [...up, ...down]; const startF = all.find(f => id(f) === String(comid)) ?? down[0] ?? up[0];
  let pts = [...coords(startF)]; const used = new Set([id(startF)]);
  for (let grow = true; grow;) { grow = false;
    for (const f of down) if (!used.has(id(f)) && same(coords(f)[0], pts.at(-1))) { pts.push(...coords(f).slice(1)); used.add(id(f)); grow = true; }
    for (const f of up) if (!used.has(id(f)) && same(coords(f).at(-1), pts[0])) { pts = [...coords(f).slice(0, -1), ...pts]; used.add(id(f)); grow = true; } }
  const P = pts.map(p => xy(p, lat0)); let s = 0; const line = P.map((p, i) => { if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); return { p, s }; });
  const s0 = along(line, xy(gauge, lat0)).s; for (const q of line) q.s -= s0;
  return { line, lat0, pts, joined: used.size, total: new Set(all.map(id)).size };
}
function along(line, pt) {
  let best = { d: Infinity, s: NaN };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((pt[0] - a.p[0]) * dx + (pt[1] - a.p[1]) * dy) / L2));
    const d = Math.hypot(a.p[0] + t * dx - pt[0], a.p[1] + t * dy - pt[1]);
    if (d < best.d) best = { d, s: a.s + t * (b.s - a.s) };
  }
  return best;
}
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
function spearman(x, y) {
  const rank = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(v.length);
    for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
  const a = rank(x), b = rank(y), ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
  let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return n / Math.sqrt(da * db);
}

const FIELDS = 'structure_,features_d,facility_c,service_un,structur_1,structur_2,max_span_l,bridge_len,waterway_e,channel_co,year_built,latdd,longdd';
async function nbi(bbox) {
  const q = new URLSearchParams({ where: '1=1', geometry: bbox.join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
    spatialRel: 'esriSpatialRelIntersects', outFields: FIELDS, returnGeometry: 'true', f: 'json', resultRecordCount: '2000' });
  let err;
  for (const u of NBI) { try { const d = await json(`${u}?${q}`); if (d.features) return { src: u, features: d.features }; err = new Error(JSON.stringify(d).slice(0, 200)); } catch (e) { err = e; } }
  throw err;
}
async function osmOn(line, lat0, pts, sid) {
  const lons = pts.map(p => p[0]), lats = pts.map(p => p[1]), pad = 0.001;
  const bb = [Math.min(...lats) - pad, Math.min(...lons) - pad, Math.max(...lats) + pad, Math.max(...lons) + pad].map(v => v.toFixed(5)).join(',');
  const q = `[out:json][timeout:90];(
    node["waterway"~"^(dam|weir|lock_gate|waterfall|rapids)$"](${bb}); way["waterway"~"^(dam|weir|lock_gate)$"](${bb});
    way["waterway"]["tunnel"~"culvert|yes"](${bb}); way["bridge"]["bridge"!="no"](${bb}););out tags geom;`;
  const d = await cached(`overpass ${sid}`, () => json(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'FloodSim-benchmark/1.0' } }));
  const found = [];
  for (const e of d.elements ?? []) {
    const geom = e.type === 'node' ? [[e.lon, e.lat]] : (e.geometry ?? []).map(g => [g.lon, g.lat]); if (!geom.length) continue;
    const t = e.tags ?? {}; let kind = null;
    if (/^(dam|weir|lock_gate|waterfall|rapids)$/.test(t.waterway ?? '')) kind = t.waterway;
    else if (t.waterway && /culvert|yes/.test(t.tunnel ?? '')) kind = 'culvert';
    else if (t.bridge && t.bridge !== 'no' && !t.waterway) kind = 'bridge';
    if (!kind) continue;
    const near = geom.map(g => along(line, xy(g, lat0))).reduce((a, b) => (b.d < a.d ? b : a));
    if (near.d > 40) continue;
    found.push({ kind, name: t.name ?? '', what: t.highway ?? t.railway ?? '', s: Math.round(near.s) });
  }
  return found;
}
const lc = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]));

const dev = JSON.parse(fs.readFileSync(path.join(here, 'dev-sites.json'), 'utf8')).sites;
log(`NBI-1 FIXED-STEM rerun start: ${dev.length} sites`);
const rows = [];
for (const [n, site] of dev.entries()) {
  try {
    const g = await cached(`nwis ${site.id}`, () => json(`${NLDI}/nwissite/USGS-${site.id}?f=json`));
    const gauge = (g.features ? g.features[0] : g).geometry.coordinates;
    const up = await cached(`UM4 ${site.comid}`, () => json(`${NLDI}/comid/${site.comid}/navigation/UM/flowlines?distance=4&f=json`));
    const down = await cached(`DM4 ${site.comid}`, () => json(`${NLDI}/comid/${site.comid}/navigation/DM/flowlines?distance=4&f=json`));
    const { line, lat0, pts, joined, total } = chain(up.features, down.features, gauge, site.comid);
    const osm = await osmOn(line, lat0, pts, site.id);
    const lons = pts.map(p => p[0]), lats = pts.map(p => p[1]), pad = 0.003;
    const bbox = [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad];
    const res = await cached(`nbi4 ${site.id}`, () => nbi(bbox));
    const recs = [];
    for (const f of res.features) {
      const a = lc(f.attributes); const su = +String(a.service_un ?? '').trim();
      if (!(su >= 5 && su <= 9)) continue;                       // item 42B: waterway under
      const lon = f.geometry?.x ?? +a.longdd, lat = f.geometry?.y ?? +a.latdd;
      const at = along(line, xy([lon, lat], lat0));
      if (!(at.d <= 100) || Math.abs(at.s) > 2000) continue;
      const type = String(a.structur_2 ?? '').trim();
      const near = osm.filter(o => Math.abs(o.s - at.s) <= 120);
      recs.push({ nbi: String(a.structure_ ?? '').trim(), over: String(a.facility_c ?? '').trim(), under: String(a.features_d ?? '').trim(),
        s: Math.round(at.s), off: Math.round(at.d), culvert: type === '19', type, spanM: +a.max_span_l || null, lenM: +a.bridge_len || null,
        adequacy: String(a.waterway_e ?? '').trim(), channel: String(a.channel_co ?? '').trim(), year: +a.year_built || null,
        osm: near.length ? near.map(o => `${o.kind}:${o.what || ''}@${o.s}`).join(' ') : null });
    }
    recs.sort((p, q) => p.s - q.s);
    const dn = recs.filter(r => r.s > 0 && r.s <= 1000), missDn = dn.filter(r => !r.osm);
    const nextDn = recs.find(r => r.s > 0) ?? null;
    rows.push({ id: site.id, state: site.state, name: site.name, error: site.error, flowlinesJoined: `${joined}/${total}`, osmOld: site.osm.length, osmNew: osm.length, osmNewS: osm.map(o => `${o.kind}@${o.s}`).join(' '), stemKm: [line[0]?.s / 1000, line.at(-1)?.s / 1000],
      nbiAll: recs.length, nbiDn1k: dn.length, missedDn1k: missDn.length, missedAll: recs.filter(r => !r.osm).length, nextDn, recs });
    log(`[${n + 1}/${dev.length}] ${site.id} ${site.state}: NBI ${recs.length} on stem (${(line[0].s/1000).toFixed(1)} to ${(line.at(-1).s/1000).toFixed(1)} km, OSM ${osm.length}), ${dn.length} in 1 km down, ${missDn.length} OSM-missed there (error ${site.error})`);
  } catch (e) { log(`[${n + 1}/${dev.length}] ${site.id} FAILED ${e.message}`); rows.push({ id: site.id, state: site.state, error: site.error, failed: e.message }); }
}
const ok = rows.filter(r => !r.failed);
const withM = ok.filter(r => r.missedDn1k > 0), rest = ok.filter(r => r.missedDn1k === 0);
const mW = median(withM.map(r => r.error)), mR = median(rest.map(r => r.error));
const gap = mW - mR;
const verdict = ok.length < 18 ? 'NO VERDICT (fewer than 18 sites fetched)' : !withM.length ? 'DROP (no site has an OSM-missed structure in 1 km downstream)'
  : gap >= 0.30 ? 'PASS: missing structures go into cycle 2 triage' : 'DROP: missing structures are not behind the big misses';
const rho = ok.length > 3 ? spearman(ok.map(r => r.error), ok.map(r => r.nbiDn1k)) : NaN;
const out = { made: new Date().toISOString(), protocol: 'PROTOCOL.md', sitesFetched: ok.length, failed: rows.filter(r => r.failed).map(r => r.id),
  withMissed: { n: withM.length, median: mW, ids: withM.map(r => r.id) }, rest: { n: rest.length, median: mR }, gap, verdict,
  descriptive: { spearmanErrorVsNbiDn1k: rho }, rows };
fs.writeFileSync(path.join(here, 'results-fixed.json'), JSON.stringify(out, null, 1));
log(`verdict: ${verdict}; with missed n=${withM.length} median ${mW?.toFixed?.(2)} vs rest n=${rest.length} median ${mR?.toFixed?.(2)} (gap ${gap?.toFixed?.(2)}); rho(error, NBI in 1 km down) ${rho.toFixed(2)}`);
log(ok.length ? 'ALL_DONE' : 'rc=1');
