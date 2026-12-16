// Starting water levels in rivers, lakes and tidal water. The 3DEP lidar is hydro-flattened: open water is a flat
// surface at the level of the day it was flown, so the model's channels and lakes start "full to that day's level" and
// otherwise dry. This puts water on top of that surface from USGS gauges, at the storm start (historic storms) or the
// latest reading (design storms):
//   river   the gauge's water surface (gage height + gauge datum, in NAVD88) minus the lidar water surface near the gauge
//           gives the rise Δ; the whole river rises by Δ (a parallel rise, as along a reach at a steady flow)
//   lake    a lake or reservoir level (NAVD88, or NGVD29 converted with NOAA's VERTCON) fills the lake flat
//   tide    tidal water touching the tide-gauge boundary starts at that gauge's level
// Water spreads from the channel onto any connected ground below its level (height above the nearest water), so a gauge
// above bankfull starts the floodplain wet. Bathymetry below the lidar surface is still not represented.
import { fetchDEM } from './ingest.js';
import { gridFromLonLatBox, toUTM } from './geo.js';
import { onSide } from './outlet.js';

const NWIS = 'https://waterservices.usgs.gov/nwis';
const FT = 0.3048;
/** NWIS level parameters: gage height (above the gauge datum), and water-surface elevations on a vertical datum. */
export const LEVEL_PARAMS = { '00065': 'gage', '62614': 'NGVD29', '62615': 'NAVD88', '62620': 'NAVD88', '63160': 'NAVD88' };

const rdb = (text) => {
  const rows = text.split('\n').filter(l => l && !l.startsWith('#')), head = rows.shift()?.split('\t') ?? []; rows.shift();
  return rows.map(r => Object.fromEntries(r.split('\t').map((v, i) => [head[i], v])));
};

/** Stream, lake and estuary gauges reporting a water level in a lon/lat box. → [{ site, name, kind, lon, lat, datumM, datum, acyM }] */
export async function findLevelGauges([w, s, e, n], fetcher) {
  const r = await fetcher(`${NWIS}/site/?format=rdb&bBox=${w.toFixed(5)},${s.toFixed(5)},${e.toFixed(5)},${n.toFixed(5)}&siteType=ST,LK,ES&parameterCd=${Object.keys(LEVEL_PARAMS).join(',')}&hasDataTypeCd=iv&siteOutput=expanded`);
  if (!r.ok) return [];
  return rdb(await r.text()).map(siteRow).filter(g => g.site && Number.isFinite(g.lon));
}
const siteRow = (o) => ({
  site: o.site_no, name: o.station_nm, kind: o.site_tp_cd, lon: Number(o.dec_long_va), lat: Number(o.dec_lat_va),
  datumM: o.alt_va !== '' && Number.isFinite(Number(o.alt_va)) ? Number(o.alt_va) * FT : null, datum: o.alt_datum_cd || null,
  acyM: o.alt_acy_va !== '' && Number.isFinite(Number(o.alt_acy_va)) ? Number(o.alt_acy_va) * FT : null,
});

/** One gauge by site number, anywhere (a downstream gauge outside the area). → { site, name, kind, lon, lat, datumM, datum, acyM } | null */
export async function levelGauge(site, fetcher) {
  const r = await fetcher(`${NWIS}/site/?format=rdb&sites=${encodeURIComponent(site)}&siteOutput=expanded`);
  if (!r.ok) return null;
  const g = rdb(await r.text()).map(siteRow)[0];
  return g?.site && Number.isFinite(g.lon) ? g : null;
}

/**
 * Level (and discharge, where gauged) per site at time `at` (ms; the reading nearest it within ±2 h) or the latest
 * reading (at = null). → Map(site → { t, gage (m), elev: { NAVD88 | NGVD29 (m) }, q (m³/s) })
 */
