// FloodSim/EXP-2026-137 stage 1 (T1, CPU, no solver, NO model level compared with any measurement): EXP-2026-117's four
// screens (a)-(d), unchanged, on the exam's two TEST gauges (Frankford Creek PA 01467087, S Br Pennsauken Creek NJ 01467081).
// (c) and (d) are c5/screen/screen.mjs's own exported structuresAndP1 (default RT_* settings, as EXP-117). (a) and (b) are
// that file's loop lines, copied between the <AB> markers below; this script refuses to run if screen.mjs no longer contains
// them word for word (each line compared trimmed). Q2 = screenSite's (median of the annual peaks since its SINCE year).
// Writes only c8/exp137/screen.json and screen.md. Measured levels (hTop, ghRange) stay in screen.json and are never printed.
//   node benchmarks/cycles/c8/exp137/screen137.mjs [--log <live log>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..', '..', '..', '..'), RATING = path.join(ROOT, 'benchmarks', 'rating');
const SCREEN = path.join(ROOT, 'benchmarks', 'cycles', 'c5', 'screen', 'screen.mjs');
const argv = process.argv.slice(2), li = argv.indexOf('--log'), LIVE = li >= 0 ? argv[li + 1] : null;
const say = (s) => { console.log(s); if (LIVE) fs.appendFileSync(LIVE, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };
// A1 (17 Dec, Kyle card 14:43Z, after the first two failed): --a1 screens the other in-region TEST gauges into screen-a1.json
// A2 (17 Dec, Kyle card 14:47Z, after all 7 in-region failed): --a2 screens the 13 nearby TEST gauges (vd-river-ne), nearest first
// A3 (17 Dec, Kyle 15:54Z, Schuylkill blind test): --a3 screens 01474500 and 01474501 with ONLY the 5-400 mi² area limit waived
const A1 = argv.includes('--a1'), A2 = argv.includes('--a2'), A3 = argv.includes('--a3');
const A2IDS = ['01475001', '01467005', '01389765', '01387905', '01473169', '01382385', '01379773', '01379845', '01407705', '01472199', '01480015', '01408029', '01374901'];
const IDS = A3 ? ['01474500', '01474501'] : A2 ? A2IDS : A1 ? ['01410820', '01467150', '01475553', '01474500', '01474501'] : ['01467087', '01467081'];
const OUT = A3 ? 'screen-a3' : A2 ? 'screen-a2' : A1 ? 'screen-a1' : 'screen';

// the copied lines must still be screen.mjs's own
const mine = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/\r\n/g, '\n'), theirs = fs.readFileSync(SCREEN, 'utf8').replace(/\r\n/g, '\n');
const block = [...mine.matchAll(new RegExp('//<' + 'AB>\\n([\\s\\S]*?)//</' + 'AB>', 'g'))].flatMap(x => x[1].split('\n')).map(l => l.trim()).filter(Boolean);
const theirLines = new Set(theirs.split('\n').map(l => l.trim()));
const missing = block.filter(l => !theirLines.has(l));
if (!block.length || missing.length) { console.error(`screen.mjs lines changed (${missing.length} of ${block.length} not found), first: ${missing[0]}`); process.exit(2); }

// Overpass is banned on THE-COW: never asked (as EXP-117)
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => (/overpass/i.test(new URL(typeof u === 'string' ? u : u.url ?? String(u)).hostname) ? Promise.reject(new Error('Overpass blocked (EXP-2026-137)')) : realFetch(u, o));

const { STATE, get: get0, all, API, CFS, FT, tmp, structuresAndP1 } = await import(pathToFileURL(SCREEN).href);
// A3: the monitoring location reads with drainage_area capped at 400 for screen (a) only; the true area is kept in realArea and
// written back into the record (planSite fetches its own copy, so the build uses the true area)
const realArea = new Map();
const get = !A3 ? get0 : async (u) => { const loc = await get0(u); const id = /monitoring-locations\/items\/(USGS-\d+)/.exec(u)?.[1];
  if (loc?.properties && id && loc.properties.drainage_area > 400) { realArea.set(id, loc.properties.drainage_area); return { ...loc, properties: { ...loc.properties, drainage_area: 400 } }; } return loc; };
