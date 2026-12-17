// FloodSim/EXP-2026-139 A1 (T1, CPU, plan only, no solver, no model level compared with anything): EXP-2026-119's peak-stepped
// plan (c5/screen/peakplan.mjs, copied; only the gauges, the peak file and the output names changed) for the stage 1 gauges that
// reached (d) or were deferred at (c): Manasquan 01408029 and Red Clay 01480015, planned with RT_PEAKREF = c8/exp139/peaks-139.json,
// then the structure check and the P1 checks exactly as EXP-117 (screen.mjs structuresAndP1). TEST: stages kept only in the json.
//   node benchmarks/cycles/c8/exp139/peakplan139.mjs [--log <live log>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), SCR = path.resolve(here, '..', '..', 'c5', 'screen');
process.env.RT_PEAKREF = path.join(here, 'peaks-139.json');
// A2 (Kyle card 20:51Z "Also shrink Manasquan's box"): --ds <D/S lengths> sets RT_BACKWATER_DS (EXP-121's switch) before
// rt3/build.mjs is imported, for Manasquan only; outputs go to peakplan-139-ds<value>.json/md. Unset = A1 exactly.
const DSI = process.argv.indexOf('--ds'), DS = DSI > 0 ? process.argv[DSI + 1] : null;
if (DS) process.env.RT_BACKWATER_DS = DS; else delete process.env.RT_BACKWATER_DS;
const SUF = DS ? '-ds' + DS : '';   // read by rt3/build.mjs when it is imported (below, through screen.mjs)
const { STATE, get, API, tmp, structuresAndP1 } = await import(pathToFileURL(path.join(SCR, 'screen.mjs')).href);
// screen.mjs's LIST holds the DEV gauges only: the TEST gauges come from the full inventory, as peaks139.mjs reads them.
const LIST = JSON.parse(fs.readFileSync(path.resolve(SCR, '..', 'inventory', 'gauges.json'), 'utf8')).gauges;
STATE.DE ??= 'Delaware';   // screen.mjs's state table lacks Delaware (tool gap): Red Clay's extract is delaware-latest.osm.pbf
const argv = process.argv.slice(2), li = argv.indexOf('--log'), LIVE = li >= 0 ? argv[li + 1] : null;
const say = (s) => { console.log(s); if (LIVE) fs.appendFileSync(LIVE, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };
const IDS = DS ? ['01408029'] : ['01408029', '01480015'], ref = JSON.parse(fs.readFileSync(process.env.RT_PEAKREF, 'utf8')).sites;
const out = { experiment: 'FloodSim/EXP-2026-139 A1 (EXP-2026-119 route)', made: new Date().toISOString(), rtPeakref: 'benchmarks/cycles/c8/exp139/peaks-139.json', note: ref[0].note.split(';')[0], sites: [] };
const save = () => fs.writeFileSync(path.join(here, 'peakplan-139' + SUF + '.json'), JSON.stringify(out, null, 1));
say(`EXP-2026-139 A1: ${IDS.join(' ')} with RT_PEAKREF`);
for (const [i, id] of IDS.entries()) {
  const tag = `[${i + 1}/${IDS.length}] ${id}`, r = LIST.find(x => x.usgsId === id), p = ref.find(x => x.id === id);
  const e = { id, name: r.name, region: r.region, stage: null, reached: 'peaks', reason: null };
  out.sites.push(e);
  const stop = (stage, reason, deferred = false) => { e.stage = stage; e.reason = reason; e.deferred = deferred; say(`${tag} ${deferred ? 'deferred' : 'failed'} (${stage}): ${reason}`); save(); };
  try {
    const loc = await get(`${API}/monitoring-locations/items/USGS-${id}?f=json`);
    const s = { ...loc.properties, lon: loc.geometry?.coordinates?.[0], lat: loc.geometry?.coordinates?.[1] };
    say(`${tag} peaks counted ${p.peaks.inBand}, direct at or above Q2/2 ${p.directAtOrAboveHalfQ2}`);
    await structuresAndP1(e, r, s, p.peaks.q2Cfs, tag, stop, say, 'EXP-2026-139 A1 (in memory, TEST)');
  } catch (err) { stop(e.reached === 'c' ? 'd' : 'c', 'error: ' + String(err.message ?? err).slice(0, 300)); }
  save();
}
save();
const f = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '–');
fs.writeFileSync(path.join(here, 'peakplan-139' + SUF + '.md'), `# EXP-2026-139 A1 peak-stepped plans (TEST) (plan only, not scored; no model level compared with anything)

Made ${out.made} by \`peakplan139.mjs\` with RT_PEAKREF=peaks-139.json (rt3/build.mjs opt-in, as EXP-2026-119)${DS ? `, RT_BACKWATER_DS=${DS} (A2)` : ''}.
High-flow set = direct measurements at or above Q2/2 + EXP-139 stage 1's counted peaks (no qualifier, 0.5-2 x Q2); the scatter rule is not applied to peaks.

| id | name | P1 | reason | cells | max half-width (m) | edgeLow | widened | corridor (km²) | steps (m³/s) | simulated (h) | GPU estimate (h) |
|---|---|---|---|---|---|---|---|---|---|---|---|
${out.sites.map(s => `| ${s.id} | ${s.name} | ${s.p1 ? (s.p1.pass ? 'pass' : 'fail') : '–'} | ${s.stage === 'passed' ? '' : `(${s.stage}) ${s.reason}`} | ${s.p1 ? f(s.p1.boxCells / 1e6) + ' M' : '–'} | ${s.p1 ? f(s.p1.maxHalfWidthM, 0) : '–'} | ${s.p1?.edgeLow ?? '–'} | ${s.p1?.widened ?? '–'} | ${s.p1 ? f(s.p1.corridorM2 / 1e6, 2) : '–'} | ${s.p1 ? s.p1.stepFlowsM3s.map(q => f(q, 1)).join(', ') : '–'} | ${s.p1 ? f(s.p1.totalH) : '–'} | ${s.p1 ? `${s.p1.gpuH.est} (${s.p1.gpuH.lo}-${s.p1.gpuH.hi})` : '–'} |`).join('\n')}
`);
for (const s0 of out.sites) say(s0.p1 ? `${s0.id}: P1 ${s0.p1.pass ? 'pass' : 'FAIL ' + s0.p1.why}; ${f(s0.p1.boxCells / 1e6)} M cells; widest half ${f(s0.p1.maxHalfWidthM, 0)} m; edgeLow ${s0.p1.edgeLow}; widened ${s0.p1.widened}; steps ${s0.p1.stepFlowsM3s.map(q => f(q, 1)).join('/')} m3/s; ${f(s0.p1.totalH)} h; est ${s0.p1.gpuH.est} GPU h` : `${s0.id}: no plan (${s0.reason})`);
fs.rmSync(tmp, { recursive: true, force: true });