export async function readLevels(sites, fetcher, at = null) {
  const out = new Map(); if (!sites.length) return out;
  const iso = (t) => new Date(t).toISOString().slice(0, 16) + 'Z';
  const span = at == null ? '' : `&startDT=${iso(at - 2 * 3600e3)}&endDT=${iso(at + 2 * 3600e3)}`;
  const r = await fetcher(`${NWIS}/iv/?format=json&sites=${sites.join(',')}&parameterCd=00060,${Object.keys(LEVEL_PARAMS).join(',')}${span}`);
  if (!r.ok) throw new Error(`NWIS levels: ${r.status}`);
  for (const ts of (await r.json()).value?.timeSeries ?? []) {
    const site = ts.sourceInfo?.siteCode?.[0]?.value, code = ts.variable?.variableCode?.[0]?.value;
    const vals = (ts.values?.[0]?.value ?? []).map(v => ({ t: Date.parse(v.dateTime), v: Number(v.value) })).filter(v => Number.isFinite(v.t) && Number.isFinite(v.v) && v.v > -999);
    if (!site || !vals.length) continue;
    const pick = at == null ? vals.at(-1) : vals.reduce((a, b) => (Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a));
    const o = out.get(site) ?? { t: pick.t, elev: {} }; out.set(site, o);
    if (code === '00060') o.q = pick.v * FT ** 3;
    else if (code === '00065') { o.gage = pick.v * FT; o.t = pick.t; }
    else if (LEVEL_PARAMS[code]) { o.elev[LEVEL_PARAMS[code]] ??= pick.v * FT; o.t = pick.t; }
  }
  return out;
}

/** NGVD29 → NAVD88 at a point (NOAA NCAT / VERTCON 3); returns the shift to add (m). */
export async function ngvdToNavd(lon, lat, fetcher) {
  const r = await fetcher(`https://geodesy.noaa.gov/api/ncat/llh?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}&inDatum=NAD83(1986)&outDatum=NAD83(1986)&inVertDatum=NGVD29&outVertDatum=NAVD88&orthoHt=100`);
  if (!r.ok) throw new Error(`NCAT ${r.status}`);
  const d = Number((await r.json()).destOrthoht); if (!Number.isFinite(d)) throw new Error('NCAT gave no height');
  return d - 100;
}

/**
 * A gauge's water surface in NAVD88 (m) from a reading, or null with the reason. Gage heights need a surveyed gauge
 * datum (stated accuracy within 0.5 ft; datums read off topographic maps can be several feet out).
 */
export async function gaugeSurface(g, lv, fetcher) {
  if (!lv) return { z: null, why: 'no reading' };
  if (lv.elev.NAVD88 != null) return { z: lv.elev.NAVD88, how: 'water-surface elevation, NAVD88' };
  if (lv.elev.NGVD29 != null) return { z: lv.elev.NGVD29 + await ngvdToNavd(g.lon, g.lat, fetcher), how: 'water-surface elevation, NGVD29 → NAVD88' };
  if (lv.gage == null) return { z: null, why: 'no level reading' };
  if (g.datumM == null || !/NAVD|NGVD/.test(g.datum ?? '')) return { z: null, why: 'gauge datum not on a national datum' };
  if (g.acyM != null && g.acyM > 0.5 * FT) return { z: null, why: `gauge datum only known to ±${(g.acyM / FT).toFixed(1)} ft` };
  const shift = /NGVD/.test(g.datum) ? await ngvdToNavd(g.lon, g.lat, fetcher) : 0;
  return { z: g.datumM + shift + lv.gage, how: `gage height + ${g.datum} datum` };
}

/**
 * A gauge's water surface over [t0, t1] (ms) in NAVD88, for scoring a run: the gauge's elevation series if it reports
 * one, else gage height on its datum (the same rules as gaugeSurface). → { series: [[t, z (m)]], how } | { series: null, why }
 */
export async function levelSeries(g, fetcher, t0, t1) {
  const iso = (t) => new Date(t).toISOString().slice(0, 16) + 'Z';
  const r = await fetcher(`${NWIS}/iv/?format=json&sites=${g.site}&parameterCd=${Object.keys(LEVEL_PARAMS).join(',')}&startDT=${iso(t0)}&endDT=${iso(t1)}`);
  if (!r.ok) throw new Error(`NWIS levels: ${r.status}`);
  const by = {};
  for (const ts of (await r.json()).value?.timeSeries ?? []) {
    const kind = LEVEL_PARAMS[ts.variable?.variableCode?.[0]?.value]; if (!kind) continue;
    const vals = (ts.values?.[0]?.value ?? []).map(v => [Date.parse(v.dateTime), Number(v.value)]).filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v) && v > -999);
    if (vals.length && !(by[kind]?.length >= vals.length)) by[kind] = vals;
  }
  const kind = ['NAVD88', 'NGVD29', 'gage'].find(k => by[k]?.length); if (!kind) return { series: null, why: 'no level readings over the storm' };
  // the surface is linear in the reading: its offset is the surface of a zero reading
  const zero = await gaugeSurface(g, kind === 'gage' ? { gage: 0, elev: {} } : { elev: { [kind]: 0 } }, fetcher);
  if (zero.z == null) return { series: null, why: zero.why };
  return { series: by[kind].map(([t, v]) => [t, zero.z + v * FT]), how: zero.how };
}

