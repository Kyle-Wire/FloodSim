// RT-3 reach builder: rt2/build.mjs (Revision 10) copied, with only what rt3/REGISTRATION.md changes:
//   holds of 6 travel times at 1 m/s, at least 120 min (RT-2: 3 and 60); sites from rt3/sites.json; Q2 from
//   rt2/candidates.json; projects "RT-3 <id> A"; --dx <1|2|4> sets dxSel (P2 dry run: 4; P3 scoring run: 2, the default)
//   and a P2 project is named "RT-3 <id> A dry".
// Original header:
// RT-2 reach builder: RT-1's build.mjs (Revision 4) copied, with only what REGISTRATION.md, "What RT-2 changes", says:
//   sites from rt2/sites.json (role "site"; --site <id> for one, which may be a reserve); Q2 from rt2/candidates.json;
//   bankfull depth (for L_dn) from the nationwide Bieger curve for every site; 3 steps log-spaced from the lowest to
//   the highest direct measurement at or above Q2/2; the solver at 2 m; configuration A only; projects "RT-2 <id> A".
// The geometry, corridor, sections, fill and holds are RT-1's. rt1.json is written as RT-1's, so ../score.mjs scores it.
//   node benchmarks/rating/rt2/build.mjs --plan | [--site <id>]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { fetchDEM } from '../../../src/ingest.js';
import { toUTM, fromUTM, utmZone, utmEPSG, gridFromLonLatBox } from '../../../src/geo.js';
import { bankfull, CURVES } from '../../../src/bathymetry.js';
import { corridorRing, selfCrossings } from '../rt2/corridor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(here, '..', '.cache');
const DX = (() => { const i = process.argv.indexOf('--dx'); const v = i > 0 ? process.argv[i + 1] : '2'; if (!['1', '2', '4'].includes(v)) throw new Error('--dx takes 1, 2 or 4'); return v; })();
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const NLDI = 'https://api.water.usgs.gov/nldi/linked-data', API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections';
const FT = 0.3048, CFS = 0.028316846592;
// EXP-2026-114, opt-in (unset: the build is unchanged): RT_STEPS="q1,q2,..." (m³/s, highest first) replaces only the
// steady steps, each kept at the site's own hold, with the fill at the highest; the project is named "RT-3 <id> A peaks".
const RT_STEPS = process.env.RT_STEPS ? process.env.RT_STEPS.split(',').map(Number) : null;
if (RT_STEPS && !RT_STEPS.every((q, i) => q > 0 && (!i || q < RT_STEPS[i - 1]))) throw new Error('RT_STEPS takes flows in m³/s, highest first');
// EXP-2026-122, opt-in (unset: withSteps is unchanged): RT_STEP_ORDER=rising runs the same flows lowest first: the fill (2 holds)
// is at the lowest flow, the lowest step is held for the hold, and every higher step is held for RT_RISE_FILL_MIN (default 600)
// plus the hold, so the floodplain fills from the river before the level is read; the project name gains "rising".
const RT_RISING = process.env.RT_STEP_ORDER ? process.env.RT_STEP_ORDER : null;
if (RT_RISING && RT_RISING !== 'rising') throw new Error('RT_STEP_ORDER takes only "rising"');
const RISE_FILL_MIN = process.env.RT_RISE_FILL_MIN ? Number(process.env.RT_RISE_FILL_MIN) : 600;
if (RT_RISING && !(RISE_FILL_MIN >= 0)) throw new Error('RT_RISE_FILL_MIN takes minutes >= 0');
const risingSteps = (pl, qs) => { const up = [...qs].sort((a, b) => a - b), steps = up.map((q, i) => [q, i ? pl.holdMin + RISE_FILL_MIN : pl.holdMin]);
  return { ...pl, stepsOverride: qs, stepOrder: 'rising', riseFillMin: RISE_FILL_MIN, steps, fill: { ...pl.fill, q: up[0] }, totalH: steps.reduce((a, [, m]) => a + m, 0) / 60 + 2 * pl.holdMin / 60 }; };
export const withSteps = (pl, qs) => (!qs ? pl : RT_RISING ? risingSteps(pl, qs) : { ...pl, stepsOverride: qs, steps: qs.map(q => [q, pl.holdMin]), fill: { ...pl.fill, q: qs[0] }, totalH: pl.holdMin * qs.length / 60 + 2 * pl.holdMin / 60 });
// EXP-2026-115, opt-in (unset: the build is unchanged): RT_SIZE_LEVEL="peak+X" sizes the corridor for a flood peak: hTop becomes
// the gauge's highest peak stage (stage_navd88) among peaks with no qualifier on flow or stage and q_over_q2 >= 2 in
// ../../cycles/c4/peaks/peaks.json, plus X m. The corridor rules on hTop (scan to +1.5 m, widen below +0.5 m, 1500 m cap,
// reach fill within 1600 m) are unchanged.
const SIZE = process.env.RT_SIZE_LEVEL ? (/^peak\+(\d+(\.\d+)?)$/.exec(process.env.RT_SIZE_LEVEL) ?? (() => { throw new Error('RT_SIZE_LEVEL takes peak+X (m)'); })()) : null;
export function peakLevel(id, plus = 0) {
  const g = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'cycles', 'c4', 'peaks', 'peaks.json'), 'utf8'))[id];
  const ps = (g?.peaks ?? []).filter(p => p.qual_00060 == null && p.qual_00065 == null && p.q_over_q2 >= 2 && Number.isFinite(p.stage_navd88));
  if (!ps.length) throw new Error(`${id}: no unqualified peak >= 2 x Q2 with a stage in peaks.json`);
  return Math.max(...ps.map(p => p.stage_navd88)) + plus;
}
// EXP-2026-119, opt-in (unset: the build is unchanged): RT_PEAKREF="<peakref.json>" (cycles/c5/screen, EXP-2026-118). For a site
// in that file, its counted peaks (no qualifier on 00060 or 00065, a flow and a stage, 0.5 <= Q/Q2 <= 2) join the direct measurements
// at or above Q2/2 as the high-flow set: the >= 3 check, the 3 log-spaced steps (the set's lowest to highest flow) and hTop (the set's
// highest stage, NAVD88) use it. A site not in the file builds as unset.
// EXP-2026-121, opt-in (unset: the build is unchanged): RT_BACKWATER_DS="3" sets the downstream length to that many D/S instead of
// RT-2's 5 D/S. The 2000 m minimum and the stem's end still apply; the hold follows the new reach length by the same rule.
const BW_DS = process.env.RT_BACKWATER_DS ? Number(process.env.RT_BACKWATER_DS) : 5;
if (!(BW_DS > 0)) throw new Error('RT_BACKWATER_DS takes a positive number of D/S lengths');
// EXP-2026-140, opt-in (unset: the build is unchanged): RT_CORRIDOR_CAP="<m>" lifts the corridor's 1500 m half-width cap (the
// side scan and the low-side widening) to that many metres, with the lidar pad and the reach fill distance (1600 m) moved to
// cap + 100 m. For a floodplain wider than 1.5 km, where the top step spills over the box side (EXP-2026-139, Red Clay 01480015).
const CAP = process.env.RT_CORRIDOR_CAP ? Number(process.env.RT_CORRIDOR_CAP) : 1500;
if (!(CAP >= 1500)) throw new Error('RT_CORRIDOR_CAP takes metres, at least 1500');
// EXP-2026-144, opt-in (unset: the build is unchanged): RT_AREA=fill makes the model area the ground the river reaches at the
// flood level (the reach fill below, out to RT_AREA_PAD m from the channel, default 3000) joined with the corridor strips,
// grown 30 m and traced once; the box is cut at the inflow(s) and at the outlet (100 m above the downstream end, on the side
// the river runs toward; with RT_JOIN this needs RT_OUTLET_CUT=1); sections walk out to the ring; projectFor makes the
// cells outside the polygon walls (input polyEdge) and closes every box side but the outlet (sideEdges). The corridor's
// low-side widening is not run (one pass, reported). plan.area reports ringLow (ring boundary inside the box on ground
// below its level, within 1000 m of the gauge along the river) and padLimitedM (ring boundary where the fill stopped at the pad).
if (process.env.RT_AREA && process.env.RT_AREA !== 'fill') throw new Error('RT_AREA takes "fill"');
// EXP-2026-145 RT_AREA_OUTFALL=pad (with RT_AREA=fill): ring points where the fill stopped at the pad on ground below its level
// (A1 (a), any s, either stem) become the project's polySinks, a free outfall there instead of a wall
const AREA_OUTFALL = process.env.RT_AREA_OUTFALL === 'pad', AREA_HELD = process.env.RT_AREA_HELD === 'pad';
// EXP-2026-144 A2: RT_AREA_GROW m (default 30) the fill is grown by before the ring is traced; plan.area.ringFreeboard counts ring
// points within 1000 m of the gauge (main stem, inside the box) on ground below their level + 0.5 m
const AREA_GROW = process.env.RT_AREA_GROW ? Number(process.env.RT_AREA_GROW) : 30;
const AREA = process.env.RT_AREA === 'fill', AREA_PAD = process.env.RT_AREA_PAD ? Number(process.env.RT_AREA_PAD) : 3000;
if (AREA && !(AREA_PAD >= 500)) throw new Error('RT_AREA_PAD takes metres, at least 500');
const PAD = AREA ? Math.max(CAP + 100, AREA_PAD) : CAP + 100;
// EXP-2026-141, opt-in (unset: the build is unchanged): RT_JOIN="<USGS id>:<up m>" adds a second river that joins the main stem
// below the gauge (a two-inflow box; Red Clay 01480015 with White Clay Creek, EXP-2026-140's lowland). The joining river's own
// NLDI stem is followed down from its gauge to the junction (the first point it shares with the main stem below the gauge), and
// its reach from <up m> above the junction to the junction gets a corridor by the same rules: each 50 m, sides out to the cap
// against the level at the junction (the main stem's level there) carried up the joining reach at its own lidar slope (the 2 km
// above the junction), the same smoothing, the same reach fill (seeded from both channels) and the same low-side widening; its
// low points count in edgeLow. The ring is the union of both corridors; the box takes both, and is cut a second time at the
// joining reach's inflow section, on a side of its own. Plan only: that second cut is not snapped to the app grid (Revision 1),
// and the second inflow has no flows yet (plan.join).
// EXP-2026-142, opt-ins on top of RT_JOIN (each unset: as EXP-2026-141): RT_JOIN_SNAP=1 puts the joining reach's cut on the
// app's own grid (Revision 1, as the main cut) and its inflow point where its stem crosses that side; join.edgeLowRing counts
// only the low points within 15 m of the ring boundary inside the box (a section side inside the union of the two corridors is
// not an edge); join.outletSide is the box side nearest the main stem's downstream end. projectFor then adds, when set,
// steadyTest.inflow2 { at, scale: RT_JOIN_SCALE } and a fixed outlet level RT_OUTLET_LEVEL (m NAVD88) on that side.
const JOIN_SNAP = process.env.RT_JOIN_SNAP === '1';
// EXP-2026-143, opt-in on top of RT_JOIN (unset: as EXP-2026-142): RT_OUTLET_CUT=1 cuts the box a third time, at the main stem's
// downstream end (100 m above downM, so the ring runs on past the cut), on the side the river runs toward there, so the outlet leaves across a side of its own;
// join.outletSide is then that side (else the nearest side, as EXP-142). join.cutDot / join.outletDot: how square each cut
// meets its river (the larger of |ux|, |uy| of the river's direction there; 1 = straight across).
const OUTLET_CUT = process.env.RT_OUTLET_CUT === '1';
const JOIN = process.env.RT_JOIN ? (/^(\d{8,15}):(\d+)$/.exec(process.env.RT_JOIN) ?? (() => { throw new Error('RT_JOIN takes <USGS id>:<up m>'); })()) : null;
const PEAKREF = process.env.RT_PEAKREF ? JSON.parse(fs.readFileSync(process.env.RT_PEAKREF, 'utf8')) : null;
export function peakSet(id) {
  const e = PEAKREF?.sites?.find(x => x.id === id); if (!e?.peaks?.rows) return null;
  return e.peaks.rows.filter(p => p.qual_00060 == null && p.qual_00065 == null && p.q_cfs > 0 && p.gh_m != null && p.q_over_q2 >= 0.5 && p.q_over_q2 <= 2)
    .map(p => ({ time: p.time, q: p.q_cfs * CFS, stage: p.stage_navd88 }));
}
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