const { screenSite } = await import(pathToFileURL(path.join(RATING, 'screen.mjs')).href);
const { referenceScatter } = await import(pathToFileURL(path.join(RATING, 'score.mjs')).href);
const INV = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmarks', 'cycles', 'c5', 'inventory', 'gauges.json'), 'utf8')).gauges;
const LIST = IDS.map(id => INV.find(r => r.usgsId === id));
if (LIST.some(r => !r || r.bucket !== 'TEST' || !(A3 ? ['philadelphia-pa'] : A2 ? ['vd-river-ne'] : ['philadelphia-pa', 'camden-nj']).includes(r.region))) { console.error('exam gauges must be in-region TEST rows in c5/inventory/gauges.json (tidal ones fail screen (a))'); process.exit(2); }
const DIRECT = /mid-section|acoustic doppler|adcp|current meter|mean-section|velocity/i;
async function scatterOf(id) {      // the lines above, unchanged, in a function
  const fm = (await all(`${API}/field-measurements/items?monitoring_location_id=${id}&limit=10000&f=json`)).map(f => f.properties);
  const v = new Map();
//<AB>
  for (const p of fm) { if (+p.year < 2010) continue; const x = v.get(p.field_visit_id) ?? {}; v.set(p.field_visit_id, x);
    if (p.parameter_code === '00060' && p.reading_type === 'Discharge') Object.assign(x, { q: +p.value * CFS, how: p.observing_procedure, rated: p.measurement_rated });
    if (p.parameter_code === '00065' && p.reading_type === 'MeanGageHeight') x.gh = +p.value * FT; }
  const ms = [...v.values()].filter(x => Number.isFinite(x.q) && Number.isFinite(x.gh) && x.q > 0 && DIRECT.test(x.how ?? '') && !/poor/i.test(x.rated ?? '')).sort((a, b) => a.q - b.q);
  const scatter = referenceScatter(ms);
  return scatter;
}
//</AB>
// (a) and (b), screen.mjs's loop lines; `continue` leaves the one-pass loop (a fail)
async function one(r, e, tag, stop) {
  const id = r.usgsId, uid = 'USGS-' + id;
  for (const _ of [0]) {
//<AB>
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
    const m = await screenSite(uid);
    e.screen = { direct: m.direct, nPeaks: m.nPeaks ?? null, aboveHalfQ2: m.aboveHalfQ2 ?? null, q2Cfs: m.q2 ?? null };
    if (!(m.direct >= 10)) { stop('b', `fewer than 10 direct (${m.direct})`); continue; }
    if (!(m.nPeaks >= 10)) { stop('b', `fewer than 10 peaks (${m.nPeaks})`); continue; }
    if (!(m.aboveHalfQ2 >= 3)) { stop('b', `fewer than 3 at or above Q2/2 (${m.aboveHalfQ2})`); continue; }
    const scatter = await scatterOf(uid);
    e.screen.scatterM = Number.isFinite(scatter) ? +scatter.toFixed(3) : null;
    if (!(scatter <= 0.15)) { stop('b', `reference scatter ${Number.isFinite(scatter) ? scatter.toFixed(3) : '?'} m (<= 0.15)`); continue; }
    e.reached = 'b'; say(`${tag} passed (b): direct ${m.direct}, >=Q2/2 ${m.aboveHalfQ2}, peaks ${m.nPeaks}`);
//</AB>
    return { s, q2: m.q2 };
  }
  return null;
}

// ---------------------------------------------------------------- the two gauges
const out = { experiment: 'FloodSim/EXP-2026-137', stage: 'screen (EXP-2026-117 (a)-(d), unchanged)', bucket: 'TEST', made: new Date().toISOString(), list: IDS, sites: [] };
const save = () => fs.writeFileSync(path.join(here, OUT + '.json'), JSON.stringify(out, null, 1));
for (const [i, r] of LIST.entries()) {
  const id = r.usgsId, tag = `[${i + 1}/${LIST.length}] ${id}`;
  const e = { id, name: r.name, state: r.state, region: r.region, bucket: r.bucket, stage: null, reached: null, reason: null };
  out.sites.push(e);
  const stop = (stage, reason, deferred = false) => { e.stage = stage; e.reason = reason; e.deferred = deferred; say(`${tag} ${deferred ? 'deferred' : 'failed'} (${stage}): ${reason}`); save(); };
  try {
    const ab = await one(r, e, tag, stop);
    if (A3 && realArea.has('USGS-' + id)) { if (e.meta) e.meta.areaMi2 = realArea.get('USGS-' + id); e.waived = { areaMi2: realArea.get('USGS-' + id), rule: '5-400 mi² (Kyle 15:54Z, A3)' }; if (ab) ab.s.drainage_area = realArea.get('USGS-' + id); save(); }
    if (!ab) continue;
    await structuresAndP1(e, r, ab.s, ab.q2, tag, stop, say, 'EXP-2026-137 (in memory, TEST)');
    save();
  } catch (err) { stop(e.reached ? { a: 'b', b: 'c', c: 'd' }[e.reached] : 'a', 'error: ' + String(err.message ?? err).slice(0, 300)); }
}
save();
fs.writeFileSync(path.join(here, OUT + '.md'), `# EXP-2026-137 stage 1: EXP-2026-117's screens on ${IDS.length} TEST gauges${A3 ? ' (A3, area limit waived)' : A2 ? ' (A2)' : A1 ? ' (A1)' : ''} (plan only; no model level compared with a measurement)

Made ${out.made} by \`screen137.mjs\`. Measured levels are kept in screen.json only.

| id | name | region | last screen passed | result | P1 cells | P1 steps (m3/s) | Q2 (cfs) |
|---|---|---|---|---|---|---|---|
${out.sites.map(s => `| ${s.id} | ${s.name} | ${s.region} | ${s.reached ?? '–'} | ${s.stage === 'passed' ? 'passed P1' : `${s.deferred ? 'deferred' : 'fails'} (${s.stage}): ${s.reason}`} | ${s.p1 ? (s.p1.boxCells / 1e6).toFixed(1) + ' M' : '–'} | ${s.p1 ? s.p1.stepFlowsM3s.map(q => q.toFixed(2)).join(', ') : '–'} | ${s.screen?.q2Cfs ?? '–'} |`).join('\n')}
`);
say(`EXP-2026-137 screen: ${out.sites.map(s => `${s.id} ${s.stage === 'passed' ? 'passed P1' : 'stopped at (' + s.stage + ')'}`).join('; ')}`);
fs.rmSync(tmp, { recursive: true, force: true });