/**
 * A USGS tidal gauge's water level over [startMs, endMs] as the water-level record a replay puts on its open-water
 * edges, in the shape history.js fetchWaterLevel returns. Only a NAVD88 elevation series is taken (no gage heights).
 * For water bodies whose tide differs from the nearest NOAA station (Jamaica Bay stands ~0.14 m above The Battery at
 * high water: benchmarks/tidal/pathcheck/baygauge.json). → { t, v, station, datum, source }
 */
export async function siteWaterLevel(site, startMs, endMs, fetcher) {
  if (!/^\d{8,15}$/.test(String(site))) throw new Error(`"${site}" is not a USGS site number`);
  const lv = await levelSeries({ site: String(site) }, fetcher, startMs, endMs);
  if (!lv.series?.length) throw new Error(`USGS ${site}: ${lv.why}`);
  if (!/elevation, NAVD88/.test(lv.how)) throw new Error(`USGS ${site} reports no NAVD88 water-surface elevation (${lv.how})`);
  const pts = lv.series.filter(([t]) => t >= startMs && t <= endMs).sort((p, q) => p[0] - q[0]);
  if (pts.length < 2) throw new Error(`USGS ${site}: no water-level data for this window`);
  return { t: pts.map(p => p[0]), v: pts.map(p => p[1]), station: `USGS ${site}`, datum: 'NAVD88', source: 'USGS NWIS instantaneous values' };
}

/**
 * A water level made by FloodSim's own regional surge solve (src/regional-surge.js; coast block source 'regional',
 * storm surge thread cycle 2), read from a per-box JSON file: { t: [UTC ISO or ms], v: [m NAVD88] } or
 * { pts: [[t, v], ...] }, plus source, model commit, track id and grid. Same shape out as siteWaterLevel.
 * → { t, v, station: 'regional', datum, source, regional: { model, track, grid, point } }
 */
export function regionalWaterLevel(json, startMs = -Infinity, endMs = Infinity) {
  const raw = json?.pts ?? (json?.t ?? []).map((t, i) => [t, json.v?.[i]]);
  const pts = raw.map(([t, v]) => [typeof t === 'number' ? t : Date.parse(t), +v]).filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v) && t >= startMs && t <= endMs).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) throw new Error('regional water level: fewer than 2 points in this window');
  const datum = json.datum ?? 'NAVD88';
  if (!/NAVD/i.test(datum)) throw new Error(`regional water level: datum ${datum}, NAVD88 required`);
  return { t: pts.map(p => p[0]), v: pts.map(p => p[1]), station: 'regional', datum: 'NAVD88', source: json.source ?? 'FloodSim regional surge solve',
    regional: { model: json.model ?? null, track: json.track ?? null, grid: json.grid ?? null, point: json.point ?? null } };
}
/** SHA-256 of a text, hex (Web Crypto: browser and Node 19+). */
export async function sha256Hex(text) {
  const b = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/**
 * The lidar water surface near a gauge: a 1 m 3DEP patch r metres around it, the 5th-percentile height (the river is
 * the lowest ground near its gauge; gauges sit on banks and bridges).
 */
export async function lidarSurfaceNear(lon, lat, fetcher, r = 60) {
  const dLat = r / 111320, dLon = r / (111320 * Math.cos(lat * Math.PI / 180));
  const grid = gridFromLonLatBox(lon - dLon, lat - dLat, lon + dLon, lat + dLat, 1);
  const { z } = await fetchDEM(grid, fetcher);
  const v = Array.from(z).filter(x => x > -1000).sort((a, b) => a - b);
  return v.length ? v[Math.floor(0.05 * (v.length - 1))] : null;
}

/** Solver cells that are open water: NLCD open water (class 11) under the cell centre, or a mapped river/stream line through it. */
export function waterCells(c, F, fine, nlcd, lines) {
  const water = new Uint8Array(c.nx * c.ny), W = fine.nx;
  for (let J = 0; J < c.ny; J++) for (let I = 0; I < c.nx; I++) {
    const K = J * c.nx + I; if (!c.mask[K]) continue;
    const fi = Math.min(W - 1, I * F + (F >> 1)), fj = Math.min(fine.ny - 1, J * F + (F >> 1));
    if (nlcd?.[fj * W + fi] === 11) water[K] = 1;
  }
  for (const l of lines ?? []) for (let s = 0; s + 1 < l.length; s++) {
    const [ax, ay] = l[s], [bx, by] = l[s + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / F * 2));
    for (let t = 0; t <= n; t++) {
      const I = Math.floor((ax + (bx - ax) * t / n) / F), J = Math.floor((ay + (by - ay) * t / n) / F);
      if (I >= 0 && J >= 0 && I < c.nx && J < c.ny && c.mask[J * c.nx + I]) water[J * c.nx + I] = 1;
    }
  }
  return water;
}