// The sites as revised (REGISTRATION.md, Revision 1). up: inflow edge distance above the gauge (m; short where a
// structure or tributary forces it). curve: the Bieger division for configuration B.
const SITEFILE = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
export const SITES = SITEFILE.filter(x => x.ok).map(x => ({ id: x.id, region: x.state, up: x.up, curve: 'USA', role: x.role }));

// ---------------------------------------------------------------- fetching (cached on disk, as screen.mjs)
const cacheFile = (key) => path.join(CACHE, createHash('sha256').update(key).digest('hex') + '.json');
async function cachedJSON(key, url, init) {
  const f = cacheFile(key); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  for (let i = 0; ; i++) {
    const r = await fetch(url, init);
    if (r.ok) { const d = await r.json(); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); return d; }
    if (i >= 4) throw new Error(`${r.status} ${url.slice(0, 140)}`);
    await new Promise(res => setTimeout(res, 1000 * (+(r.headers.get('retry-after') ?? 0) || 5 * (i + 1))));
  }
}
const usgs = (url) => cachedJSON(url, url, process.env.USGS_API_KEY ? { headers: { 'X-Api-Key': process.env.USGS_API_KEY } } : {});
async function allFeatures(url) { const out = []; for (let u = url; u;) { const d = await usgs(u); out.push(...d.features); u = d.links?.find(l => l.rel === 'next')?.href; } return out; }

/** Direct, paired, not-Poor measurements since 2010 (README, Reference data). → [{ time, q m³/s, gh m, rated }] */
export async function measurements(id) {
  const fm = (await allFeatures(`${API}/field-measurements/items?monitoring_location_id=USGS-${id}&limit=10000&f=json`)).map(f => f.properties);
  const visits = new Map();
  for (const p of fm) {
    if (+p.year < 2010) continue;
    const v = visits.get(p.field_visit_id) ?? {}; visits.set(p.field_visit_id, v);
    if (p.parameter_code === '00060' && p.reading_type === 'Discharge') Object.assign(v, { q: +p.value * CFS, how: p.observing_procedure, rated: p.measurement_rated, time: p.time, visit: p.field_visit_id });
    if (p.parameter_code === '00065' && p.reading_type === 'MeanGageHeight') v.gh = +p.value * FT;
  }
  return [...visits.values()].filter(v => Number.isFinite(v.q) && Number.isFinite(v.gh) && v.q > 0 && /mid-section|acoustic doppler|adcp|current meter|mean-section|velocity/i.test(v.how ?? '') && !/poor/i.test(v.rated ?? ''))
    .sort((a, b) => a.q - b.q);
}

/** Q_mean (README, mid-flow row): the mean of the daily mean discharge since water year 2010 (m³/s). */
export async function meanFlow(id) {
  const d = await allFeatures(`${API}/daily/items?monitoring_location_id=USGS-${id}&parameter_code=00060&statistic_id=00003&time=2009-10-01/2026-09-30&limit=10000&f=json`);
  const v = d.map(f => +f.properties.value).filter(Number.isFinite); return { qMean: v.reduce((a, b) => a + b, 0) / v.length * CFS, days: v.length };
}

