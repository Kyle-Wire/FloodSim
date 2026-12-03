// SUPERSEDED (3 Dec 2026) by crossings-floodsim.mjs / crossings-floodsim.json: the ±40 m window looks round road fills.
// RT-2 road-crossing audit (track 4, diagnostic only, CPU): for each roster site, the OSM highway and railway ways that
// cross the main stem inside the box; at each crossing the lowest 3DEP ground within 15 m along the channel, against the
// lowest channel ground 50-150 m upstream and 50-150 m downstream. "Closed" if the crossing stands more than 1.0 m above
// the higher of the two. Reads each built project's rt1.json (gauge, zone, box, upM, downM); the main stem is NLDI's, as
// build.mjs takes it (same cache keys). Every reply is cached in ../.cache; a failed reply is not. Writes rt2/crossings.json.
//   node benchmarks/rating/rt2/crossings.mjs [--site <id>]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { fetchDEM } from '../../../src/ingest.js';
import { toUTM, utmEPSG } from '../../../src/geo.js';

const here = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(here, '..', '.cache');
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const NLDI = 'https://api.water.usgs.gov/nldi/linked-data', OVERPASS = process.env.OVERPASS ?? 'https://overpass-api.de/api/interpreter';
const ALONG = 15, NEAR = 50, FAR = 150, HALF = 40, STEP = 3, CLOSED_M = 1.0;
const argv = process.argv.slice(2), only = argv.includes('--site') ? argv[argv.indexOf('--site') + 1] : null;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const cacheFile = (key) => path.join(CACHE, createHash('sha256').update(key).digest('hex') + '.json');
async function cachedJSON(key, url, init) {
  const f = cacheFile(key); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let i = 0; ; i++) {
    const r = await fetch(url, init).catch(e => ({ ok: false, status: 0, err: e }));
    if (r.ok) { const d = await r.json(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); return d; }
    if (i >= 6 || (r.status && r.status < 500 && r.status !== 429)) throw new Error(`${r.status} ${url.slice(0, 120)}`);
    await sleep(1000 * Math.min(300, 15 * 2 ** i));
  }
}