/**
 * Tidal low ground joined to open water (compound EXP-2026-506, 12 Dec 2026): NLCD open water misses narrow canals (30 m
 * pixels) and OSM may map none, so shore outfalls on a canal saw no water within 30 m (Hamilton Beach: JAM-656/635/636 at
 * 252-445 m from the mask, all within 1 m of a canal). This adds every cell with ground below `level` (m, the grid's
 * datum) that is 8-connected through such cells to a water cell; a dry pit below `level` not joined to water stays land.
 * Returns a new mask; `water` is not changed. bld cells never join.
 */
export function tidalLow(water, z, nx, ny, level, bld = null) {
  const out = Uint8Array.from(water), st = [];
  for (let k = 0; k < out.length; k++) if (out[k]) st.push(k);
  while (st.length) {
    const k = st.pop(), i = k % nx, j = (k / nx) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj; if ((!di && !dj) || a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const q = b * nx + a; if (out[q] || !(z[q] < level) || bld?.[q]) continue;
      out[q] = 1; st.push(q);
    }
  }
  return out;
}

/** 8-connected components of water cells. → { id (Int32Array, −1 = land), count } */
export function components(water, nx, ny) {
  const id = new Int32Array(nx * ny).fill(-1); let count = 0;
  for (let k0 = 0; k0 < water.length; k0++) {
    if (!water[k0] || id[k0] >= 0) continue;
    const st = [k0]; id[k0] = count;
    while (st.length) {
      const k = st.pop(), i = k % nx, j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
        const q = b * nx + a; if (water[q] && id[q] < 0) { id[q] = count; st.push(q); }
      }
    }
    count++;
  }
  return { id, count };
}

/**
 * Starting depth per solver cell. sources: [{ cells: [k…] (water cells it applies from), rise (m) | level (m) }] —
 * `rise` lifts the water surface parallel to the lidar surface, `level` sets it flat. Each source claims the water
 * component(s) its cells are in; within a component the nearest source wins. The water then spreads, nearest water
 * first, onto connected land below its level; land above the level of the water nearest it stays dry and stops water
 * from further away. `reach` (cells, along the water from a source's own cells; default unlimited) bounds how far a
 * river's rise is carried: 0 keeps it to the gauge's own pool. A flat `level` (lake, tide) is not bounded. Opt-in: a
 * rise carried along every connected water cell also reaches tributaries and culverted lines that stand well above the
 * gauge (Edwards Branch, Charlotte, Nov 2026: a tributary 1.4 m above the gauge seeded a 63,600 m³ starting pool).
 * → { depth (Float32Array), level (Float64Array, NaN = none; dry land keeps the level it was offered) }
 */
