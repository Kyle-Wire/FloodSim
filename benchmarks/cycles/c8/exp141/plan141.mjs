// FloodSim/EXP-2026-141 stage 1 (T1, CPU, plan only, no solver, no model level compared with anything): Red Clay 01480015's
// peak-stepped plan as in EXP-2026-140 (its plan runner, copied; site, options and output names) with the new opt-in RT_JOIN
// (rt3/build.mjs): White Clay Creek joins below the gauge, a two-inflow box. P1 as EXP-117, then the EXP-141 checks (item 3).
//   node benchmarks/cycles/c8/exp141/plan141.mjs --join <USGS id>:<up m> --cap <m> [--ds <D/S>] [--log <live log>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), SCR = path.resolve(here, '..', '..', 'c5', 'screen'), E139 = path.resolve(here, '..', 'exp139');
process.env.RT_PEAKREF = path.join(E139, 'peaks-139.json');
const JI = process.argv.indexOf('--join'), JOINARG = JI > 0 ? process.argv[JI + 1] : null;
if (!JOINARG) throw new Error('--join <USGS id>:<up m> is required (EXP-2026-141)');
process.env.RT_JOIN = JOINARG;
const CI = process.argv.indexOf('--cap'), CAPM = CI > 0 ? process.argv[CI + 1] : null;
if (CAPM) process.env.RT_CORRIDOR_CAP = CAPM; else delete process.env.RT_CORRIDOR_CAP;
// A2 (Kyle card 20:51Z "Also shrink Manasquan's box"): --ds <D/S lengths> sets RT_BACKWATER_DS (EXP-121's switch) before
// rt3/build.mjs is imported; outputs go to plan141-cap<c>-ds<d>.json/md.
const DSI = process.argv.indexOf('--ds'), DS = DSI > 0 ? process.argv[DSI + 1] : null;
if (DS) process.env.RT_BACKWATER_DS = DS; else delete process.env.RT_BACKWATER_DS;
const SUF = (CAPM ? '-cap' + CAPM : '-cap1500') + (DS ? '-ds' + DS : '-ds5');   // read by rt3/build.mjs when it is imported (below, through screen.mjs)
const { STATE, get, API, tmp, structuresAndP1 } = await import(pathToFileURL(path.join(SCR, 'screen.mjs')).href);
const { planSite } = await import(pathToFileURL(path.resolve(here, '..', '..', '..', 'rating', 'rt3', 'build.mjs')).href);   // the same module screen.mjs runs
// screen.mjs's LIST holds the DEV gauges only: the TEST gauges come from the full inventory, as peaks139.mjs reads them.
const LIST = JSON.parse(fs.readFileSync(path.resolve(SCR, '..', 'inventory', 'gauges.json'), 'utf8')).gauges;
STATE.DE ??= 'Delaware';   // screen.mjs's state table lacks Delaware (tool gap): Red Clay's extract is delaware-latest.osm.pbf
const argv = process.argv.slice(2), li = argv.indexOf('--log'), LIVE = li >= 0 ? argv[li + 1] : null;
const say = (s) => { console.log(s); if (LIVE) fs.appendFileSync(LIVE, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };
const IDS = ['01480015'], ref = JSON.parse(fs.readFileSync(process.env.RT_PEAKREF, 'utf8')).sites;
const out = { experiment: 'FloodSim/EXP-2026-141 stage 1 (EXP-2026-119 route, RT_JOIN ' + JOINARG + ')', made: new Date().toISOString(), rtPeakref: 'benchmarks/cycles/c8/exp139/peaks-139.json', corridorCap: CAPM ? +CAPM : 1500, backwaterDs: DS ? +DS : 5, note: ref[0].note.split(';')[0], sites: [] };
const save = () => fs.writeFileSync(path.join(here, 'plan141' + SUF + '.json'), JSON.stringify(out, null, 1));
say(`EXP-2026-141 (join ${JOINARG}, cap ${CAPM ?? 1500} m, ds ${DS ?? 5}): ${IDS.join(' ')} with RT_PEAKREF`);
for (const [i, id] of IDS.entries()) {
  const tag = `[${i + 1}/${IDS.length}] ${id}`, r = LIST.find(x => x.usgsId === id), p = ref.find(x => x.id === id);
  const e = { id, name: r.name, region: r.region, stage: null, reached: 'peaks', reason: null };
  out.sites.push(e);
  const stop = (stage, reason, deferred = false) => { e.stage = stage; e.reason = reason; e.deferred = deferred; say(`${tag} ${deferred ? 'deferred' : 'failed'} (${stage}): ${reason}`); save(); };
  try {
    const loc = await get(`${API}/monitoring-locations/items/USGS-${id}?f=json`);
    const s = { ...loc.properties, lon: loc.geometry?.coordinates?.[0], lat: loc.geometry?.coordinates?.[1] };
    say(`${tag} peaks counted ${p.peaks.inBand}, direct at or above Q2/2 ${p.directAtOrAboveHalfQ2}`);
    await structuresAndP1(e, r, s, p.peaks.q2Cfs, tag, stop, say, 'EXP-2026-141 (in memory, TEST)');
    // the joined plan once more (all inputs cached) for its join block and the picture; hTop and levels are kept out of the file
    if (e.structures?.ok) {
      const pl = await planSite({ id, region: STATE[r.state] ?? r.state, up: e.structures.up, curve: 'USA', role: 'site' });
      const { ringXY, boxXY, stemXY, stem2XY, ...jn } = pl.join;
      e.join = jn; e.joinCells = Math.round(pl.boxCells);
      e.edgeLowSides = pl.edgeLow.reduce((a, q) => { const k = (q.stem === 2 ? 'joining ' : 'main ') + q.side; a[k] = (a[k] ?? 0) + 1; return a; }, {});
      // EXP-141 item 3: P1 pass, edgeLow <= 1000 (both reaches), the joining inflow on a box side of its own, nothing crossing back
      e.exp141 = { p1: !!e.p1?.pass, edgeLowOk: pl.edgeLow.length <= 1000, side2: jn.entrySide, side2Ok: !!jn.entrySide && jn.crossBack === 0 && jn.cutByMain === 0 };
      e.exp141.pass = e.exp141.p1 && e.exp141.edgeLowOk && e.exp141.side2Ok;
      fs.writeFileSync(path.join(here, 'plan141' + SUF + '-geo.json'), JSON.stringify({ zone: pl.zone, note: 'UTM metres; geometry only, no levels', ring: ringXY.map(q => q.map(Math.round)), box: boxXY, stem: stemXY, stem2: stem2XY, edgeLow: pl.edgeLow.map(q => [q.x, q.y, q.stem === 2 ? 2 : 1]), gauge: pl.gaugeXY, junctionS: jn.junctionS }));
      say(`${tag} EXP-141 checks: P1 ${e.exp141.p1 ? 'pass' : 'fail'}, edgeLow ${pl.edgeLow.length} (${JSON.stringify(e.edgeLowSides)}), joining side ${jn.entrySide} (crossBack ${jn.crossBack}, cut by main ${jn.cutByMain}), junction ${jn.junctionS} m below the gauge, outlet lidar ${jn.outletLidar?.toFixed?.(2)} m -> ${e.exp141.pass ? 'QUALIFIES' : 'does not qualify'}`);
    }
  } catch (err) { stop(e.reached === 'c' ? 'd' : 'c', 'error: ' + String(err.message ?? err).slice(0, 300)); }
  save();
}
save();
const f = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '–');
fs.writeFileSync(path.join(here, 'plan141' + SUF + '.md'), `# EXP-2026-141 Red Clay + joining river plan (RT_JOIN ${JOINARG}), corridor cap ${CAPM ?? 1500} m, ds ${DS ?? 5} (TEST) (plan only, not scored; no model level compared with anything)

Made ${out.made} by \`plan141.mjs\` with RT_PEAKREF=peaks-139.json (rt3/build.mjs opt-in, as EXP-2026-119), RT_JOIN=${JOINARG}${DS ? `, RT_BACKWATER_DS=${DS}` : ''}.
EXP-141 checks: ${out.sites.map(x => x.exp141 ? `${x.exp141.pass ? 'QUALIFIES' : 'does not qualify'}; joining river ${x.join.name} (${x.join.id}), junction ${x.join.junctionS} m below the gauge, its side ${x.join.entrySide} (crossBack ${x.join.crossBack}, cut by main ${x.join.cutByMain}), edgeLow by side ${JSON.stringify(x.edgeLowSides)}, joining half-width max ${x.join.maxHalfWidthM} m, outlet lidar ${x.join.outletLidar?.toFixed?.(2)} m NAVD88` : 'not reached').join('; ')}.
High-flow set = direct measurements at or above Q2/2 + EXP-139 stage 1's counted peaks (no qualifier, 0.5-2 x Q2); the scatter rule is not applied to peaks.

| id | name | P1 | reason | cells | max half-width (m) | edgeLow | widened | corridor (km²) | steps (m³/s) | simulated (h) | GPU estimate (h) |
|---|---|---|---|---|---|---|---|---|---|---|---|
${out.sites.map(s => `| ${s.id} | ${s.name} | ${s.p1 ? (s.p1.pass ? 'pass' : 'fail') : '–'} | ${s.stage === 'passed' ? '' : `(${s.stage}) ${s.reason}`} | ${s.p1 ? f(s.p1.boxCells / 1e6) + ' M' : '–'} | ${s.p1 ? f(s.p1.maxHalfWidthM, 0) : '–'} | ${s.p1?.edgeLow ?? '–'} | ${s.p1?.widened ?? '–'} | ${s.p1 ? f(s.p1.corridorM2 / 1e6, 2) : '–'} | ${s.p1 ? s.p1.stepFlowsM3s.map(q => f(q, 1)).join(', ') : '–'} | ${s.p1 ? f(s.p1.totalH) : '–'} | ${s.p1 ? `${s.p1.gpuH.est} (${s.p1.gpuH.lo}-${s.p1.gpuH.hi})` : '–'} |`).join('\n')}
`);
for (const s0 of out.sites) say(s0.p1 ? `${s0.id}: P1 ${s0.p1.pass ? 'pass' : 'FAIL ' + s0.p1.why}; ${f(s0.p1.boxCells / 1e6)} M cells; widest half ${f(s0.p1.maxHalfWidthM, 0)} m; edgeLow ${s0.p1.edgeLow}; widened ${s0.p1.widened}; steps ${s0.p1.stepFlowsM3s.map(q => f(q, 1)).join('/')} m3/s; ${f(s0.p1.totalH)} h; est ${s0.p1.gpuH.est} GPU h` : `${s0.id}: no plan (${s0.reason})`);
fs.rmSync(tmp, { recursive: true, force: true });
