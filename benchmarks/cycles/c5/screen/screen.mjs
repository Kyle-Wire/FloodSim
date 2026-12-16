// EXP-2026-117 (T1, CPU, no solver, no model level compared with any measurement): which of a fixed list of 22 Northeast
// DEV gauges pass the RT-2/RT-3 screens, applied in order and unchanged:
//   (a) RT-2 metadata filters (rt2/REGISTRATION.md "The draw" item 2), on the same Water Data API monitoring-location
//       fields rt2/screen.mjs reads (drainage_area, vertical_datum, altitude_accuracy, altitude_method_code, altitude);
//       "not tidal" = the RT-2 pool's site_type_code ST (tidal streams are ST-TS) and the EXP-116 inventory's tidal flag;
//   (b) ../../../rating/screen.mjs screenSite, then rt2/screen.mjs's reference-scatter test (its lines, copied below and
//       checked against the file at run time);
//   (c) the structure check and rule(): rt2/sites.mjs's site() as rt4/sites.mjs carries it (the same check, with the
//       OSM answer read from the local Geofabrik state extract by rt4/osm_sites.py instead of Overpass, which has banned
//       this computer; EXP-2026-108 checked the reader against saved Overpass answers). rt4's site() is loaded from
//       rt4/sites.mjs's own text (only its "here" line points back at rt4/, and its main() is not called). A box with no
//       extract, or one running past the state extract, is "deferred (structures)", never a fail;
//   (d) RT-3 P1: rt3/build.mjs planSite (as --plan) + rt3/p1.mjs's fault expression and edgeCheck (edgeCheck loaded
//       from p1.mjs's own text; p1.mjs is not imported, since it runs and writes rt3/p1.json on import). planSite reads
//       a site's Q2 row from rt2/rt3 candidates.json; the row is supplied in memory (fs.readFileSync of
//       rt3/candidates.json answers with the file's rows plus these sites' rows). No registered file is written.
// Writes only under benchmarks/cycles/c5/screen/: screen.json, screen.md. Measured levels (hTop, ghRange) are kept in
// screen.json only and never printed.
//   node benchmarks/cycles/c5/screen/screen.mjs [--log <live log>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..', '..', '..', '..'), RATING = path.join(ROOT, 'benchmarks', 'rating');
const argv = process.argv.slice(2), li = argv.indexOf('--log'), LIVE = li >= 0 ? argv[li + 1] : null;
const say = (s) => { console.log(s); if (LIVE) fs.appendFileSync(LIVE, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };

// ---------------------------------------------------------------- Overpass is banned on this machine: never asked
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => (/overpass/i.test(new URL(typeof u === 'string' ? u : u.url ?? String(u)).hostname) ? Promise.reject(new Error('Overpass blocked (EXP-2026-117)')) : realFetch(u, o));

// ---------------------------------------------------------------- the fixed list (EXP-2026-117 item 1)
const INV = JSON.parse(fs.readFileSync(path.join(here, '..', 'inventory', 'gauges.json'), 'utf8')).gauges;
const LIST = INV.filter(r => r.bucket === 'DEV' && (r.region !== 'vd-river-ne' || r.km_to_region <= 5));
// EXP-2026-118 reuses (c) and (d) from here (import, not run): the screen runs only when this file is the script
const MAIN = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (MAIN) say(`EXP-2026-117: ${LIST.length} DEV gauges: ${LIST.map(r => r.usgsId).join(' ')}`);
if (MAIN && LIST.length !== 22) { say(`expected 22 ids, got ${LIST.length}`); process.exit(2); }
const STATE = { NJ: 'New Jersey', PA: 'Pennsylvania', NY: 'New York' };

// ---------------------------------------------------------------- (b) the RT-2 scatter test, copied from rt2/screen.mjs main()
const { screenSite } = await import(pathToFileURL(path.join(RATING, 'screen.mjs')).href);
const { referenceScatter } = await import(pathToFileURL(path.join(RATING, 'score.mjs')).href);
const API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections', FT = 0.3048, CFS = 0.028316846592;
const DIRECT = /mid-section|acoustic doppler|adcp|current meter|mean-section|velocity/i;
const SCATTER_LINES = [
  "    for (const p of fm) { if (+p.year < 2010) continue; const x = v.get(p.field_visit_id) ?? {}; v.set(p.field_visit_id, x);",
  "      if (p.parameter_code === '00060' && p.reading_type === 'Discharge') Object.assign(x, { q: +p.value * CFS, how: p.observing_procedure, rated: p.measurement_rated });",
  "      if (p.parameter_code === '00065' && p.reading_type === 'MeanGageHeight') x.gh = +p.value * FT; }",
  "    const ms = [...v.values()].filter(x => Number.isFinite(x.q) && Number.isFinite(x.gh) && x.q > 0 && DIRECT.test(x.how ?? '') && !/poor/i.test(x.rated ?? '')).sort((a, b) => a.q - b.q);",
  "    const scatter = referenceScatter(ms);",
];
const rt2screen = fs.readFileSync(path.join(RATING, 'rt2', 'screen.mjs'), 'utf8').replace(/\r\n/g, '\n');   // the checkout may have CRLF
if (!rt2screen.includes(SCATTER_LINES.join('\n'))) throw new Error('rt2/screen.mjs scatter lines changed: copy them again');
// rt2/screen.mjs's cached get()/all() are module-private, so they are loaded from rt2's own text (same cache, same names).
const getSrc = rt2screen.slice(rt2screen.indexOf('let last = 0;'), rt2screen.indexOf('// mulberry32'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp117-'));
fs.writeFileSync(path.join(tmp, 'rt2get.mjs'), `import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';\nconst CACHE = ${JSON.stringify(path.join(RATING, '.cache'))};\n${getSrc}\nexport { get, all };\n`);
const { get, all } = await import(pathToFileURL(path.join(tmp, 'rt2get.mjs')).href);
async function scatterOf(id) {      // the lines above, unchanged, in a function
  const fm = (await all(`${API}/field-measurements/items?monitoring_location_id=${id}&limit=10000&f=json`)).map(f => f.properties);
  const v = new Map();
  for (const p of fm) { if (+p.year < 2010) continue; const x = v.get(p.field_visit_id) ?? {}; v.set(p.field_visit_id, x);
    if (p.parameter_code === '00060' && p.reading_type === 'Discharge') Object.assign(x, { q: +p.value * CFS, how: p.observing_procedure, rated: p.measurement_rated });
    if (p.parameter_code === '00065' && p.reading_type === 'MeanGageHeight') x.gh = +p.value * FT; }
  const ms = [...v.values()].filter(x => Number.isFinite(x.q) && Number.isFinite(x.gh) && x.q > 0 && DIRECT.test(x.how ?? '') && !/poor/i.test(x.rated ?? '')).sort((a, b) => a.q - b.q);
  const scatter = referenceScatter(ms);
  return scatter;
}

// ---------------------------------------------------------------- (c) rt4/sites.mjs site() + rule(), from its own text
const rt4src = fs.readFileSync(path.join(RATING, 'rt4', 'sites.mjs'), 'utf8');
const HERE_LINE = "const here = path.dirname(fileURLToPath(import.meta.url));", MAIN_LINE = "if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();";
if (!rt4src.includes(HERE_LINE) || !rt4src.includes(MAIN_LINE)) throw new Error('rt4/sites.mjs layout changed');
fs.writeFileSync(path.join(tmp, 'rt4sites.mjs'), rt4src.replace(HERE_LINE, `const here = ${JSON.stringify(path.join(RATING, 'rt4'))};`).replace(MAIN_LINE, 'export { site };'));
const { site: structureSite, rule, extractFor } = await import(pathToFileURL(path.join(tmp, 'rt4sites.mjs')).href);
const rt2rule = fs.readFileSync(path.join(RATING, 'rt2', 'sites.mjs'), 'utf8'), ruleOf = (s) => s.slice(s.indexOf('const CONTROL'), s.indexOf('async function main'));
if (ruleOf(rt2rule) !== ruleOf(rt4src)) throw new Error('rt4 rule() differs from rt2 rule()');

// ---------------------------------------------------------------- (d) RT-3 P1, Q2 rows supplied in memory
const memRows = [];
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND && memRows.length) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const { mainStem } = await import(pathToFileURL(path.join(RATING, 'rt2', 'crossings.mjs')).href);
const geo = await import(pathToFileURL(path.join(ROOT, 'src', 'geo.js')).href);
const p1src = realRead.call(fs, path.join(RATING, 'rt3', 'p1.mjs'), 'utf8');
const edgeSrc = p1src.slice(p1src.indexOf('function edgeCheck'), p1src.indexOf('for (const site of SITES'));
const edgeCheck = new Function('gridFromLonLatBox', 'toUTM', 'insideRing', `${edgeSrc}\nreturn edgeCheck;`)(geo.gridFromLonLatBox, geo.toUTM, geo.insideRing);
const FAULT = "const fault = pl.noEntry ? 'Revision 1: the stem does not cross the app side into the box' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'the stem crosses back over the inflow cut' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);";
if (!p1src.includes(FAULT)) throw new Error('rt3/p1.mjs fault expression changed');
const faultOf = (pl) => (pl.noEntry ? 'Revision 1: the stem does not cross the app side into the box' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'the stem crosses back over the inflow cut' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl));

// GPU estimate (as c4/sizing/sizing.mjs: wall x cells ratio x hours ratio): RT-3's filed P3 runs give a wall time per
// 1 m cell per simulated hour (c4/sizing/sizing.json "old"); the median of those rates, and its range, scale each passer.
const OLD = JSON.parse(realRead.call(fs, path.join(here, '..', '..', 'c4', 'sizing', 'sizing.json'), 'utf8')).sites.map(s => s.old).filter(o => o.gpuWallS && o.boxCells && o.totalH);
const rates = OLD.map(o => o.gpuWallS / (o.boxCells * o.totalH)).sort((a, b) => a - b), med = rates.length % 2 ? rates[rates.length >> 1] : (rates[rates.length / 2 - 1] + rates[rates.length / 2]) / 2;
const gpuH = (cells, h) => ({ est: +(med * cells * h / 3600).toFixed(2), lo: +(rates[0] * cells * h / 3600).toFixed(2), hi: +(rates.at(-1) * cells * h / 3600).toFixed(2) });

// ---------------------------------------------------------------- (c) and (d) for one site (EXP-2026-117; reused by EXP-2026-118)
// e: the site's record (filled in), r: its inventory row, s: its monitoring location, q2Cfs: its Q2. true when it passes P1.
export async function structuresAndP1(e, r, s, q2Cfs, tag, stop, say, from) {
  const id = r.usgsId, uid = 'USGS-' + id;
  // (c)
  const st = STATE[r.state] ?? r.state;
  if (!extractFor(st)) { stop('c', `deferred (structures): no OSM extract for ${st}`, true); return false; }
  let c; try { c = await structureSite({ id, name: r.name, lon: s.lon, lat: s.lat, state: st }); }
  catch (err) { if (err.deferred) { stop('c', `deferred (structures): ${err.message}`, true); return false; } c = { error: err.message }; }
  const v = rule(c);
  e.structures = { comid: c.comid ?? null, lineKm: c.lineKm ?? null, found: c.found ?? null, error: c.error ?? null, ok: v.ok, why: v.why ?? null, up: v.up ?? null, joinM: v.joinM ?? null };
  if (!v.ok) { stop('c', v.why); return false; }
  e.reached = 'c'; say(`${tag} passed (c): inflow ${v.up} m above`);
  // (d)
  memRows.push({ id: uid, name: r.name, state: st, areaMi2: s.drainage_area, q2: q2Cfs, from: from });
  const siteEntry = { id, region: st, up: v.up, curve: 'USA', role: 'site' };
  let pl; try { pl = await planSite(siteEntry); } catch (err) { stop('d', 'build: ' + err.message); return false; }
  const fault = faultOf(pl);
  const stem = await mainStem(pl.gauge, geo.gridFromLonLatBox(...pl.box, 1).zone, Math.max(4, Math.ceil(pl.upM / 1000) + 2), 30);
  const ec = edgeCheck(pl, stem), pass = !fault && ec.ok;
  const why = fault ?? (ec.ok ? null : Math.abs(ec.inflowInFromSideM) > 20 ? `the inflow point is ${ec.inflowInFromSideM} m from the ${ec.side} side (20 m allowed)` : ec.crossing ? `the stem crosses the ${ec.side} side ${ec.crossing.offFromInflowM} m from the inflow point (20 m allowed)` : `the stem does not cross the ${ec.side} side from outside`);
  e.p1 = { pass, why, boxCells: Math.round(pl.boxCells), maxHalfWidthM: pl.maxHalfWidthM, edgeLow: pl.edgeLow.length, widened: pl.widened, corridorM2: Math.round(pl.corridorM2), upM: pl.upM, downM: Math.round(pl.downM), entrySide: pl.entrySide,
    crossBack: pl.crossBack, ringCross: pl.ringCross, sectionCheck: pl.sectionCheck, edge: ec, holdMin: pl.holdMin, totalH: +pl.totalH.toFixed(2), steps: pl.steps.length, stepFlowsM3s: pl.steps.map(q => q[0]), nMeasurements: pl.measurements.length, ...(pl.peakref ? { peakref: { file: pl.peakref.file, nPeaks: pl.peakref.peaks.length, directHigh: pl.peakref.directHigh } } : {}),
    hTop: pl.hTop, ghRange: pl.ghRange, gpuH: gpuH(pl.boxCells, pl.totalH) };   // hTop, ghRange: measured levels, kept here only
  if (!pass) { stop('d', why); return false; }
  e.reached = 'd'; e.stage = 'passed';
  say(`${tag} passed (d): ${(pl.boxCells / 1e6).toFixed(1)} M cells, ${pl.totalH.toFixed(1)} h simulated, est ${e.p1.gpuH.est} GPU h (${e.p1.gpuH.lo}-${e.p1.gpuH.hi})`);
  return true;
}

// ---------------------------------------------------------------- the screen
if (MAIN) {
const out = { experiment: 'FloodSim/EXP-2026-117', made: new Date().toISOString(), list: LIST.map(r => r.usgsId), gpuRate: { source: 'c4/sizing/sizing.json old (RT-3 P3 filed runs)', n: rates.length, medianSPerCellH: med, minSPerCellH: rates[0], maxSPerCellH: rates.at(-1) }, sites: [] };
const save = () => fs.writeFileSync(path.join(here, 'screen.json'), JSON.stringify(out, null, 1));
for (const [i, r] of LIST.entries()) {
  const id = r.usgsId, uid = 'USGS-' + id, tag = `[${i + 1}/${LIST.length}] ${id}`;
  const e = { id, name: r.name, state: r.state, region: r.region, kmToRegion: r.km_to_region, stage: null, reached: null, reason: null };
  out.sites.push(e);
  const stop = (stage, reason, deferred = false) => { e.stage = stage; e.reason = reason; e.deferred = deferred; say(`${tag} ${deferred ? 'deferred' : 'failed'} (${stage}): ${reason}`); save(); };
  try {
    // (a)
    const loc = await get(`${API}/monitoring-locations/items/${uid}?f=json`);   // the URL planSite reads
    if (!loc) { stop('a', 'no monitoring location in the Water Data API'); continue; }
    const s = { ...loc.properties, lon: loc.geometry?.coordinates?.[0], lat: loc.geometry?.coordinates?.[1] };
    e.meta = { areaMi2: s.drainage_area, datum: s.vertical_datum, acyFt: s.altitude_accuracy, method: s.altitude_method_code, siteType: s.site_type_code, lon: s.lon, lat: s.lat };
    const a = (() => {
      if (!(s.drainage_area >= 5 && s.drainage_area <= 400)) return `drainage area ${s.drainage_area ?? 'blank'} mi² (5-400)`;
      if (s.vertical_datum !== 'NAVD88') return `datum ${s.vertical_datum ?? 'blank'} (NAVD88 needed)`;
      const acy = Number(s.altitude_accuracy); if (s.altitude_accuracy == null || s.altitude_accuracy === '' || !(acy <= 1.0)) return `altitude accuracy ${s.altitude_accuracy ?? 'blank'} ft (<= 1.0 needed)`;
      if (/^[MNR]$/i.test(String(s.altitude_method_code ?? '').trim())) return `altitude method ${s.altitude_method_code} (map, DEM or reported)`;
      if (!(s.altitude > -1000)) return 'no altitude';
      if (s.site_type_code !== 'ST' || r.tidal) return `tidal or not a stream site (${s.site_type_code})`;
      return null;
    })();
    if (a) { stop('a', a); continue; }
    e.reached = 'a'; say(`${tag} passed (a)`);
    // (b)
    const m = await screenSite(uid);
    e.screen = { direct: m.direct, nPeaks: m.nPeaks ?? null, aboveHalfQ2: m.aboveHalfQ2 ?? null, q2Cfs: m.q2 ?? null };
    if (!(m.direct >= 10)) { stop('b', `fewer than 10 direct (${m.direct})`); continue; }
    if (!(m.nPeaks >= 10)) { stop('b', `fewer than 10 peaks (${m.nPeaks})`); continue; }
    if (!(m.aboveHalfQ2 >= 3)) { stop('b', `fewer than 3 at or above Q2/2 (${m.aboveHalfQ2})`); continue; }
    const scatter = await scatterOf(uid);
    e.screen.scatterM = Number.isFinite(scatter) ? +scatter.toFixed(3) : null;
    if (!(scatter <= 0.15)) { stop('b', `reference scatter ${Number.isFinite(scatter) ? scatter.toFixed(3) : '?'} m (<= 0.15)`); continue; }
    e.reached = 'b'; say(`${tag} passed (b): direct ${m.direct}, >=Q2/2 ${m.aboveHalfQ2}, peaks ${m.nPeaks}`);
    if (!(await structuresAndP1(e, r, s, m.q2, tag, stop, say, 'EXP-2026-117 (in memory)'))) continue;
  } catch (err) { stop(e.reached ? { a: 'b', b: 'c', c: 'd' }[e.reached] : 'a', 'error: ' + String(err.message ?? err).slice(0, 300)); }
}
const n = (k) => out.sites.filter(s => ['a', 'b', 'c', 'd'].indexOf(s.reached) >= ['a', 'b', 'c', 'd'].indexOf(k)).length;
out.counts = { list: LIST.length, a: n('a'), b: n('b'), c: n('c'), d: n('d'), deferred: out.sites.filter(s => s.deferred).map(s => s.id) };
save();
const f1 = (x) => (Number.isFinite(x) ? (x / 1e6).toFixed(1) + ' M' : '–');
fs.writeFileSync(path.join(here, 'screen.md'), `# EXP-2026-117 Northeast P1 screen (plan only, not scored; no model level compared with a measurement)

Made ${out.made} by \`screen.mjs\`. ${LIST.length} DEV gauges; screens applied in order: (a) RT-2 metadata, (b) screenSite + scatter, (c) structures (OSM from local Geofabrik extracts; Overpass not used), (d) RT-3 P1.
GPU estimate: RT-3 P3 wall time per 1 m cell per simulated hour, median of ${rates.length} filed RT-3 runs (range in brackets), x cells x hours.

Passing: (a) ${out.counts.a}, (b) ${out.counts.b}, (c) ${out.counts.c}, (d) ${out.counts.d}. Deferred: ${out.counts.deferred.length ? out.counts.deferred.join(', ') : 'none'}.

| id | name | region | last screen passed | reason | P1 cells | GPU estimate (h) |
|---|---|---|---|---|---|---|
${out.sites.map(s => `| ${s.id} | ${s.name} | ${s.region}${s.region === 'vd-river-ne' ? ` (${s.kmToRegion} km)` : ''} | ${s.reached ?? '–'} | ${s.stage === 'passed' ? 'passed P1' : (s.deferred ? '' : `fails (${s.stage}): `) + s.reason} | ${s.p1 ? f1(s.p1.boxCells) : '–'} | ${s.p1?.pass ? `${s.p1.gpuH.est} (${s.p1.gpuH.lo}-${s.p1.gpuH.hi})` : '–'} |`).join('\n')}
`);
say(`counts: (a) ${out.counts.a}, (b) ${out.counts.b}, (c) ${out.counts.c}, (d) ${out.counts.d}; deferred ${out.counts.deferred.join(' ') || 'none'}`);
fs.rmSync(tmp, { recursive: true, force: true });
}
export { LIST, STATE, get, all, API, CFS, FT, tmp };