export function startDepths(c, water, sources, { maxSpread = 300, surfR = 30, surfTol = 1, reach = Infinity } = {}) {
  const { nx, ny, z, mask } = c, N = nx * ny, level = new Float64Array(N).fill(NaN), depth = new Float32Array(N);
  const { id } = components(water, nx, ny), owner = new Int32Array(N).fill(-1), dist = new Float32Array(N).fill(Infinity);
  // nearest source within each claimed component (breadth-first over water cells from every source's cells)
  const claimed = new Set(); let q = [];
  sources.forEach((s, m) => s.cells.forEach(k => { if (id[k] < 0) return; claimed.add(id[k]); if (dist[k] > 0) { dist[k] = 0; owner[k] = m; q.push(k); } }));
  const step = (k, fn) => { const i = k % nx, j = (k / nx) | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < ny) fn(b * nx + a, di && dj ? Math.SQRT2 : 1); } };
  while (q.length) { const nq = []; for (const k of q) step(k, (p, w) => { if (id[p] >= 0 && id[p] === id[k] && dist[k] + w < dist[p]) { dist[p] = dist[k] + w; owner[p] = owner[k]; nq.push(p); } }); q = nq; }
  const zs = c.zSurf ?? z, base = waterBase(water, zs, nx, ny, surfR, surfTol); // a rise is above the lidar water surface (not a carved channel bed)
  // past the reach a river's water cells keep the lidar surface: no rise, and the spread below neither enters nor leaves them
  const held = new Uint8Array(N);
  for (let k = 0; k < N; k++) if (owner[k] >= 0) { const s = sources[owner[k]]; if (s.level == null && dist[k] > reach + 1e-9) { held[k] = 1; continue; } level[k] = s.level ?? base[k] + Math.max(0, s.rise); }
  // spread onto land below the level, from the nearest water outward. Each land cell takes the level of the water that
  // reaches it first, and stays dry when it stands above that level: it then holds back water from further away. (A cell
  // flagged as water up on a bank, 1.4 m above the creek beside it, used to flood the Edwards Branch valley below the
  // Charlotte gauge to its height, because the creek could not claim the floodplain above its own level.)
  let front = []; for (let k = 0; k < N; k++) if (!Number.isNaN(level[k])) front.push(k);
  for (let r = 0; r < maxSpread && front.length; r++) {
    const nf = [];
    for (const k of front) step(k, (p) => { if (mask[p] && !held[p] && Number.isNaN(level[p])) { level[p] = level[k]; if (z[p] < level[k]) nf.push(p); } });
    front = nf;
  }
  for (let k = 0; k < N; k++) if (mask[k] && level[k] > z[k]) depth[k] = level[k] - z[k];
  return { depth, level, claimed: claimed.size };
}

/**
 * The water surface under each water cell for a parallel rise: its own lidar height, unless that stands more than `tol`
 * above the lowest water within r cells and little of the water around it (under 30 % of a sample of the window) is at
 * its height, when it takes that lowest water. Cells flagged as water are not all water: a mapped river line runs over
 * bridge decks, and 30 m land-cover water pixels cover banks; a rise from a deck 9 m up started the Schuylkill railyard
 * below 30th Street under 4 m of water. A pool above a dam is a wide flat surface at its own height: it keeps it.
 */
export function waterBase(water, zs, nx, ny, r, tol) {
  const N = nx * ny, a = new Float64Array(N), b = new Float64Array(N);
  for (let k = 0; k < N; k++) a[k] = water[k] ? zs[k] : Infinity;
  const pass = (src, dst, along) => { // running minimum over ±r cells, rows then columns (a monotonic deque)
    const n = along ? nx : ny, m = along ? ny : nx, idx = new Int32Array(n);
    for (let o = 0; o < m; o++) {
      const at = (t) => (along ? o * nx + t : t * nx + o); let h = 0, e = 0, t = 0;
      for (let out = 0; out < n; out++) {
        for (; t <= Math.min(n - 1, out + r); t++) { while (e > h && src[at(idx[e - 1])] >= src[at(t)]) e--; idx[e++] = t; }
        while (idx[h] < out - r) h++;
        dst[at(out)] = src[at(idx[h])];
      }
    }
  };
  pass(a, b, true); pass(b, a, false);
  const st = Math.max(1, Math.round(r / 10)); // ~21 × 21 samples of the window
  const flat = (k) => { // share of the window's water at this cell's height (±10 cm)
    const i0 = k % nx, j0 = (k / nx) | 0; let w = 0, same = 0;
    for (let j = Math.max(0, j0 - r); j <= Math.min(ny - 1, j0 + r); j += st) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i += st) {
      const q = j * nx + i; if (!water[q]) continue; w++; if (Math.abs(zs[q] - zs[k]) < 0.1) same++;
    }
    return w ? same / w : 1;
  };
  for (let k = 0; k < N; k++) a[k] = water[k] && zs[k] - a[k] > tol && flat(k) < 0.3 ? a[k] : zs[k];
  return a;
}

/**
 * Low ground the sea reaches overland (`coastSpill`, off when not a number; off returns `water` itself). The tide edge
 * is seeded only at mapped water (NLCD water and wetland, OSM waterways), which is right where a model box touches a
 * river or a bay. On a coastal plain the water arrives over the land, and a box with no mapped water on its edge held no
 * tide at any level (St. John the Baptist Parish, Louisiana: 27 % of the box below the 2100 high-tide line, no edge
 * cell held under 1.9 m). `spill` is the lowest still-water level at which the tidal water body reaches the box over
 * the surrounding ground, found outside FloodSim from a regional DEM (m on the run's datum). When the water level
 * `top` stands at or above it, every edge cell seeds, and tidalEdgeCells keeps those whose ground is below the level.
 * → Uint8Array (a copy with the ring set) or `water` unchanged
 */
