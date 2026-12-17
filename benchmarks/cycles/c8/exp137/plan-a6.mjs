// FloodSim/EXP-2026-137 A6 (CPU, no solver, no level compared): plan the Schuylkill at Philadelphia 01474500 with the structure check
// (c) waived (Fairmount Dam 127 m below the gauge is kept as lidar ground; no weir code), as EXP-119/120 planned Pennypack:
// rt3/build.mjs planSite with RT_PEAKREF = peaks-a5.json (A5's counted peaks join the direct measurements: the >= 3 check, the 3
// log-spaced steps, hTop), every other setting default; then P1's fault expression and edgeCheck unchanged. The inflow edge
// follows rule()'s join part only (a waterway joining within 1 km above: 50 m below it, never under 100 m; else 1000 m).
// Default writes only 01474500/plan-a6.json; --write also writes the project. Measured levels are never printed.
//   node benchmarks/cycles/c8/exp137/plan-a6.mjs [--write]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..', '..', '..', '..'), RATING = path.join(ROOT, 'benchmarks', 'rating');
const WRITE = process.argv.includes('--write'), id = '01474500';
const pk = JSON.parse(fs.readFileSync(path.join(here, 'peaks-a5.json'), 'utf8')).sites.find(s => s.id === id);
const a3 = JSON.parse(fs.readFileSync(path.join(here, 'screen-a3.json'), 'utf8')).sites.find(s => s.id === id);
if (!pk || pk.reached !== 'peaks' || !pk.structures?.found) { console.error(`${id}: A5 did not pass the high-flow count with a structure answer`); process.exit(3); }
// A6 note (16:20Z, after rc=3): a 'join' named Schuylkill River is the river meeting itself (OSM split channel at the Water Works), not a
// tributary; such self-joins are left out. Any other join applies as written.
const joins = pk.structures.found.filter(f => f.kind === 'joins' && f.s < 0 && f.s >= -1000 && f.name !== 'Schuylkill River').map(f => -f.s), near = joins.length ? Math.min(...joins) : null;
if (near != null && near < 150) { console.error(`${id}: a waterway joins ${near} m above the gauge`); process.exit(3); }
const up = near == null ? 1000 : Math.max(100, near - 50);
process.env.RT_PEAKREF = path.join(here, 'peaks-a5.json');
for (const k of ['RT_BACKWATER_DS', 'RT_STEP_ORDER', 'RT_RISE_FILL_MIN', 'RT_STEPS', 'RT_SIZE_LEVEL']) delete process.env[k];
// A7 option (plan only until Kyle decides): --ds <D/S lengths> sets RT_BACKWATER_DS (EXP-121's switch); a tiny value leaves the
// 2,000 m minimum below the gauge, i.e. the box ends ~1.9 km below Fairmount Dam, the pool's control. Output goes to plan-a7.json.
const DSI = process.argv.indexOf('--ds'), DS = DSI > 0 ? process.argv[DSI + 1] : null;
if (DS) process.env.RT_BACKWATER_DS = DS;
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
const memRows = [{ id: 'USGS-' + id, name: pk.name, state: 'Pennsylvania', areaMi2: a3.meta.areaMi2, q2: pk.peaks.q2Cfs, from: 'EXP-2026-137 A6 (in memory, TEST)' }];
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const { mainStem } = await import(pathToFileURL(path.join(RATING, 'rt2', 'crossings.mjs')).href);
const geo = await import(pathToFileURL(path.join(ROOT, 'src', 'geo.js')).href);
const p1src = realRead.call(fs, path.join(RATING, 'rt3', 'p1.mjs'), 'utf8');
const edgeCheck = new Function('gridFromLonLatBox', 'toUTM', 'insideRing', `${p1src.slice(p1src.indexOf('function edgeCheck'), p1src.indexOf('for (const site of SITES'))}\nreturn edgeCheck;`)(geo.gridFromLonLatBox, geo.toUTM, geo.insideRing);
const pl = await planSite({ id, region: 'Pennsylvania', up, curve: 'USA', role: 'site' });
const fault = pl.noEntry ? 'the stem does not cross the app side into the box' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'the stem crosses back over the inflow cut' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const stem = await mainStem(pl.gauge, geo.gridFromLonLatBox(...pl.box, 1).zone, Math.max(4, Math.ceil(pl.upM / 1000) + 2), 30);
const ec = edgeCheck(pl, stem);
const plan = { id, made: new Date().toISOString(), experiment: 'FloodSim/EXP-2026-137 ' + (DS ? 'A7 (RT_BACKWATER_DS=' + DS + ')' : 'A6'), bucket: 'TEST', waived: ['area 5-400 mi² (A3)', 'structures (c): Fairmount Dam 127 m below (A6)'], peaksCounted: 'regulation-only (A5)',
  q2Cfs: pk.peaks.q2Cfs, up, boxCells: Math.round(pl.boxCells), downM: Math.round(pl.downM), holdMin: pl.holdMin, totalH: +pl.totalH.toFixed(2), stepsM3s: pl.steps.map(s => s[0]), fillQ: pl.fill.q, fillH: pl.fill.hours,
  peakref: pl.peakref ? { nPeaks: pl.peakref.peaks.length, directHigh: pl.peakref.directHigh } : null, fault: fault ?? null, edge: ec, ok: !fault && ec.ok };
fs.mkdirSync(path.join(here, id), { recursive: true });
fs.writeFileSync(path.join(here, id, DS ? 'plan-a7.json' : 'plan-a6.json'), JSON.stringify(plan, null, 1));
console.log(`${id}: ${plan.ok ? 'plan ok' : 'plan invalid: ' + (fault ?? 'edge check failed')}: ${(pl.boxCells / 1e6).toFixed(2)} M cells, down ${plan.downM} m, steps ${plan.stepsM3s.map(q => q.toFixed(1)).join(', ')} m3/s x ${pl.holdMin} min, fill ${pl.fill.q} m3/s ${pl.fill.hours} h, ${plan.totalH} h simulated`);
if (!plan.ok || !WRITE) process.exit(plan.ok ? 0 : 3);
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name);
if (fs.existsSync(path.join(dir, 'project.json'))) { console.error(`"${name}" already exists: not overwritten`); process.exit(4); }
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: plan.made, config: 'A', experiment: 'FloodSim/EXP-2026-137 ' + (DS ? 'A7 (RT_BACKWATER_DS=' + DS + ')' : 'A6'), bucket: 'TEST', rtPeakref: 'c8/exp137/peaks-a5.json', ...pl, ring: undefined }, null, 1));
console.log(`PROJECT ${name}`);