// ---------------------------------------------------------------- the main stem
/** Main stem points from `up` m above to `down` m below the gauge, in UTM, with chainage s (0 at the gauge). */
async function mainStem(gauge, zone, upKm, downKm) {
  const pos = await cachedJSON(`nldi-pos ${gauge}`, `${NLDI}/comid/position?f=json&coords=POINT(${gauge[0]} ${gauge[1]})`);
  const comid = pos.features[0].properties.comid;
  const um = await cachedJSON(`nldi UM ${comid} ${upKm}`, `${NLDI}/comid/${comid}/navigation/UM/flowlines?distance=${upKm}&f=json`);
  const dm = await cachedJSON(`nldi DM ${comid} ${downKm}`, `${NLDI}/comid/${comid}/navigation/DM/flowlines?distance=${downKm}&f=json`);
  // NHDPlus flowlines are digitised downstream: chain them end to start (UM and DM share the gauge's own flowline)
  const feats = new Map();
  for (const f of [...um.features, ...dm.features]) {
    const c = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : f.geometry.coordinates;
    feats.set(c.map(String).join(';'), c);
  }
  const key = (p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`, byStart = new Map([...feats.values()].map(c => [key(c[0]), c])), ends = new Set([...feats.values()].map(c => key(c.at(-1))));
  const starts = [...feats.values()].filter(c => !ends.has(key(c[0])));
  if (starts.length !== 1) throw new Error(`${starts.length} upstream ends in the main stem flowlines (expected 1)`);
  const chainLL = []; for (let c = starts[0], n = 0; c && n < 500; c = byStart.get(key(c.at(-1))), n++) chainLL.push(...(chainLL.length ? c.slice(1) : c));
  const g = toUTM(gauge[0], gauge[1], zone), line = chainLL.map(([lon, lat]) => toUTM(lon, lat, zone)), s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  // chainage 0 at the point of the line nearest the gauge
  let k0 = 0, d0 = Infinity; line.forEach((p, i) => { const d = Math.hypot(p[0] - g[0], p[1] - g[1]); if (d < d0) { d0 = d; k0 = i; } });
  const off = s[k0];
  return { comid, pts: line.map((p, i) => ({ x: p[0], y: p[1], s: s[i] - off })), gaugeOffM: d0 };
}
/** Point on the line at chainage s (clamped to its ends). */
function pos(line, s) {
  const P = line.pts; let i = 1; while (i < P.length - 1 && P[i].s < s) i++;
  const a = P[i - 1], b = P[i], L = b.s - a.s || 1, t = Math.max(0, Math.min(1, (s - a.s) / L));
  return [a.x + t * (b.x - a.x), a.y + t * (b.y - a.y)];
}
/** Point and unit direction (downstream) on the line at chainage s; the direction over ±40 m, so a kink in the line
 *  does not swing the section. */
function at(line, s) {
  const [x, y] = pos(line, s), [x0, y0] = pos(line, s - 40), [x1, y1] = pos(line, s + 40), dl = Math.hypot(x1 - x0, y1 - y0) || 1;
  return { x, y, ux: (x1 - x0) / dl, uy: (y1 - y0) / dl };
}

// ---------------------------------------------------------------- a site
export async function planSite(site) {
  const loc = (await usgs(`${API}/monitoring-locations/items/USGS-${site.id}?f=json`));
  const p = loc.properties, gauge = loc.geometry.coordinates, zone = utmZone(gauge[0]), epsg = utmEPSG(zone);
  const ms = await measurements(site.id), datum = p.altitude * FT, { qMean, days } = await meanFlow(site.id);
  // RT-3: a reserve from RT-3's own draw has its row (and Q2) in rt3/candidates.json
  const rows = [path.join(here, '..', 'rt2', 'candidates.json'), path.join(here, 'candidates.json')].filter(f => fs.existsSync(f)).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).rows);
  const cand = rows.find(r => r.id === 'USGS-' + site.id);
  if (!cand) throw new Error(`${site.id} is not in rt2/candidates.json or rt3/candidates.json`);
  const areaKm2 = p.drainage_area * 2.58999, bf = bankfull(areaKm2, CURVES[site.curve]);
  const extend = Number(opt('extend', 0)), shift = Number(opt('shift', 0));
  const line = await mainStem(gauge, zone, 4, 30);
  const sMin = line.pts[0].s, sMax = line.pts.at(-1).s;
  // EXP-2026-141 (RT_JOIN): the joining river's stem, and where it meets the main stem below the gauge
  let J = null;
  if (JOIN) {
    const loc2 = await usgs(`${API}/monitoring-locations/items/USGS-${JOIN[1]}?f=json`), g2 = loc2.geometry.coordinates;
    const line2 = await mainStem(g2, zone, 1, 30);
    let sJ1 = null, sJ2 = null;
    for (const q of line2.pts) { if (q.s <= 0) continue; const m = line.pts.filter(r => r.s > 0).find(r => Math.hypot(r.x - q.x, r.y - q.y) < 5); if (m) { sJ1 = m.s; sJ2 = q.s; break; } }
    if (sJ1 == null) throw new Error(`RT_JOIN: the stem of ${JOIN[1]} does not meet the main stem below the gauge within 30 km`);
    const up2 = Number(JOIN[2]), sUp2 = sJ2 - up2;
    if (sUp2 < line2.pts[0].s + 50) throw new Error(`RT_JOIN: the joining stem reaches only ${Math.round(sJ2 - line2.pts[0].s)} m above the junction (${up2} m asked)`);
    J = { id: JOIN[1], name: loc2.properties.monitoring_location_name, gauge: g2, line: line2, sJ1, sJ2, up2, sUp2, areaKm2: loc2.properties.drainage_area * 2.58999 };
  }
  // lidar at 3 m over the line's box, padded for the floodplain
  const pad = PAD, xs = line.pts.map(q => q.x), ys = line.pts.map(q => q.y), dx = 3;
  // Revision 6: where the NLDI stem stops short of the planned inflow cut, the cut moves to 50 m below the stem's upper
  // end (at() clamps to the end, so the cut landed on the gauge at 04125460); under 150 m above the gauge is invalid
  const avail = -line.pts[0].s, upUsed = Math.min(site.up + shift, avail - 50);
  if (upUsed < 150) throw new Error(upUsed === site.up + shift ? `the planned inflow cut is ${Math.round(upUsed)} m above the gauge (at least 150 m needed; the stem reaches ${Math.round(avail)} m)` : `the main stem reaches only ${Math.round(avail)} m above the gauge (inflow cut needs at least 150 m + 50 m)`);
  const sUp = -upUsed, demBox = { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad };
  // only the part of the line that can be in the domain (to 16 km down)
  const keep = line.pts.filter(q => q.s >= sUp - 200 && q.s <= 16000);
  if (J) keep.push(...J.line.pts.filter(q => q.s >= J.sUp2 - 200 && q.s <= J.sJ2));   // EXP-2026-141
  Object.assign(demBox, { x0: Math.min(...keep.map(q => q.x)) - pad, y0: Math.min(...keep.map(q => q.y)) - pad, x1: Math.max(...keep.map(q => q.x)) + pad, y1: Math.max(...keep.map(q => q.y)) + pad });
  const grid = { ...demBox, dx, epsg, nx: Math.ceil((demBox.x1 - demBox.x0) / dx), ny: Math.ceil((demBox.y1 - demBox.y0) / dx) };
  const demKey = cacheFile(`dem ${site.id} ${grid.x0.toFixed(0)},${grid.y0.toFixed(0)},${grid.nx},${grid.ny},${dx}`).replace(/\.json$/, '.f32');
  let z;
  if (fs.existsSync(demKey)) z = new Float32Array(fs.readFileSync(demKey).buffer.slice(0));
  else { z = (await fetchDEM(grid, (u, i) => fetch(u, i))).z; fs.writeFileSync(demKey, Buffer.from(z.buffer)); }
  const zAt = (x, y) => { const i = Math.floor((x - grid.x0) / dx), j = Math.floor((grid.y1 - y) / dx); return i < 0 || j < 0 || i >= grid.nx || j >= grid.ny ? NaN : (z[j * grid.nx + i] > -1000 ? z[j * grid.nx + i] : NaN); };
  // the lowest ground across ±80 m of the line, every 25 m: the lidar water (or bed) surface along the river (the NHD
  // line can sit tens of metres off the channel)
  const prof = [];
  for (let s = Math.max(sMin, sUp - 200); s <= Math.min(sMax, 16000); s += 25) {
    const c = at(line, s); let lo = Infinity;
    for (let o = -80; o <= 80; o += 3) { const v = zAt(c.x - c.uy * o, c.y + c.ux * o); if (v < lo) lo = v; }
    if (Number.isFinite(lo)) prof.push([s, lo]);
  }
  // slope: least squares over the 2 km below the gauge (the reach that sets the gauge's backwater)
  const fit = (lo, hi) => { const q = prof.filter(([s]) => s >= lo && s <= hi), n = q.length, mx = q.reduce((a, b) => a + b[0], 0) / n, my = q.reduce((a, b) => a + b[1], 0) / n;
    return -q.reduce((a, b) => a + (b[0] - mx) * (b[1] - my), 0) / q.reduce((a, b) => a + (b[0] - mx) ** 2, 0); };
  const S = Math.max(1e-4, fit(0, 2000));
  const Lbw = BW_DS * bf.D / S, Ldn = Math.min(sMax, Math.max(2000, Lbw)) + extend;   // BW_DS 5 unless RT_BACKWATER_DS (EXP-2026-121)
  // corridor: each 50 m, out from the line on each side until the ground stands 1.5 m above the highest measured
  // level carried along the slope, plus 30 m; at least 60 m
  const pk = PEAKREF ? peakSet(site.id) : null;   // EXP-2026-119 (null: unchanged)
  const hTop = SIZE ? peakLevel(site.id, Number(SIZE[1])) : pk ? Math.max(...ms.filter(m => m.q >= cand.q2 * CFS / 2).map(m => m.gh + datum), ...pk.map(p => p.stage)) : Math.max(...ms.map(m => m.gh)) + datum, half = [];
  for (let s = sUp; s <= Ldn; s += 50) {
    // centred on the channel the lidar shows (the lowest ground within ±100 m of the NHD line), not on the line,
    // which can run tens of metres off it
    const c0 = at(line, s); let oc = 0, lo = Infinity;
    for (let o = -100; o <= 100; o += 2) { const v = zAt(c0.x - c0.uy * o, c0.y + c0.ux * o); if (v < lo) { lo = v; oc = o; } }
    const c = { ...c0, x: c0.x - c0.uy * oc, y: c0.y + c0.ux * oc }, H = hTop + 1.5 - S * s, w = [];
    for (const side of [1, -1]) { let o = 10; for (; o < CAP; o += 6) { const v = zAt(c.x - side * c.uy * o, c.y + side * c.ux * o); if (!(v < H)) break; } w.push(Math.max(60, o + 30)); }
    half.push({ s, c, l: w[0], r: w[1] });
  }
  // the channel points: a running median over 250 m, so one low spot in a side ditch does not swing the corridor
  { const X = half.map(h => h.c.x), Y = half.map(h => h.c.y), med = (a, i) => [...a.slice(Math.max(0, i - 2), i + 3)].sort((p, q) => p - q)[Math.min(2, Math.floor((a.slice(Math.max(0, i - 2), i + 3).length) / 2))];
    half.forEach((h, i) => { h.c = { ...h.c, x: med(X, i), y: med(Y, i) }; }); }
  // smooth the widths (a running max over 150 m), so a gully does not pinch the corridor
  const sm = half.map((h, i) => ({ ...h, l: Math.max(...half.slice(Math.max(0, i - 3), i + 4).map(q => q.l)), r: Math.max(...half.slice(Math.max(0, i - 3), i + 4).map(q => q.r)) }));
  // EXP-2026-141 (RT_JOIN): the joining reach's sections, by the same rules; each carries its own levels (lv: the level its
  // sides must hold, as hTop + 0.5 - S s on the main stem; H: the scan level, as hTop + 1.5 - S s)
  let sm2 = [];
  if (J) {
    const L2 = J.line, prof2 = [];
    for (let s2 = Math.max(L2.pts[0].s, J.sJ2 - 2000); s2 <= J.sJ2; s2 += 25) { const c = at(L2, s2); let lo = Infinity; for (let o = -80; o <= 80; o += 3) { const v = zAt(c.x - c.uy * o, c.y + c.ux * o); if (v < lo) lo = v; } if (Number.isFinite(lo)) prof2.push([s2, lo]); }
    { const n = prof2.length, mx = prof2.reduce((a, b) => a + b[0], 0) / n, my = prof2.reduce((a, b) => a + b[1], 0) / n;
      J.slope = Math.max(1e-4, -prof2.reduce((a, b) => a + (b[0] - mx) * (b[1] - my), 0) / prof2.reduce((a, b) => a + (b[0] - mx) ** 2, 0)); }
    const lvJ = hTop + 0.5 - S * J.sJ1, half2 = [];
    for (let s2 = J.sUp2; s2 <= J.sJ2; s2 += 50) {
      const c0 = at(L2, s2); let oc = 0, lo = Infinity;
      for (let o = -100; o <= 100; o += 2) { const v = zAt(c0.x - c0.uy * o, c0.y + c0.ux * o); if (v < lo) { lo = v; oc = o; } }
      const c = { ...c0, x: c0.x - c0.uy * oc, y: c0.y + c0.ux * oc }, lv = lvJ + J.slope * (J.sJ2 - s2), H = lv + 1.0, w = [];
      for (const side of [1, -1]) { let o = 10; for (; o < CAP; o += 6) { const v = zAt(c.x - side * c.uy * o, c.y + side * c.ux * o); if (!(v < H)) break; } w.push(Math.max(60, o + 30)); }
      half2.push({ s: s2, c, l: w[0], r: w[1], lv, stem: 2 });
    }
    const X = half2.map(h => h.c.x), Y = half2.map(h => h.c.y), med = (a, i) => [...a.slice(Math.max(0, i - 2), i + 3)].sort((p, q) => p - q)[Math.min(2, Math.floor((a.slice(Math.max(0, i - 2), i + 3).length) / 2))];
    half2.forEach((h, i) => { h.c = { ...h.c, x: med(X, i), y: med(Y, i) }; });
    sm2 = half2.map((h, i) => ({ ...h, l: Math.max(...half2.slice(Math.max(0, i - 3), i + 4).map(q => q.l)), r: Math.max(...half2.slice(Math.max(0, i - 3), i + 4).map(q => q.r)) }));
  }
  const allSm = J ? [...sm, ...sm2] : sm, lvOf = (h) => (h.stem === 2 ? h.lv : hTop + 0.5 - S * h.s);
  // the corridor's sides checked every 3 m against the level they must hold: side cells outside the polygon are
  // sinks, so a side on ground below the river drains it (the Cibolo setup check, 14 Nov 2026: the right side at
  // 0.85–0.9 km stood on ground 1.5 m below the highest measured level; the widths are scanned from the channel point
  // before its running median, so a smoothed side can drift onto low ground). Where a side stands less than 0.5 m
  // above the highest measured level (carried along the slope), the two sections beside it widen by 24 m, until none
  // does or the half-width reaches 1500 m. Only ground the river can reach counts (below). edgeLow: what is left.
  // the ground the river can reach at that level: a fill from the channel points over the 3 m lidar, through cells below
  // the level of their nearest section, within 1600 m of the channel. Low ground the fill does not reach (another
  // valley over a ridge) does not count against a side.
  const reach = new Uint8Array(grid.nx * grid.ny), cellXY = (k) => [grid.x0 + (k % grid.nx + 0.5) * dx, grid.y1 - (Math.floor(k / grid.nx) + 0.5) * dx];
  const near = (x, y) => { let b = sm[0], d = Infinity; for (const h of allSm) { const e = (h.c.x - x) ** 2 + (h.c.y - y) ** 2; if (e < d) { d = e; b = h; } } return [b, Math.sqrt(d)]; };
  { const q = []; for (const h of allSm) { const i = Math.floor((h.c.x - grid.x0) / dx), j = Math.floor((grid.y1 - h.c.y) / dx); if (i >= 0 && j >= 0 && i < grid.nx && j < grid.ny) { reach[j * grid.nx + i] = 1; q.push(j * grid.nx + i); } }
    while (q.length) { const k = q.pop(), i = k % grid.nx;
      for (const n of [i > 0 ? k - 1 : -1, i < grid.nx - 1 ? k + 1 : -1, k - grid.nx, k + grid.nx]) {
        if (n < 0 || n >= reach.length || reach[n]) continue; const v = z[n]; if (!(v > -1000)) continue;
        const [x, y] = cellXY(n), [h, dist] = near(x, y); if (dist > PAD || v >= lvOf(h)) continue;
        reach[n] = 1; q.push(n); } } }
  const reached = (x, y) => { const i = Math.floor((x - grid.x0) / dx), j = Math.floor((grid.y1 - y) / dx); return i >= 0 && j >= 0 && i < grid.nx && j < grid.ny && reach[j * grid.nx + i] === 1; };
  const sideAt = (h, side) => (side === 'left' ? [h.c.x - h.c.uy * h.l, h.c.y + h.c.ux * h.l] : [h.c.x + h.c.uy * h.r, h.c.y - h.c.ux * h.r]);
  let edgeLow = [], widened = 0;
  for (let pass = 0; pass < (AREA ? 1 : 80); pass++) {   // EXP-2026-144 (RT_AREA): one pass, reported, no widening
    edgeLow = []; const bump = new Set();
    for (const side of ['left', 'right']) for (let i = 1; i < sm.length; i++) {
      const [ax, ay] = sideAt(sm[i - 1], side), [bx2, by2] = sideAt(sm[i], side), L = Math.hypot(bx2 - ax, by2 - ay);
      for (let d = 0; d < L; d += 3) { const t = d / L, x = ax + t * (bx2 - ax), y = ay + t * (by2 - ay), s = sm[i - 1].s + t * (sm[i].s - sm[i - 1].s), v = zAt(x, y), lv = hTop + 0.5 - S * s;
        if (v < lv && reached(x, y)) { edgeLow.push({ side, s: Math.round(s), ground: +v.toFixed(2), level: +lv.toFixed(2), ...(J ? { x: Math.round(x), y: Math.round(y) } : {}) }); bump.add(side + ' ' + (i - 1)).add(side + ' ' + i); } }
    }
    // EXP-2026-141 (RT_JOIN): the joining reach's sides, against its own levels (s on its own stem; stem 2)
    if (J) for (const side of ['left', 'right']) for (let i = 1; i < sm2.length; i++) {
      const [ax, ay] = sideAt(sm2[i - 1], side), [bx2, by2] = sideAt(sm2[i], side), L = Math.hypot(bx2 - ax, by2 - ay);
      for (let d = 0; d < L; d += 3) { const t = d / L, x = ax + t * (bx2 - ax), y = ay + t * (by2 - ay), s = sm2[i - 1].s + t * (sm2[i].s - sm2[i - 1].s), v = zAt(x, y), lv = sm2[i - 1].lv + t * (sm2[i].lv - sm2[i - 1].lv);
        if (v < lv && reached(x, y)) { edgeLow.push({ stem: 2, side, s: Math.round(s), ground: +v.toFixed(2), level: +lv.toFixed(2), x: Math.round(x), y: Math.round(y) }); bump.add('2 ' + side + ' ' + (i - 1)).add('2 ' + side + ' ' + i); } }
    }
    if (!bump.size || AREA) break;
    let grew = false;
    for (const k of bump) { const two = k.startsWith('2 '), [side, i] = (two ? k.slice(2) : k).split(' '), h = (two ? sm2 : sm)[+i], key = side === 'left' ? 'l' : 'r'; if (h[key] < CAP) { h[key] += 24; grew = true; widened++; } }
    if (!grew) break;
  }
  const left = sm.map(h => sideAt(h, 'left')), right = sm.map(h => sideAt(h, 'right'));
  // run the corridor 150 m on past the inflow section, so the box cut clips it flush with the box side: a square end
  // set at an angle to the side leaves sinks between them, and the river's entry point then falls more than 8 m inside
  // the box, out of entryEdge's reach (the Cibolo setup check, 14 Nov 2026: all the inflow drained straight out)
  const ux0 = sm[0].c.ux, uy0 = sm[0].c.uy, back = ([x, y]) => [x - ux0 * 150, y - uy0 * 150];
  // Revision 4: the ring is the traced outline of the union of the strips between sections (corridor.mjs), not the
  // left sides joined to the right sides reversed, which crossed itself on winding reaches (37 of 38 projects)
  const c0b = back([sm[0].c.x, sm[0].c.y]);
  // EXP-2026-141 (RT_JOIN): the joining reach's strips join the union, run 150 m on past its own inflow section as the main one
  const more = J ? (() => { const u0 = sm2[0].c, b2 = ([x, y]) => [x - u0.ux * 150, y - u0.uy * 150], l2 = sm2.map(h => sideAt(h, 'left')), r2 = sm2.map(h => sideAt(h, 'right')), cb = b2([u0.x, u0.y]);
    return [[{ c: { x: cb[0], y: cb[1] }, L: b2(l2[0]), R: b2(r2[0]) }, ...sm2.map((h, i) => ({ c: h.c, L: l2[i], R: r2[i] }))]]; })() : undefined;
  const ringOpt = { ...(more ? { more } : {}), ...(AREA ? { fill: { x0: grid.x0, y1: grid.y1, dx, nx: grid.nx, ny: grid.ny, m: reach }, grow: AREA_GROW } : {}) };   // EXP-2026-144
  const ringXY = corridorRing([{ c: { x: c0b[0], y: c0b[1] }, L: back(left[0]), R: back(right[0]) }, ...sm.map((h, i) => ({ c: h.c, L: left[i], R: right[i] }))], Object.keys(ringOpt).length ? ringOpt : undefined);
  const ringCross = selfCrossings(ringXY);
  const stem0 = (a, b) => { const o = []; for (let s1 = a - 200; s1 <= b + 200; s1 += 10) { const [x, y] = pos(line, s1); o.push({ x, y, s: s1 }); } return o; };
  // the box: the ring's bounds, cut at the inflow section on the side the river enters from, so the river enters
  // across a box side (src/inflow.js entryEdge) and not beside polygon sinks
  const u = { ...at(line, sUp), x: sm[0].c.x, y: sm[0].c.y }, bx = { x0: Math.min(...ringXY.map(q => q[0])), x1: Math.max(...ringXY.map(q => q[0])), y0: Math.min(...ringXY.map(q => q[1])), y1: Math.max(...ringXY.map(q => q[1])) };
  // the side: the river's direction there first, then the others; the first the line never crosses back over (a
  // meander that swings back past the cut would leave the domain)
  const sides = [Math.abs(u.ux) > Math.abs(u.uy) ? (u.ux > 0 ? 'west' : 'east') : (u.uy > 0 ? 'south' : 'north'), Math.abs(u.ux) > Math.abs(u.uy) ? (u.uy > 0 ? 'south' : 'north') : (u.ux > 0 ? 'west' : 'east')];
  const beyond = (side, q) => (side === 'west' ? q.x < u.x : side === 'east' ? q.x > u.x : side === 'south' ? q.y < u.y : q.y > u.y);
  const crossOf = (side) => line.pts.filter(q => q.s > sUp + 100 && q.s < Ldn && beyond(side, q));
  const entrySide = sides.find(sd => !crossOf(sd).length) ?? sides[0];
  if (entrySide === 'west') bx.x0 = u.x; if (entrySide === 'east') bx.x1 = u.x; if (entrySide === 'south') bx.y0 = u.y; if (entrySide === 'north') bx.y1 = u.y;
  // EXP-2026-141 (RT_JOIN): the joining reach's cut, on a side of its own (its direction first, then the other way), the first
  // that neither river crosses beyond; plan only (not snapped to the app grid)
  if (J) {
    const u2 = { ...at(J.line, J.sUp2), x: sm2[0].c.x, y: sm2[0].c.y };
    const s2s = [Math.abs(u2.ux) > Math.abs(u2.uy) ? (u2.ux > 0 ? 'west' : 'east') : (u2.uy > 0 ? 'south' : 'north'), Math.abs(u2.ux) > Math.abs(u2.uy) ? (u2.uy > 0 ? 'south' : 'north') : (u2.ux > 0 ? 'west' : 'east')].filter(sd => sd !== entrySide);
    const beyond2 = (side, q) => (side === 'west' ? q.x < u2.x : side === 'east' ? q.x > u2.x : side === 'south' ? q.y < u2.y : q.y > u2.y);
    const cross2 = (side) => [...J.line.pts.filter(q => q.s > J.sUp2 + 100 && q.s <= J.sJ2), ...line.pts.filter(q => q.s > sUp + 100 && q.s < Ldn)].filter(q => beyond2(side, q)).length;
    const side2 = s2s.find(sd => !cross2(sd)) ?? s2s[0] ?? null;
    if (side2 === 'west') bx.x0 = Math.max(bx.x0, u2.x); if (side2 === 'east') bx.x1 = Math.min(bx.x1, u2.x); if (side2 === 'south') bx.y0 = Math.max(bx.y0, u2.y); if (side2 === 'north') bx.y1 = Math.min(bx.y1, u2.y);
    const cutByMain = J.line.pts.filter(q => q.s > J.sUp2 + 100 && q.s <= J.sJ2 && beyond(entrySide, q)).length;
    Object.assign(J, { side: side2, crossBack: side2 ? cross2(side2) : null, cutByMain, inflowAt: fromUTM(u2.x, u2.y, zone).map(v => +v.toFixed(6)),
      cutDot: +Math.max(Math.abs(u2.ux), Math.abs(u2.uy)).toFixed(3), cutByDirection: side2 === [Math.abs(u2.ux) > Math.abs(u2.uy) ? (u2.ux > 0 ? 'west' : 'east') : (u2.uy > 0 ? 'south' : 'north')][0] });
    // EXP-2026-143 (RT_OUTLET_CUT=1): the outlet cut, at the main stem's end, on the side it runs toward
    if (OUTLET_CUT) {
      const uo = at(line, Ldn - 100), so = Math.abs(uo.ux) > Math.abs(uo.uy) ? (uo.ux > 0 ? 'east' : 'west') : (uo.uy > 0 ? 'north' : 'south');
      const beyondO = (q) => (so === 'east' ? q.x > uo.x : so === 'west' ? q.x < uo.x : so === 'north' ? q.y > uo.y : q.y < uo.y);
      if (so === 'west') bx.x0 = Math.max(bx.x0, uo.x); if (so === 'east') bx.x1 = Math.min(bx.x1, uo.x); if (so === 'south') bx.y0 = Math.max(bx.y0, uo.y); if (so === 'north') bx.y1 = Math.min(bx.y1, uo.y);
      Object.assign(J, { outletCut: true, outletSide: so, outletDot: +Math.max(Math.abs(uo.ux), Math.abs(uo.uy)).toFixed(3),
        outletCrossBack: [...line.pts.filter(q => q.s > sUp && q.s < Ldn - 200), ...J.line.pts.filter(q => q.s > J.sUp2 && q.s <= J.sJ2)].filter(beyondO).length });
    }
  }
  // EXP-2026-144 (RT_AREA, one river): the outlet cut as EXP-2026-143's, so the fill below the downstream end stays outside
  let area = null;
  if (AREA) {
    if (J && !OUTLET_CUT) throw new Error('RT_AREA with RT_JOIN needs RT_OUTLET_CUT=1');
    if (J) area = { outletSide: J.outletSide, outletDot: J.outletDot, outletCrossBack: J.outletCrossBack };
    else {
      const uo = at(line, Ldn - 100), so = Math.abs(uo.ux) > Math.abs(uo.uy) ? (uo.ux > 0 ? 'east' : 'west') : (uo.uy > 0 ? 'north' : 'south');
      const beyondO = (q) => (so === 'east' ? q.x > uo.x : so === 'west' ? q.x < uo.x : so === 'north' ? q.y > uo.y : q.y < uo.y);
      if (so === 'west') bx.x0 = Math.max(bx.x0, uo.x); if (so === 'east') bx.x1 = Math.min(bx.x1, uo.x); if (so === 'south') bx.y0 = Math.max(bx.y0, uo.y); if (so === 'north') bx.y1 = Math.min(bx.y1, uo.y);
      area = { outletSide: so, outletDot: +Math.max(Math.abs(uo.ux), Math.abs(uo.uy)).toFixed(3), outletCrossBack: line.pts.filter(q => q.s > sUp && q.s < Ldn - 200).filter(beyondO).length };
    }
    if (area.outletSide === entrySide || area.outletSide === J?.side) area.outletShared = true;
    // the ring boundary every 3 m inside the box: ground below its nearest section's level, and where the fill stopped at the pad
    const scan = () => { const r = { low: [], padM: 0, fb: 0, outfall: [], padLow: [] };
      for (let i = 0; i < ringXY.length; i++) { const a = ringXY[i], b = ringXY[(i + 1) % ringXY.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d < L; d += 3) { const x = a[0] + (b[0] - a[0]) * d / L, y = a[1] + (b[1] - a[1]) * d / L;
          if (x < bx.x0 + 3 || x > bx.x1 - 3 || y < bx.y0 + 3 || y > bx.y1 - 3) continue;
          const [h, dist] = near(x, y), v = zAt(x, y);
          if (dist > PAD - 60) r.padM += 3;
          if (dist > PAD - 60 && v < lvOf(h)) r.padLow.push([x, y, v]);
          if (AREA_OUTFALL && dist > PAD - 60 && v < lvOf(h)) r.outfall.push([x, y, v]);
          if (v < lvOf(h) + 0.5 && h.stem !== 2 && Math.abs(h.s) <= 1000) r.fb++;
          if (v < lvOf(h) && h.stem !== 2 && Math.abs(h.s) <= 1000) r.low.push({ s: h.s, ground: +v.toFixed(2), level: +lvOf(h).toFixed(2), x: Math.round(x), y: Math.round(y), dist: Math.round(dist) }); } }
      return r; };
    let sc = scan();
    // EXP-2026-144 A3 (RT_AREA_HELD=pad, with a held outlet level): the box side nearest the pad-cut low ring points is cut where
    // they start, and that side's edge cells inside the area are held at the outlet's level (app input heldSide)
    if (AREA_HELD && sc.padLow.length) {
      const P = sc.padLow, mx = P.reduce((a2, q) => a2 + q[0], 0) / P.length, my = P.reduce((a2, q) => a2 + q[1], 0) / P.length;
      const dists = { east: bx.x1 - mx, west: mx - bx.x0, north: bx.y1 - my, south: my - bx.y0 }, side = Object.keys(dists).reduce((a2, b2) => (dists[b2] < dists[a2] ? b2 : a2));
      const before = { ...bx }, gz = P.map(q => q[2]);
      if (side === 'east') bx.x1 = Math.min(...P.map(q => q[0])); if (side === 'west') bx.x0 = Math.max(...P.map(q => q[0]));
      if (side === 'north') bx.y1 = Math.min(...P.map(q => q[1])); if (side === 'south') bx.y0 = Math.max(...P.map(q => q[1]));
      const gU0 = toUTM(gauge[0], gauge[1], zone), cutLine = side === 'east' ? bx.x1 : side === 'west' ? bx.x0 : side === 'north' ? bx.y1 : bx.y0;
      area.held = { side, points: P.length, groundMin: +Math.min(...gz).toFixed(2), groundMax: +Math.max(...gz).toFixed(2), cutM: Math.round(Math.abs(cutLine - (side === 'east' ? before.x1 : side === 'west' ? before.x0 : side === 'north' ? before.y1 : before.y0))),
        gaugeToCutM: Math.round(Math.abs(cutLine - (side === 'east' || side === 'west' ? gU0[0] : gU0[1]))) };
      sc = scan();
    }
    let { low, padM, fb, outfall } = sc;
    // EXP-2026-144 A1: a low ring point counts only where the fill was stopped by the pad (cut off from ground it could reach);
    // a low point behind ground above the level (the fill stopped there, the ring's 30 m margin crossed it) is reported apart
    const cut = low.filter(q => q.dist > PAD - 60 && !AREA_OUTFALL), behind = low.filter(q => q.dist <= PAD - 60);
    if (AREA_OUTFALL) { const gU0 = toUTM(gauge[0], gauge[1], zone), gU = { x: gU0[0], y: gU0[1] }, gz = outfall.map(q => q[2]);
      area.outfall = { points: outfall.length, ringM: outfall.length * 3, groundMin: outfall.length ? +Math.min(...gz).toFixed(2) : null, groundMax: outfall.length ? +Math.max(...gz).toFixed(2) : null,
        gaugeDistMinM: outfall.length ? Math.round(Math.min(...outfall.map(q => Math.hypot(q[0] - gU.x, q[1] - gU.y)))) : null, ll: outfall.map(q => fromUTM(q[0], q[1], zone).map(v => +v.toFixed(6))) }; }
    Object.assign(area, { pad: PAD, ringLow: cut.length, ringLowAt: cut.slice(0, 20), ringLowBehind: behind.length, ringLowBehindAt: behind.slice(0, 20), padLimitedM: padM, grow: AREA_GROW, ringFreeboard: fb, reachCells: reach.reduce((a2, v2) => a2 + v2, 0) });
  }
  const clip = ([x, y]) => [Math.max(bx.x0, Math.min(bx.x1, x)), Math.max(bx.y0, Math.min(bx.y1, y))];
  const crossPts = crossOf(entrySide);
  const crossBack = crossPts.length;
  const ll = (xy) => fromUTM(xy[0], xy[1], zone).map(v => +v.toFixed(6));
  // the ring is not clipped to the box: the app clips it to its own grid, which sits at a slight angle (grid
  // convergence) to this UTM box, so a ring cut exactly at the side would stop short of the app's edge
  let ring = ringXY.map(ll), [w, s0] = ll([bx.x0, bx.y0]), [e, n] = ll([bx.x1, bx.y1]);
  // RT-3 Revision 1: cut the box on the app's own grid. The app makes its grid from the lon/lat box (gridFromLonLatBox:
  // the corners' UTM min/max, snapped out to 8 m), and grid convergence put that side 16 to 138 m past the inflow point.
  // Move the entry side's lon/lat edge until the app's side is the 8 m line just outside the planned cut, then put the
  // inflow point where the NLDI stem crosses that side (the crossing nearest the planned cut).
  const box = [w, s0, e, n], k = { west: 0, south: 1, east: 2, north: 3 }[entrySide], xSide = k === 0 || k === 2, lo = k < 2;
  const uLL = ll([u.x, u.y]);
  const appSide = () => { const g = gridFromLonLatBox(...box, 1), uA = toUTM(uLL[0], uLL[1], g.zone), v = xSide ? uA[0] : uA[1];
    const pts = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([lo_, la]) => toUTM(lo_, la, g.zone)).map(q => q[xSide ? 0 : 1]);
    const raw = lo ? Math.min(...pts) : Math.max(...pts), target = lo ? Math.floor(v / 8) * 8 : Math.ceil(v / 8) * 8;
    return { g, raw, target, side: xSide ? (lo ? g.x0 : g.x1) : (lo ? g.y0 : g.y1) }; };
  for (let it = 0; it < 30; it++) { const a = appSide(), aim = a.target + (lo ? 4 : -4), d = aim - a.raw;
    if (Math.abs(d) < 0.5 && a.side === a.target) break;
    box[k] += xSide ? d / (111320 * Math.cos(box[1] * Math.PI / 180)) : d / 110950; box[k] = +box[k].toFixed(7); }
  // EXP-2026-142 (RT_JOIN_SNAP=1): Revision 1 for the joining reach's cut as well, the two sides settled in turn
  let appSide2 = null;
  if (J?.side && JOIN_SNAP) {
    const k2 = { west: 0, south: 1, east: 2, north: 3 }[J.side], xS2 = k2 === 0 || k2 === 2, lo2 = k2 < 2, u2LL = J.inflowAt;
    appSide2 = () => { const g = gridFromLonLatBox(...box, 1), uA = toUTM(u2LL[0], u2LL[1], g.zone), v = xS2 ? uA[0] : uA[1];
      const pts = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(([lo_, la]) => toUTM(lo_, la, g.zone)).map(q => q[xS2 ? 0 : 1]);
      const raw = lo2 ? Math.min(...pts) : Math.max(...pts), target = lo2 ? Math.floor(v / 8) * 8 : Math.ceil(v / 8) * 8;
      return { g, raw, target, side: xS2 ? (lo2 ? g.x0 : g.x1) : (lo2 ? g.y0 : g.y1), xS2, lo2 }; };
    const snap = (fn, kk, xs, l) => { for (let it = 0; it < 30; it++) { const a = fn(), aim = a.target + (l ? 4 : -4), d = aim - a.raw;
      if (Math.abs(d) < 0.5 && a.side === a.target) break;
      box[kk] += xs ? d / (111320 * Math.cos(box[1] * Math.PI / 180)) : d / 110950; box[kk] = +box[kk].toFixed(7); } };
    for (let round = 0; round < 5; round++) { snap(appSide2, k2, xS2, lo2); const a1 = appSide(), a2 = appSide2(); if (a1.side === a1.target && a2.side === a2.target) break; snap(appSide, k, xSide, lo); }
    const a2 = appSide2(); if (a2.side !== a2.target) throw new Error(`RT_JOIN_SNAP: the app's ${J.side} side did not settle on the joining cut (${a2.side} vs ${a2.target})`);
  }
  const A = appSide(); if (A.side !== A.target) throw new Error(`Revision 1: the app's ${entrySide} side did not settle on the inflow cut (${A.side} vs ${A.target})`);
  [w, s0, e, n] = box;
  const aZone = A.g.zone, toA = (x, y) => toUTM(...fromUTM(x, y, zone), aZone), cAx = xSide ? 0 : 1;
  const stemA = stem0(sUp, Ldn).map(q => ({ ...q, a: toA(q.x, q.y) }));
  const outside = (q) => (lo ? q.a[cAx] < A.side : q.a[cAx] > A.side);
  const sideCross = [];
  for (let i = 1; i < stemA.length; i++) { const p0 = stemA[i - 1], p1 = stemA[i]; if (outside(p0) !== outside(p1)) { const t = (A.side - p0.a[cAx]) / (p1.a[cAx] - p0.a[cAx]);
    sideCross.push({ s: p0.s + t * (p1.s - p0.s), a: [p0.a[0] + t * (p1.a[0] - p0.a[0]), p0.a[1] + t * (p1.a[1] - p0.a[1])], into: outside(p0) }); } }
  // EXP-2026-142 (RT_JOIN_SNAP=1): the joining inflow point where its stem crosses its own app side, nearest its planned cut
  if (appSide2) {
    const a2 = appSide2(), c2 = a2.xS2 ? 0 : 1, st2 = []; for (let s1 = J.sUp2 - 200; s1 <= J.sJ2; s1 += 10) { const [x, y] = pos(J.line, s1); st2.push({ s: s1, a: toA(x, y) }); }
    const out2 = (q) => (a2.lo2 ? q.a[c2] < a2.side : q.a[c2] > a2.side), xs2 = [];
    for (let i = 1; i < st2.length; i++) { const p0 = st2[i - 1], p1 = st2[i]; if (out2(p0) && !out2(p1)) { const t = (a2.side - p0.a[c2]) / (p1.a[c2] - p0.a[c2]); xs2.push({ s: p0.s + t * (p1.s - p0.s), a: [p0.a[0] + t * (p1.a[0] - p0.a[0]), p0.a[1] + t * (p1.a[1] - p0.a[1])] }); } }
    const x2 = xs2.sort((a, b) => Math.abs(a.s - J.sUp2) - Math.abs(b.s - J.sUp2))[0] ?? null;
    Object.assign(J, { snapped: !!x2, appSide: a2.side, inflowAt: x2 ? fromUTM(x2.a[0], x2.a[1], aZone).map(v => +v.toFixed(6)) : J.inflowAt, crossFromCutM: x2 ? Math.round(Math.abs(x2.s - J.sUp2)) : null, sideCrossings: xs2.length });
  }
  const entryCross = sideCross.filter(c => c.into).sort((a, b) => Math.abs(a.s - sUp) - Math.abs(b.s - sUp))[0] ?? null;
  const inflowLL = entryCross ? fromUTM(entryCross.a[0], entryCross.a[1], aZone).map(v => +v.toFixed(6)) : null;
  const rev1 = { appZone: aZone, side: A.side, plannedCutInM: Math.round(Math.abs((lo ? 1 : -1) * ((xSide ? toA(u.x, u.y)[0] : toA(u.x, u.y)[1]) - A.side)) * 10) / 10,
    crossings: sideCross.map(c => ({ s: Math.round(c.s), into: c.into })), crossAtS: entryCross ? Math.round(entryCross.s) : null,
    crossFromCutM: entryCross ? Math.round(Math.hypot(entryCross.a[0] - toA(u.x, u.y)[0], entryCross.a[1] - toA(u.x, u.y)[1]) * 10) / 10 : null,
    backAfter: entryCross ? stemA.filter(q => q.s > entryCross.s + 100 && q.s < Ldn && outside(q)).length : null };
  // EXP-2026-142 (RT_JOIN): low points on the ring boundary (within 15 m) inside the box, and the outlet's side
  if (J) {
    const segs = ringXY.map((p, i) => [p, ringXY[(i + 1) % ringXY.length]]), dSeg = (x, y) => Math.min(...segs.map(([a, b]) => { const ux = b[0] - a[0], uy = b[1] - a[1], L2 = ux * ux + uy * uy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / L2)); return Math.hypot(x - a[0] - t * ux, y - a[1] - t * uy); }));
    J.edgeLowRing = edgeLow.filter(q => q.x >= bx.x0 && q.x <= bx.x1 && q.y >= bx.y0 && q.y <= bx.y1 && dSeg(q.x, q.y) <= 15).length;
    const [ox, oy] = pos(line, Ldn), dSide = { west: ox - bx.x0, east: bx.x1 - ox, south: oy - bx.y0, north: bx.y1 - oy };
    if (!J.outletCut) J.outletSide = Object.entries(dSide).sort((a, b) => a[1] - b[1])[0][0];
  }
  const cells = (bx.x1 - bx.x0) * (bx.y1 - bx.y0), ringArea = Math.abs(ringXY.map(clip).reduce((a, p, i, A) => { const q = A[(i + 1) % A.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  // stepped inflow: 7 levels log-spaced over the measured range; each held for 3 travel times at 1 m/s, at least 60 min
  // (floored at 1/2000 of the top: a reading of 0.00 m³/s cannot be spaced on log Q; the low-flow row is not scored)
  // Revision 2: the reach is first filled for 2 holds at the top flow (the warm-up), then the levels run from the top
  // down, so each step only drains and no floodplain hollow is still filling when a level is read (the Cibolo A run of
  // Revision 1: 117,000 m³ went into dry hollows below the gauge, and the outlet lagged the inflow at 5 of 7 steps)
  // RT-2: 3 levels from the lowest to the highest direct measurement at or above Q2/2 (REGISTRATION.md)
  const qs = ms.map(m => m.q), qHigh = [...qs.filter(q => q >= cand.q2 * CFS / 2), ...(pk ? pk.map(p => p.q) : [])], qHi = pk ? Math.max(...qHigh) : Math.max(...qs), qLo = Math.min(...qHigh), nLv = 3;
  if (!(qHigh.length >= 3)) throw new Error(`${site.id}: ${qHigh.length} direct measurements${pk ? ' and counted peaks' : ''} at or above Q2/2 (3 needed)`);
  const levels = Array.from({ length: nLv }, (_, i) => qLo * (qHi / qLo) ** (i / (nLv - 1))).map((q, i, a) => (i && q <= a[i - 1] ? a[i - 1] * 1.05 : q));   // equal ends: spread 5 %
  const hold = Math.max(120, Math.ceil((6 * (Ldn - sUp) / 1.0) / 60 / 5) * 5); // RT-3: 6 travel times, at least 120 min
  const gaugeXY = toUTM(gauge[0], gauge[1], zone), zg = prof.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a))[1];
  // section lines for the books: at the gauge and 200 m above the downstream edge, across the whole corridor
  // Revision 5: each section walks out from its own channel point along the section's normal, 3 m at a time, and stops
  // before it leaves the ring or the box, or comes within 25 m of the main stem anywhere more than 150 m along the river
  // from it (another meander). Before, the ends were clamped to the box one coordinate at a time, which tilted the line
  // (04125460: the gauge section crossed the stem 689 m below the gauge, and the outlet section crossed it twice).
  const inRing = (x, y) => { let c = false; for (let i = 0, j = ringXY.length - 1; i < ringXY.length; j = i++) { const [xi, yi] = ringXY[i], [xj, yj] = ringXY[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const inBox = (x, y) => x > bx.x0 + 3 && x < bx.x1 - 3 && y > bx.y0 + 3 && y < bx.y1 - 3;
  const stem = []; for (let s1 = sUp - 200; s1 <= Ldn + 200; s1 += 10) { const [x, y] = pos(line, s1); stem.push({ x, y, s: s1 }); }   // every 10 m
  const otherStem = (x, y, s0) => stem.some(q => Math.abs(q.s - s0) > 150 && (q.x - x) ** 2 + (q.y - y) ** 2 < 625);
  const section = (s) => {
    const h = sm.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)), c = at(line, s), ends = [];
    for (const [sign, max] of [[-1, AREA ? PAD : h.l], [1, AREA ? PAD : h.r]]) { let o = 0;   // EXP-2026-144: to the ring
      for (let d = 3; d <= max - 5; d += 3) { const x = c.x + sign * c.uy * d, y = c.y - sign * c.ux * d; if (!inRing(x, y) || !inBox(x, y) || otherStem(x, y, s)) break; o = d; }
      ends.push([c.x + sign * c.uy * o, c.y - sign * c.ux * o]); }
    return ends.map(ll);
  };
  // the check (--plan): each section crosses the main stem once, the gauge section within 30 m of the gauge
  const crossings = (sec, s0) => { const [a, b] = sec.map(q => toUTM(q[0], q[1], zone)), out = [];
    const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    for (let i = 1; i < stem.length; i++) { const p = [stem[i - 1].x, stem[i - 1].y], q = [stem[i].x, stem[i].y]; if (o(a, b, p) * o(a, b, q) <= 0 && o(p, q, a) * o(p, q, b) < 0) out.push(Math.round((stem[i - 1].s + stem[i].s) / 2 - s0)); }
    return out; };
  return {
    site, name: p.monitoring_location_name, gauge, zone, datum, datumAcyM: (p.altitude_accuracy ?? 0) * FT, areaKm2, bankfull: bf, slope: S, backwaterM: Lbw,
    upM: upUsed, upPlannedM: site.up + shift, stemAboveGaugeM: Math.round(avail), downM: Ldn, entrySide, crossBack: Math.max(crossBack, rev1.backAfter ?? 0), crossBackPlannedCut: crossBack, rev1, noEntry: !entryCross, ringCross, ringCorners: ringXY.length, box: [w, s0, e, n], ring, boxCells: cells, corridorM2: ringArea, maxHalfWidthM: Math.max(...sm.map(h => Math.max(h.l, h.r))),
    measurements: ms, ...(pk ? { peakref: { file: process.env.RT_PEAKREF, peaks: pk, directHigh: qHigh.length - pk.length } } : {}), q2Cfs: cand.q2, qMean, qMeanDays: days, hTop, lidarAtGauge: zg, gaugeOffLineM: line.gaugeOffM, steps: levels.map(q => [+q.toFixed(3), hold]).reverse(), fill: { q: +qHi.toFixed(3), hours: +(2 * hold / 60).toFixed(2) }, holdMin: hold, totalH: hold * nLv / 60 + 2 * hold / 60,
    ...(area ? { area: { ...area, ringXY: J ? undefined : ringXY, boxXY: bx } } : {}),   // EXP-2026-144
    ...(J ? { join: { id: J.id, name: J.name, gauge: J.gauge, areaKm2: J.areaKm2, junctionS: Math.round(J.sJ1), junctionS2: Math.round(J.sJ2), upM: J.up2, slope: J.slope, entrySide: J.side, crossBack: J.crossBack, cutByMain: J.cutByMain, inflowAt: J.inflowAt, edgeLow: edgeLow.filter(q => q.stem === 2).length, ...(JOIN_SNAP ? { snapped: J.snapped, appSide: J.appSide, crossFromCutM: J.crossFromCutM, sideCrossings: J.sideCrossings } : {}), edgeLowRing: J.edgeLowRing, outletSide: J.outletSide, cutDot: J.cutDot, cutByDirection: J.cutByDirection, ...(J.outletCut ? { outletCut: true, outletDot: J.outletDot, outletCrossBack: J.outletCrossBack } : {}), maxHalfWidthM: Math.max(...sm2.map(h => Math.max(h.l, h.r))), widths: sm2.map(h => [h.s, h.l, h.r]), outletLidar: prof.reduce((a, b) => (Math.abs(b[0] - (Ldn - 200)) < Math.abs(a[0] - (Ldn - 200)) ? b : a))[1], ringXY, boxXY: bx, stemXY: line.pts.filter(q => q.s >= sUp && q.s <= Ldn).map(q => [Math.round(q.x), Math.round(q.y)]), stem2XY: J.line.pts.filter(q => q.s >= J.sUp2 && q.s <= J.sJ2).map(q => [Math.round(q.x), Math.round(q.y)]), ...(JOIN_SNAP ? {} : { snapped: false }) } } : {}),
    sections: { gauge: section(0), outlet: section(Ldn - 200) }, sectionCheck: { gauge: crossings(section(0), 0), outlet: crossings(section(Ldn - 200), Ldn - 200) }, edgeLow, widened, lidarNearGauge: (() => { let lo = Infinity; for (let a = -60; a <= 60; a += 3) for (let b = -60; b <= 60; b += 3) if (a * a + b * b <= 3600) { const v = zAt(gaugeXY[0] + a, gaugeXY[1] + b); if (v < lo) lo = v; } return lo; })(), ghRange: [Math.min(...ms.map(m => m.gh)) + datum, hTop], comid: line.comid, probe: (() => { const c = at(line, 0); return { c, H: hTop + 1.5, vals: [0, 30, 60, 120, 240, 480, 960].map(o => [o, zAt(c.x - c.uy * o, c.y + c.ux * o), zAt(c.x + c.uy * o, c.y - c.ux * o)]) }; })(), grid: { x0: grid.x0, y1: grid.y1, nx: grid.nx, ny: grid.ny }, widths: sm.map(h => [h.s, h.l, h.r]), crossAt: crossPts.map(q => Math.round(q.s)), inflowAt: inflowLL ?? ll([u.x, u.y]), plannedCutAt: ll([u.x, u.y]), gaugeXY,
  };
}

/** Revision 5: a section that does not cross the main stem exactly once (the gauge section within 30 m of the gauge). */
export function sectionFault(pl) {
  const g = pl.sectionCheck?.gauge ?? [], o = pl.sectionCheck?.outlet ?? [];
  if (g.length !== 1 || Math.abs(g[0]) > 30) return `gauge section crosses the main stem at [${g.join(', ')}] m from the gauge (once, within 30 m, needed)`;
  if (o.length !== 1) return `outlet section crosses the main stem ${o.length} times (once needed)`;
  return null;
}

/** The FloodSim project for a site and configuration (A: lidar; B: + estimated bathymetry). */
export function projectFor(pl, config) {
  const tag = [opt('extend') ? `ext${opt('extend')}` : '', opt('shift') ? `shift${opt('shift')}` : ''].filter(Boolean).join(' ');
  // EXP-2026-142 (a joined plan with RT_JOIN_SCALE / RT_OUTLET_LEVEL set): the second inflow and the fixed outlet level
  const j2 = pl.join && process.env.RT_JOIN_SCALE ? { at: pl.join.inflowAt, scale: Number(process.env.RT_JOIN_SCALE) } : null;
  const outLv = pl.join && process.env.RT_OUTLET_LEVEL ? Number(process.env.RT_OUTLET_LEVEL) : null;
  if (j2 && !(j2.scale > 0)) throw new Error('RT_JOIN_SCALE takes a positive number'); if (outLv != null && !Number.isFinite(outLv)) throw new Error('RT_OUTLET_LEVEL takes metres NAVD88');
  const name = `RT-3 ${pl.site.id} ${config}${tag ? ' ' + tag : ''}${DX === '4' ? ' dry' : ''}${pl.stepsOverride ? ' peaks' : ''}${pl.stepOrder === 'rising' ? ' rising' : ''}${j2 ? ' join' : ''}${outLv != null ? ' tide' : ''}${pl.area ? ' area' : ''}${pl.area?.outfall?.points ? ' outfall' : ''}${pl.area && pl.area.grow !== 30 ? ' g' + pl.area.grow : ''}${pl.area?.held ? ' held' : ''}`;
  const steadyTest = { steps: pl.steps, fill: pl.fill, settle: { startLevel: false, change: 0.01, capHours: +(pl.totalH + 12).toFixed(2) }, ramp: 10, inflow: pl.inflowAt, ...(j2 ? { inflow2: j2 } : {}), gauge: { site: pl.site.id, name: pl.name, lon: pl.gauge[0], lat: pl.gauge[1] } };
  const inputs = {
    dxSel: DX, bathySel: config === 'B' ? pl.site.curve : 'off', steadyTest: JSON.stringify(steadyTest),
    tail: '0', startWater: 'lidar', infilModel: 'const', roof: '0', bankOn: false, sedOn: false, debrisOn: false, csoOn: false,
    giPave: '0', giGarden: '0', giRoof: '0', giTank: '0', speed: '100', calManning: '1', calInfil: '1', frameEvery: '300',
    ...(outLv != null ? { outGauge: '', outStage: String(outLv), outSide: pl.join.outletSide } : {}),
    // EXP-2026-144 (RT_AREA): walls outside the polygon, every box side closed but the outlet (held: all walls, the held cells drain)
    ...(pl.area ? { polyEdge: 'wall', sideEdges: outLv != null ? 'closed' : 'closedOut', ...(outLv != null ? {} : { outSide: pl.area.outletSide }) } : {}),
    ...(pl.area?.outfall?.points ? { polySinks: JSON.stringify(pl.area.outfall.ll) } : {}), // EXP-2026-145
    ...(pl.area?.held ? { heldSide: pl.area.held.side } : {}), // EXP-2026-144 A3
  };
  const lines = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { type: 'cline', name: 'gauge section' }, geometry: { type: 'LineString', coordinates: pl.sections.gauge } },
    { type: 'Feature', properties: { type: 'cline', name: 'outlet section' }, geometry: { type: 'LineString', coordinates: pl.sections.outlet } },
  ] };
  const project = { version: 1, area: pl.box, poly: pl.ring, place: `${pl.name} (RT-3, configuration ${config}${DX === '4' ? ', P2 dry run at 4 m' : ''})`, stormSrc: 'const', drainSrc: 'none',
    inputs, view: { center: [(pl.box[0] + pl.box[2]) / 2, (pl.box[1] + pl.box[3]) / 2], zoom: 14 }, obs: [], name, app: 'FloodSim', maps: [] };
  return { name, project, lines };
}