export function overlandSeeds(c, water, top, spill) {
  if (!Number.isFinite(spill) || !(top >= spill)) return water;
  const { nx, ny } = c, out = Uint8Array.from(water);
  for (let i = 0; i < nx; i++) out[i] = out[(ny - 1) * nx + i] = 1;
  for (let j = 0; j < ny; j++) out[j * nx] = out[j * nx + nx - 1] = 1;
  return out;
}

/**
 * Edge cells that see the observed water level (tide / surge). Seeds: open water on the edge (water[k]) whose lidar
 * surface is within the tidal range, at most `top` + tol (top: the highest stage of the run); a pool above a dam or a
 * stream crossing the edge higher up stands above it and stays a free outfall. Each seed widens along the edge over
 * ground below `top`, so the whole channel to its banks holds the level, not only the cells land cover calls water.
 * Masked cells (an inflow's closed edge) are left out. `side` ('north' | 'south' | 'east' | 'west') keeps seeds and
 * their widening to one side (a river outlet: the side facing its downstream gauge). → [k…]
 */
export function tidalEdgeCells(c, mask, water, top, { tol = 0.3, side = null } = {}) {
  const { nx, ny, z } = c, zs = c.zSurf ?? z, ring = [];
  for (let i = 0; i < nx; i++) ring.push(i); // the edge cells in order around the grid
  for (let j = 1; j < ny; j++) ring.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0 && ny > 1; i--) ring.push((ny - 1) * nx + i);
  for (let j = ny - 2; j >= 1 && nx > 1; j--) ring.push(j * nx);
  const n = ring.length, on = new Uint8Array(n), here = (m) => !side || onSide(ring[m], nx, ny, side), low = (m) => here(m) && mask[ring[m]] && z[ring[m]] < top;
  for (let m = 0; m < n; m++) {
    const k = ring[m]; if (on[m] || !here(m) || !mask[k] || !water[k] || !(zs[k] <= top + tol)) continue;
    on[m] = 1;
    for (const d of [1, -1]) for (let s = 1, q = (m + d + n) % n; s < n && !on[q] && low(q); s++, q = (q + d + n) % n) on[q] = 1;
  }
  return ring.filter((_, m) => on[m]);
}

/** Lon/lat → solver cell index (or −1), for a grid with origin x0, y1 (north-up) and cell size F on fine grid `fine`. */
export function cellAt(fine, c, F, lon, lat) {
  const [x, y] = toUTM(lon, lat, fine.zone), I = Math.floor((x - fine.x0) / (fine.dx * F)), J = Math.floor((fine.y1 - y) / (fine.dx * F));
  return I >= 0 && J >= 0 && I < c.nx && J < c.ny ? J * c.nx + I : -1;
}

/** Why a level gauge's own solver cell k (from cellAt) cannot be watched, or null when it can: off the grid, a wall
 *  cell (over half building at the solver cell size, src/terrain.js coarsen), or outside the model area polygon. A
 *  gauge with no watch writes no gauge_cells.json; RT-3 03080000 (EXP-2026-700) ran to the end and was never filed. */
export function gaugeCellWhy(c, k) {
  if (k < 0) return 'off the grid';
  if (!c.mask[k]) return 'its cell is a wall (over half building at this cell size)';
  if (c.inside && !c.inside[k]) return 'its cell is outside the model area';
  return null;
}

/** The open cell inside the area nearest cell k (straight-line distance in cells, ties to the lower index) within r
 *  cells, or −1. → { k, d } (d in cells). */