// the main stem, as build.mjs mainStem (same NLDI calls and cache keys)
export async function mainStem(gauge, zone, upKm, downKm) {
  const pos = await cachedJSON(`nldi-pos ${gauge}`, `${NLDI}/comid/position?f=json&coords=POINT(${gauge[0]} ${gauge[1]})`);
  const comid = pos.features[0].properties.comid;
  const um = await cachedJSON(`nldi UM ${comid} ${upKm}`, `${NLDI}/comid/${comid}/navigation/UM/flowlines?distance=${upKm}&f=json`);
  const dm = await cachedJSON(`nldi DM ${comid} ${downKm}`, `${NLDI}/comid/${comid}/navigation/DM/flowlines?distance=${downKm}&f=json`);
  const feats = new Map();
  for (const f of [...um.features, ...dm.features]) { const c = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : f.geometry.coordinates; feats.set(c.map(String).join(';'), c); }
  const key = (p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`, byStart = new Map([...feats.values()].map(c => [key(c[0]), c])), ends = new Set([...feats.values()].map(c => key(c.at(-1))));
  const starts = [...feats.values()].filter(c => !ends.has(key(c[0])));
  if (starts.length !== 1) throw new Error(`${starts.length} upstream ends in the main stem flowlines`);
  const chainLL = []; for (let c = starts[0], n = 0; c && n < 500; c = byStart.get(key(c.at(-1))), n++) chainLL.push(...(chainLL.length ? c.slice(1) : c));
  const g = toUTM(gauge[0], gauge[1], zone), line = chainLL.map(([lon, lat]) => toUTM(lon, lat, zone)), s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  let k0 = 0, d0 = Infinity; line.forEach((p, i) => { const d = Math.hypot(p[0] - g[0], p[1] - g[1]); if (d < d0) { d0 = d; k0 = i; } });
  return line.map((p, i) => ({ x: p[0], y: p[1], s: s[i] - s[k0] }));
}
function pos(P, s) { let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return [a.x + t * (b.x - a.x), a.y + t * (b.y - a.y)]; }
function at(P, s) { const [x, y] = pos(P, s), [x0, y0] = pos(P, s - 40), [x1, y1] = pos(P, s + 40), d = Math.hypot(x1 - x0, y1 - y0) || 1; return { x, y, ux: (x1 - x0) / d, uy: (y1 - y0) / d }; }

/** segment intersection: t along a (0..1) or null */
function cross(a0, a1, b0, b1) {
  const rx = a1[0] - a0[0], ry = a1[1] - a0[1], sx = b1[0] - b0[0], sy = b1[1] - b0[1], d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-12) return null;
  const qx = b0[0] - a0[0], qy = b0[1] - a0[1], t = (qx * sy - qy * sx) / d, u = (qx * ry - qy * rx) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

async function audit(id) {
  const dir = path.join(projectsDir, `RT-2 ${id} A`), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8'));
  const { gauge, zone, box: [w, s0, e, n], upM, downM } = rt1, epsg = utmEPSG(zone);
  const P = (await mainStem(gauge, zone, 4, 30)).filter(q => q.s >= -upM - 200 && q.s <= downM + 200);
  const inBox = ([x, y]) => { const lo = [w, s0], hi = [e, n]; return x >= lo[0] && x <= hi[0] && y >= lo[1] && y <= hi[1]; };
  const bb = [s0, w, n, e].map(v => v.toFixed(6)).join(',');
  const q = `[out:json][timeout:120];(way["highway"](${bb});way["railway"](${bb}););out tags geom;`;
  const osm = await cachedJSON(`overpass crossings ${bb} v1`, OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'FloodSim-benchmark/1.0 (rating-curve crossing audit)' } });
  // crossings of each way with the main stem, inside the domain (between the inflow cut and the outlet) and the box
  const found = [];
  for (const wy of osm.elements ?? []) {
    if (!wy.geometry) continue;
    const g = wy.geometry.map(p => toUTM(p.lon, p.lat, zone)), ll = wy.geometry;
    for (let i = 1; i < P.length; i++) for (let k = 1; k < g.length; k++) {
      const t = cross([P[i - 1].x, P[i - 1].y], [P[i].x, P[i].y], g[k - 1], g[k]); if (t === null) continue;
      const sc = P[i - 1].s + t * (P[i].s - P[i - 1].s); if (sc < -upM || sc > downM) continue;
      const lon = ll[k - 1].lon + 0.5 * (ll[k].lon - ll[k - 1].lon), lat = ll[k - 1].lat + 0.5 * (ll[k].lat - ll[k - 1].lat);
      if (!inBox([lon, lat])) continue;
      if (found.some(f => f.osm === wy.id && Math.abs(f.s - sc) < 30)) continue;
      found.push({ osm: wy.id, kind: wy.tags?.railway ? `railway=${wy.tags.railway}` : `highway=${wy.tags?.highway}`, name: wy.tags?.name ?? wy.tags?.ref ?? null,
        bridge: wy.tags?.bridge ?? null, culvert: wy.tags?.culvert ?? null, tunnel: wy.tags?.tunnel ?? null, layer: wy.tags?.layer ?? null, s: sc });
    }
  }
  found.sort((a, b) => a.s - b.s);
  const out = [];
  for (const c of found) {
    // 3DEP at 1 m over the line from 160 m above to 160 m below the crossing, padded for the sections
    const pts = []; for (let s = c.s - FAR - 10; s <= c.s + FAR + 10; s += 5) pts.push(pos(P, s));
    const pad = HALF + 10, x0 = Math.floor(Math.min(...pts.map(p => p[0])) - pad), x1 = Math.ceil(Math.max(...pts.map(p => p[0])) + pad);
    const y0 = Math.floor(Math.min(...pts.map(p => p[1])) - pad), y1 = Math.ceil(Math.max(...pts.map(p => p[1])) + pad);
    const grid = { x0, y0, x1, y1, dx: 1, epsg, nx: x1 - x0, ny: y1 - y0 };
    const demKey = cacheFile(`crossing dem ${epsg} ${x0},${y0},${grid.nx},${grid.ny},1`).replace(/\.json$/, '.f32');
    let z;
    if (fs.existsSync(demKey)) z = new Float32Array(fs.readFileSync(demKey).buffer.slice(0));
    else { z = (await fetchDEM(grid, (u, i) => fetch(u, i))).z; fs.writeFileSync(demKey, Buffer.from(z.buffer)); }
    const zAt = (x, y) => { const i = Math.floor(x - x0), j = Math.floor(y1 - y); return i < 0 || j < 0 || i >= grid.nx || j >= grid.ny ? NaN : (z[j * grid.nx + i] > -1000 ? z[j * grid.nx + i] : NaN); };
    // the lowest ground across ±HALF m of the line at each STEP m of chainage
    const low = (sa, sb) => { let lo = Infinity; for (let s = sa; s <= sb; s += STEP) { const k = at(P, s); for (let o = -HALF; o <= HALF; o += 1) { const v = zAt(k.x - k.uy * o, k.y + k.ux * o); if (v < lo) lo = v; } } return Number.isFinite(lo) ? lo : NaN; };
    const zC = low(c.s - ALONG, c.s + ALONG), zU = low(c.s - FAR, c.s - NEAR), zD = low(c.s + NEAR, c.s + FAR);
    const ref = Math.max(zU, zD), rise = zC - ref;
    out.push({ site: id, crossing: { osm: c.osm, kind: c.kind, name: c.name, bridge: c.bridge, culvert: c.culvert, tunnel: c.tunnel, layer: c.layer },
      fromGaugeM: +c.s.toFixed(0), side: c.s >= 0 ? 'below' : 'above', zCrossing: +zC.toFixed(2), zUp: +zU.toFixed(2), zDown: +zD.toFixed(2),
      riseM: Number.isFinite(rise) ? +rise.toFixed(2) : null, closed: Number.isFinite(rise) ? rise > CLOSED_M : null });
  }
  return out;
}

async function main() {
  const ids = only ? [only] : JSON.parse(fs.readFileSync(path.join(here, 'roster.json'), 'utf8')).ids;
  const rows = [], failed = {};
  for (const id of ids) {
    try { const r = await audit(id); rows.push(...r);
      console.log(`${id}: ${r.length} crossings; closed ${r.filter(x => x.closed).map(x => `${x.fromGaugeM} m (${x.riseM} m)`).join(', ') || 'none'}`); }
    catch (e) { failed[id] = e.message; console.log(`${id}: FAILED ${e.message}`); }
  }
  const below = [...new Set(rows.filter(r => r.closed && r.side === 'below').map(r => r.site))];
  const res = { made: new Date().toISOString(), rule: `closed if the lowest ground within ${ALONG} m along the channel stands more than ${CLOSED_M} m above the higher of the lowest channel ground ${NEAR}-${FAR} m upstream and downstream (lowest across ±${HALF} m of the NHD line, 3DEP 1 m); diagnostic only`,
    sites: ids.length, audited: ids.length - Object.keys(failed).length, failed, sitesWithClosedBelowGauge: below.length, sitesWithClosedBelowGaugeIds: below, crossings: rows };
  if (!only) fs.writeFileSync(path.join(here, 'crossings.json'), JSON.stringify(res, null, 1));
  console.log(`${res.audited} of ${ids.length} sites audited; ${rows.length} crossings, ${rows.filter(r => r.closed).length} closed; sites with a closed crossing below the gauge: ${below.length}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