async function main() {
  const only = opt('site'), configs = ['A'];
  const plans = [];
  for (const site of SITES.filter(s => (only ? s.id === only : s.role === 'site'))) {
    let pl; try { pl = withSteps(await planSite(site), RT_STEPS); } catch (e) { console.log(`${site.id} INVALID SETUP (build): ${e.message}`); plans.push({ site, invalid: e.message }); continue; } plans.push(pl);
    if (pl.boxCells > 20e6) console.log(`${site.id} INVALID SETUP: ${(pl.boxCells / 1e6).toFixed(1)} M cells at 1 m (limit 20 M)`);
    if (pl.noEntry) console.log(`${site.id} INVALID SETUP: Revision 1: the main stem does not cross the app grid's ${pl.entrySide} side into the box`);
    if (pl.crossBack) console.log(`${site.id} INVALID SETUP: the main stem crosses back over the inflow cut`);
    if (pl.ringCross) console.log(`${site.id} INVALID SETUP: the domain ring crosses itself ${pl.ringCross} times`);
    const secBad = sectionFault(pl); if (secBad) console.log(`${site.id} INVALID SETUP: ${secBad}`);
    if (pl.area) console.log(`  area (EXP-2026-144): outlet ${pl.area.outletSide} (dot ${pl.area.outletDot}, ${pl.area.outletCrossBack} stem points beyond)${pl.area.outletShared ? ' SHARED with an inflow side' : ''}; ringLow ${pl.area.ringLow} within 1000 m of the gauge; pad-limited ring ${pl.area.padLimitedM} m at pad ${pl.area.pad} m; reach ${(pl.area.reachCells * 9 / 1e6).toFixed(2)} km²`);
    if (pl.area?.outfall) console.log(`  outfall (EXP-2026-145): ${pl.area.outfall.points} ring points (${pl.area.outfall.ringM} m), ground ${pl.area.outfall.groundMin}-${pl.area.outfall.groundMax} m, nearest ${pl.area.outfall.gaugeDistMinM} m from the gauge`);
    const f = (v, d = 0) => v.toFixed(d);
    console.log(`${site.id} ${pl.name}\n  ${pl.measurements.length} measurements, Q ${f(pl.steps.at(-1)[0], 2)}–${f(pl.steps[0][0], 1)} m³/s (filled ${pl.fill.hours} h at the top, then stepped down); slope ${pl.slope.toExponential(2)}; bankfull D ${f(pl.bankfull.D, 2)} m (${site.curve}); 5D/S ${f(pl.backwaterM)} m` +
      `\n  domain ${pl.upM} m up, ${f(pl.downM)} m down; entry from the ${pl.entrySide}${pl.crossBack ? ` (WARNING: the line crosses back over the cut at ${pl.crossBack} points)` : ''}; box ${f(pl.boxCells / 1e6, 1)} M cells at 1 m, ring ${pl.ringCorners} corners, ${pl.ringCross} self-crossings, corridor ${f(pl.corridorM2 / 1e6, 2)} km², widest half ${f(pl.maxHalfWidthM)} m` +
      `\n  gauge ${f(pl.gaugeOffLineM)} m off the NHD line; lidar there ${f(pl.lidarAtGauge, 2)} m, measured top ${f(pl.hTop, 2)} m NAVD88; ${pl.steps.length} levels × ${pl.holdMin} min + the fill = ${f(pl.totalH, 1)} h simulated`);
    if (argv.includes('--plan')) continue;
    if (argv.includes('--rt1-only')) { for (const config of configs) { const dir = path.join(projectsDir, projectFor(pl, config).name); fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config, ...pl, ring: undefined }, null, 1)); console.log(`  rt1.json rewritten in "${projectFor(pl, config).name}"`); } continue; }
    for (const config of configs) {
      const { name, project, lines } = projectFor(pl, config), dir = path.join(projectsDir, name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
      fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
      fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config, ...pl, ring: undefined }, null, 1));
      console.log(`  wrote "${name}"`);
    }
  }
  if (argv.includes('--plan')) fs.writeFileSync(path.join(here, 'plan.json'), JSON.stringify(plans.map(p => (p.invalid ? p : { site: p.site, name: p.name, boxCells: p.boxCells, upM: p.upM, downM: p.downM, slope: p.slope, steps: p.steps, totalH: p.totalH, measurements: p.measurements.length, crossBack: p.crossBack, ringCross: p.ringCross, sectionCheck: p.sectionCheck, rev1: p.rev1, inflowAt: p.inflowAt, invalid: p.noEntry ? 'stem does not cross the app side' : p.boxCells > 20e6 ? 'over 20 M cells' : p.crossBack ? 'crosses back' : p.ringCross ? 'ring crosses itself' : sectionFault(p) })), null, 1));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