export function nearestOpenCell(c, k, r) {
  if (k < 0 || !(r >= 1)) return { k: -1, d: Infinity };
  const i0 = k % c.nx, j0 = (k / c.nx) | 0, R = Math.floor(r); let best = -1, bd = Infinity;
  for (let j = Math.max(0, j0 - R); j <= Math.min(c.ny - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(c.nx - 1, i0 + R); i++) {
    const q = j * c.nx + i, d = Math.hypot(i - i0, j - j0);
    if (d > r || !c.mask[q] || (c.inside && !c.inside[q])) continue;
    if (d < bd || (d === bd && q < best)) { best = q; bd = d; }
  }
  return { k: best, d: best < 0 ? Infinity : bd };
}

/** The n of `cells` nearest cell k, nearest first. */
export function nearestCells(c, cells, k, n = Infinity) {
  const i0 = k % c.nx, j0 = (k / c.nx) | 0, d = (q) => Math.hypot(q % c.nx - i0, ((q / c.nx) | 0) - j0);
  return cells.map(q => [d(q), q]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, n).map(([, q]) => q);
}

/**
 * The lidar water surface at a gauge: the median of the 9 water cells nearest it. Not the lowest water within reach:
 * a gauge above a weir or dam has the tailwater below it within 60 m, and a rise measured from there would start the
 * pool metres too high (Fairmount Dam on the Schuylkill: 2.7 m).
 */
export function surfaceAtGauge(c, cells, k, level = null) {
  const zs = c.zSurf ?? c.z; // the lidar surface, not a carved channel bed (startDepths rises from the same surface)
  const z = nearestCells(c, gaugeWater(c, cells, level), k, 9).map(q => zs[q]).sort((a, b) => a - b);
  return z.length ? z[z.length >> 1] : null;
}

/**
 * The water a gauge reads, of the water cells near it, given a reading (m NAVD88): the highest flat water surface (≥ 5
 * cells within ±25 cm of each other) at or below the reading + 15 cm, and the cells within 1 m under it. A gauge at a dam
 * has both the pool and the tailwater within 60 m, and the nearest water may be the wrong one: Wissahickon Creek at its
 * mouth reads the pool at 8 m above the falls at Ridge Avenue, and its nine nearest water cells were mostly the 3 m
 * tailwater below them. Without a reading, or with no such surface under it: all the cells.
 */
export function gaugeWater(c, cells, level = null) {
  if (level == null || !cells.length) return cells;
  const zs = c.zSurf ?? c.z, under = cells.filter(q => zs[q] <= level + 0.15), v = under.map(q => zs[q]).sort((a, b) => a - b);
  let top = null;
  for (let a = v.length - 1, b = v.length - 1; a >= 0; a--) { // from the top down: the first height with 5 cells within ±25 cm
    while (v[b] > v[a] + 0.25) b--;
    let lo = a; while (lo > 0 && v[lo - 1] >= v[a] - 0.25) lo--;
    if (b - lo + 1 >= 5) { top = v[a]; break; }
  }
  return top == null ? cells : under.filter(q => zs[q] > top - 1);
}

/** Water cells within r cells of cell k. */
/**
 * The cells a steady-flow test reads its gauge from: the mapped river's water cells within r of the gauge, or, where
 * that river's mapped line passes farther than r from the gauge (no such cells), the n lowest model cells within r50 of it.
 * The recorder keeps only cells over 10 cm deep, nearest first, so this reads the water at the gauge itself. Added for
 * RT-2 Revision 9 (01608000: the gauge 75 m off the main stem, the river wet 4 m from it, no mapped cell within 60 m).
 */
export function steadyGaugeCells(c, water, k, r, r50, n = 200) {
  const near = waterNear(c, water, k, r);
  if (near.length) return near;
  // the n lowest cells within r50 (the recorder keeps n cells, nearest first; the nearest n alone can all be dry bank
  // beside a gauge set back from the river: 11372000, Clear Creek near Igo, the water 45 m out)
  const zs = c.zSurf ?? c.z, all = waterNear(c, c.mask, k, r50).filter(q => !c.inside || c.inside[q]);
  return zs ? all.sort((a, b) => zs[a] - zs[b] || a - b).slice(0, n) : all;
}
export function waterNear(c, water, k, r = 30) {
  if (k < 0) return [];
  const i0 = k % c.nx, j0 = (k / c.nx) | 0, out = [];
  for (let j = Math.max(0, j0 - r); j <= Math.min(c.ny - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(c.nx - 1, i0 + r); i++) {
    const q = j * c.nx + i; if (water[q] && Math.hypot(i - i0, j - j0) <= r) out.push(q);
  }
  return out;
}

/**
 * Cycle 1 F6 (benchmarks/cycles/c1 S6): the cells a steady-flow gauge reads, on its own section across the main stem.
 * The gauge point is projected onto the stem polyline (cells, [[i, j], …]); the section is the line through that point
 * at right angles to the stem. Kept: wet cells (h > wet) within ±halfAlong (cells) along the stem of that line, joined
 * to the stem cell at the section through wet cells inside that band. A gauge set back on a terrace or bank (RT-2
 * 01608000, 11372000) then reads the river beside it, never the dry bank, and a bend's cross-slope is reported as the
 * spread instead of mixed into a nearest-cells median. g: { nx, ny, z }, h: depths, gauge: [i, j] (cells).
 * → { cells, level (median of z + h), spread (max − min), at: [i, j] (the projected point) } or null with no wet cell
 */
export function sectionGaugeCells(g, h, stem, gauge, { halfAlong = 5, wet = 0.1, maxAcross = 400 } = {}) {
  if (!stem || stem.length < 2) return null;
  let best = null;
  for (let s = 0; s + 1 < stem.length; s++) {
    const [ax, ay] = stem[s], [bx, by] = stem[s + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy; if (!(L2 > 0)) continue;
    const t = Math.max(0, Math.min(1, ((gauge[0] - ax) * vx + (gauge[1] - ay) * vy) / L2)), px = ax + t * vx, py = ay + t * vy, d = Math.hypot(gauge[0] - px, gauge[1] - py);
    if (!best || d < best.d) { const L = Math.sqrt(L2); best = { d, px, py, tx: vx / L, ty: vy / L }; }
  }
  const { px, py, tx, ty } = best, { nx, ny, z } = g, along = (i, j) => (i + 0.5 - px) * tx + (j + 0.5 - py) * ty;
  const across = (i, j) => Math.abs(-(i + 0.5 - px) * ty + (j + 0.5 - py) * tx);
  const i0 = Math.floor(px), j0 = Math.floor(py), inBand = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && Math.abs(along(i, j)) <= halfAlong && across(i, j) <= maxAcross;
  // the seed: the wettest cell on the section near the stem point (the stem line may sit a cell or two off the water)
  let seed = -1;
  for (let r = 0; r <= 10 && seed < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
    if (!inBand(i, j)) continue; const k = j * nx + i; if (h[k] > wet && (seed < 0 || h[k] > h[seed])) seed = k;
  }
  if (seed < 0) return null;
  const seen = new Uint8Array(nx * ny), q = [seed]; seen[seed] = 1;
  for (let a = 0; a < q.length; a++) {
    const k = q[a], i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (!inBand(ii, jj)) continue; const p = jj * nx + ii; if (!seen[p] && h[p] > wet) { seen[p] = 1; q.push(p); } }
  }
  const lv = q.map(k => z[k] + h[k]).sort((a, b) => a - b);
  return { cells: q, level: lv[lv.length >> 1], spread: lv.at(-1) - lv[0], at: [px, py] };
}

/**
 * Edge gaps (surge fast loop, STORM2-PLAN.md fix 3): edge cells whose ground is below the run's highest water level
 * but which do not hold it, so they stay free outfalls and drain the surge out of the box (Westport, Sandy: a 56 m
 * gap at 1.8 to 2.7 m beside the held channel, 2 m/s outward). A report only: whether such a run of cells is the sea
 * (hold it: coastSpill) or low land behind higher ground (leave it) is decided per box from the map.
 * `held`: the cells tidalEdgeCells returned. → [{ cells, lengthM, lowest, side }] longest first (dxM: the cell size)
 */
export function edgeGaps(c, mask, held, top, dxM = 1) {
  const { nx, ny, z } = c, on = new Set(held), ring = [];
  for (let i = 0; i < nx; i++) ring.push(i);
  for (let j = 1; j < ny; j++) ring.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0 && ny > 1; i--) ring.push((ny - 1) * nx + i);
  for (let j = ny - 2; j >= 1 && nx > 1; j--) ring.push(j * nx);
  const side = (k) => { const i = k % nx, j = (k / nx) | 0; return j === 0 ? 'north' : j === ny - 1 ? 'south' : i === 0 ? 'west' : 'east'; };
  const gap = (m) => mask[ring[m]] && z[ring[m]] < top && !on.has(ring[m]), n = ring.length, out = [];
  let start = 0; while (start < n && gap(start)) start++; // begin at a cell that is not a gap, so a run crossing the ring's start stays whole
  if (start === n) return n ? [{ cells: n, lengthM: n * dxM, lowest: Math.min(...ring.map(k => z[k])), side: 'all' }] : [];
  for (let q = 0; q < n;) {
    const m = (start + q) % n; if (!gap(m)) { q++; continue; }
    let len = 0, lowest = Infinity; const sides = new Set();
    while (q < n && gap((start + q) % n)) { const k = ring[(start + q) % n]; lowest = Math.min(lowest, z[k]); sides.add(side(k)); len++; q++; }
    out.push({ cells: len, lengthM: len * dxM, lowest, side: [...sides].join('+') });
  }
  return out.sort((a, b) => b.cells - a.cells);
}
