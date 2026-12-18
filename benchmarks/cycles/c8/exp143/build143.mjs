// FloodSim/EXP-2026-143 (CPU, no solver, no model level compared with anything): Red Clay 01480015 + White Clay Creek 01479000,
// layout 4. c8/exp142/build142.mjs copied; changed: White Clay's cut distance (--up) and the box length (--ds) are arguments,
// the outlet gets its own cut (RT_OUTLET_CUT=1), and the checks are EXP-143 item 3. Flows (item 4) and outlet level as EXP-142.
// Writes the project (unless --dry), flows143-<tag>.json and build143-<tag>.json; prints no measured level.
//   node build143.mjs --up <m> --ds <3|5> [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), RATING = path.resolve(here, '..', '..', '..', 'rating'), E139 = path.resolve(here, '..', 'exp139');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; }, UP = Number(opt('up')), DS = opt('ds');
if (!(UP >= 500) || !['3', '5'].includes(DS)) { console.error('usage: node build143.mjs --up <m> --ds <3|5> [--dry]'); process.exit(2); }
const TAG = `up${UP}-ds${DS}`;
const DRY = process.argv.includes('--dry'), ID = '01480015', WC = '01479000', OUTLET_LEVEL = 0.97;   // rule item 4: NOAA 8540433 MHHW, m NAVD88
for (const k of ['RT_STEP_ORDER', 'RT_RISE_FILL_MIN', 'RT_STEPS', 'RT_SIZE_LEVEL', 'RT_JOIN_SCALE', 'RT_OUTLET_LEVEL']) delete process.env[k];
Object.assign(process.env, { RT_PEAKREF: path.join(E139, 'peaks-139.json'), RT_BACKWATER_DS: DS, RT_CORRIDOR_CAP: '1500', RT_JOIN: `${WC}:${UP}`, RT_JOIN_SNAP: '1', RT_OUTLET_CUT: '1' });
const scr = JSON.parse(fs.readFileSync(path.join(here, '..', 'exp137', 'screen-a2.json'), 'utf8')).sites.find(x => x.id === ID);
const filed = JSON.parse(fs.readFileSync(path.join(here, '..', 'exp141', 'plan141-cap1500-ds3.json'), 'utf8')).sites[0];
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
const memRows = [{ id: 'USGS-' + ID, name: 'Red Clay Creek at Stanton', state: 'Delaware', areaMi2: scr.meta.areaMi2, q2: scr.screen.q2Cfs, from: 'EXP-2026-143 (in memory, TEST)' }];
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const { basinAreaKm2, areaRatioScale } = await import(pathToFileURL(path.resolve(here, '..', '..', '..', '..', 'src', 'inflow.js')).href);
const fails = [], note = (ok, what) => { if (!ok) fails.push(what); console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); return ok; };

// ---- item 3: the plan (cap 1500, this ds and up, snapped joining cut, outlet cut)
const pl = await planSite({ id: ID, region: 'Delaware', up: filed.structures.up, curve: 'USA', role: 'site' });
const fault = pl.noEntry ? 'stem does not cross the app side' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'crosses back' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const J = pl.join;
note(!fault, `P1 faults clear${fault ? ' (' + fault + ')' : ''}`);
note(pl.steps.length === filed.p1.stepFlowsM3s.length && pl.steps.every((q, i) => Math.abs(q[0] - filed.p1.stepFlowsM3s[i]) < 1e-3), 'step flows equal the filed EXP-141 plan');
note(pl.boxCells <= 20e6, `cells ${(pl.boxCells / 1e6).toFixed(2)} M (<= 20 M)`);
note(J.cutByDirection === true && J.cutDot >= 0.7, `White Clay's cut on the side it runs from (${J.entrySide}; by direction ${J.cutByDirection}), square to it: ${J.cutDot} (>= 0.7)`);
note(J.outletCut === true && J.outletDot >= 0.7 && J.outletCrossBack === 0, `outlet cut on the ${J.outletSide} side, square to the river ${J.outletDot} (>= 0.7), nothing beyond it ${J.outletCrossBack}`);
note(J.edgeLowRing <= 1000, `edgeLow on the ring boundary inside the box ${J.edgeLowRing} (<= 1000; all section sides ${pl.edgeLow.length})`);
note(J.snapped === true && J.crossFromCutM <= 50, `joining cut on the app grid: White Clay crosses its ${J.entrySide} side ${J.crossFromCutM} m from the planned cut (<= 50 m), ${J.sideCrossings} crossing(s)`);
note(J.crossBack === 0 && J.cutByMain === 0, `nothing crosses back over either cut (crossBack ${J.crossBack}, cut by main ${J.cutByMain})`);
note(J.outletSide !== pl.entrySide && J.outletSide !== J.entrySide && pl.entrySide !== J.entrySide, `three sides of their own: Red Clay ${pl.entrySide}, White Clay ${J.entrySide}, outlet ${J.outletSide}`);

if (fails.length) { fs.writeFileSync(path.join(here, `build143-${TAG}.json`), JSON.stringify({ made: new Date().toISOString(), experiment: 'FloodSim/EXP-2026-143', up: UP, ds: +DS, boxCells: Math.round(pl.boxCells),
  join: { entrySide: J.entrySide, cutDot: J.cutDot, cutByDirection: J.cutByDirection, edgeLowRing: J.edgeLowRing, outletSide: J.outletSide, outletDot: J.outletDot, outletCrossBack: J.outletCrossBack, crossFromCutM: J.crossFromCutM }, entrySide: pl.entrySide, fails }, null, 1));
  console.log(`NOT QUALIFIED (${TAG}): ${fails.length} plan check(s) failed`); process.exit(3); }
// ---- item 4: White Clay's share (as EXP-142 item 3), k = median over the counted Red Clay peak dates of the daily-mean ratio, x the area transfer
const API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections', hdr = process.env.USGS_API_KEY ? { headers: { 'X-Api-Key': process.env.USGS_API_KEY } } : {};
const dv = async (id, d) => { for (let i = 0; i < 5; i++) { const r = await fetch(`${API}/daily/items?monitoring_location_id=USGS-${id}&parameter_code=00060&statistic_id=00003&time=${d}/${d}&f=json`, hdr);
  if (r.ok) { const v = (await r.json()).features?.map(f => +f.properties.value).filter(Number.isFinite); return v?.length ? v[0] : null; } await new Promise(res => setTimeout(res, 3000 * (i + 1))); } throw new Error(`daily values ${id} ${d}`); };
const peaks = JSON.parse(fs.readFileSync(process.env.RT_PEAKREF, 'utf8')).sites.find(x => x.id === ID).peaks.rows
  .filter(p => p.qual_00060 == null && p.qual_00065 == null && p.q_cfs > 0 && p.gh_m != null && p.q_over_q2 >= 0.5 && p.q_over_q2 <= 2);
const pairs = [];
for (const p of peaks) { const d = p.time.slice(0, 10), a = await dv(WC, d), b = await dv(ID, d); pairs.push({ date: d, wcCfs: a, rcCfs: b, ratio: a > 0 && b > 0 ? a / b : null }); }
const rs = pairs.map(q => q.ratio).filter(Number.isFinite).sort((x, y) => x - y), med = rs.length ? (rs.length % 2 ? rs[rs.length >> 1] : (rs[rs.length / 2 - 1] + rs[rs.length / 2]) / 2) : NaN;
note(rs.length >= 15, `${rs.length} of ${peaks.length} peak dates have daily means at both gauges (>= 15)`);
const loc = await (await fetch(`${API}/monitoring-locations/items/USGS-${WC}?f=json`, hdr)).json(), aGauge = loc.properties.drainage_area * 2.58999;
const aCut = (await basinAreaKm2(J.inflowAt[0], J.inflowAt[1], (u) => fetch(u))).areaKm2, tr = areaRatioScale(aCut, aGauge, 0.8);
note(tr.ok, `area transfer: ${aCut.toFixed(1)} km² at the joining cut / ${aGauge.toFixed(1)} km² at ${WC} = ${tr.ratio.toFixed(3)} (0.5-1.5), k_area ${tr.k.toFixed(3)}`);
const scale = +(med * tr.k).toFixed(4);
console.log(`White Clay share: median daily ratio ${med.toFixed(3)} (range ${rs[0]?.toFixed(3)}-${rs.at(-1)?.toFixed(3)}) x ${tr.k.toFixed(3)} = ${scale}; steps ${pl.steps.map(q => (q[0] * scale).toFixed(1)).join('/')} m3/s, fill ${(pl.fill.q * scale).toFixed(1)} m3/s`);
fs.writeFileSync(path.join(here, `flows143-${TAG}.json`), JSON.stringify({ made: new Date().toISOString(), rule: 'EXP-2026-143 item 4 (EXP-142 item 3)', joining: WC, name: loc.properties.monitoring_location_name, pairs, medianRatio: med, areaCutKm2: aCut, areaGaugeKm2: aGauge, areaTransfer: tr, scale, steps: pl.steps.map(q => +(q[0] * scale).toFixed(3)) }, null, 1));

// ---- the project (only if every check above passed)
const summary = { made: new Date().toISOString(), experiment: 'FloodSim/EXP-2026-143', up: UP, ds: +DS, boxCells: Math.round(pl.boxCells), totalH: pl.totalH, holdMin: pl.holdMin, steps: pl.steps.map(q => q[0]), entrySide: pl.entrySide,
  join: { id: J.id, name: J.name, entrySide: J.entrySide, inflowAt: J.inflowAt, crossFromCutM: J.crossFromCutM, edgeLowRing: J.edgeLowRing, edgeLowAll: pl.edgeLow.length, outletSide: J.outletSide, outletLidar: J.outletLidar, cutDot: J.cutDot, outletDot: J.outletDot }, scale, outletLevel: OUTLET_LEVEL, fails };
fs.writeFileSync(path.join(here, `build143-${TAG}.json`), JSON.stringify(summary, null, 1));
if (fails.length) { console.log(`NOT BUILT: ${fails.length} check(s) failed`); process.exit(3); }
if (DRY) { console.log('dry run: checks pass, no project written'); process.exit(0); }
Object.assign(process.env, { RT_JOIN_SCALE: String(scale), RT_OUTLET_LEVEL: String(OUTLET_LEVEL) });
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name);
const st = JSON.parse(project.inputs.steadyTest);
note(st.inflow2?.scale === scale && project.inputs.outStage === String(OUTLET_LEVEL) && project.inputs.outSide === J.outletSide, 'project carries inflow2 and the fixed outlet level');
if (fails.length) process.exit(3);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config: 'A', experiment: 'FloodSim/EXP-2026-143', ...pl, ring: undefined, join: { ...J, ringXY: undefined, stemXY: undefined, stem2XY: undefined } }, null, 1));
console.log(`wrote "${name}" (${(pl.boxCells / 1e6).toFixed(2)} M cells, ${pl.totalH.toFixed(1)} h, White Clay x ${scale}, outlet ${J.outletSide} held at ${OUTLET_LEVEL} m)`);
console.log(`PROJECT ${name}`);
