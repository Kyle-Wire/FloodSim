// FloodSim/EXP-2026-137 stage 2 (CPU, no solver, no level compared): write the exam project for one TEST gauge with the
// method frozen from EXP-2026-122/136 (Sicklerville): RT-3 configuration A (rt3/build.mjs planSite + projectFor, unchanged),
// RT_BACKWATER_DS=3, RT_STEP_ORDER=rising, RT_RISE_FILL_MIN=600, 2 steps = the lowest and highest direct measurement at or above
// Q2/2 (as EXP-121/122). Q2, the inflow distance and the drainage area come from this folder's screen.json (stage 1), supplied
// in memory to planSite's read of rt3/candidates.json; no registered file is written. The new plan must pass P1's fault
// expression and edgeCheck again (as EXP-121 did for its shorter box). Measured levels are never printed.
//   node benchmarks/cycles/c8/exp137/build137.mjs --site 01467087|01467081 [--plan-only]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..', '..', '..', '..'), RATING = path.join(ROOT, 'benchmarks', 'rating');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; }, planOnly = argv.includes('--plan-only');
const id = opt('site');
const FILES = ['screen.json', 'screen-a1.json', 'screen-a2.json', 'screen-a3.json'].map(f => path.join(here, f)).filter(f => fs.existsSync(f));   // A1 adds screen-a1.json
const scr = FILES.flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).sites).find(s => s.id === id);
if (!id || !scr) { console.error('usage: node build137.mjs --site <a screened EXP-137 gauge id> [--plan-only]'); process.exit(2); }
if (!scr || scr.stage !== 'passed' || !scr.p1?.pass) { console.error(`${id}: did not pass the stage 1 screen (${scr?.stage ?? 'not screened'}: ${scr?.reason ?? ''}): no clean test exists at this gauge`); process.exit(3); }
process.env.RT_BACKWATER_DS = '3'; process.env.RT_STEP_ORDER = 'rising'; process.env.RT_RISE_FILL_MIN = '600'; delete process.env.RT_PEAKREF; delete process.env.RT_STEPS;
const STATE = { NJ: 'New Jersey', PA: 'Pennsylvania', NY: 'New York', DE: 'Delaware' }, CFS = 0.028316846592;
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
const memRows = [{ id: 'USGS-' + id, name: scr.name, state: STATE[scr.state], areaMi2: scr.meta.areaMi2, q2: scr.screen.q2Cfs, from: 'EXP-2026-137 stage 1 (in memory, TEST)' }];
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor, withSteps } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const { mainStem } = await import(pathToFileURL(path.join(RATING, 'rt2', 'crossings.mjs')).href);
const geo = await import(pathToFileURL(path.join(ROOT, 'src', 'geo.js')).href);
const p1src = realRead.call(fs, path.join(RATING, 'rt3', 'p1.mjs'), 'utf8');
const edgeCheck = new Function('gridFromLonLatBox', 'toUTM', 'insideRing', `${p1src.slice(p1src.indexOf('function edgeCheck'), p1src.indexOf('for (const site of SITES'))}\nreturn edgeCheck;`)(geo.gridFromLonLatBox, geo.toUTM, geo.insideRing);
const site = { id, region: STATE[scr.state], up: scr.structures.up, curve: 'USA', role: 'site' };
const base = await planSite(site);
const qHigh = base.measurements.map(m => m.q).filter(q => q >= scr.screen.q2Cfs * CFS / 2);
if (qHigh.length < 3) { console.error(`${id}: ${qHigh.length} direct measurements at or above Q2/2 (3 needed)`); process.exit(3); }
const STEPS = [Math.max(...qHigh), Math.min(...qHigh)].map(q => +q.toFixed(3));   // highest first, as EXP-121/122
const pl = withSteps(base, STEPS);
const fault = pl.noEntry ? 'the stem does not cross the app side into the box' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'the stem crosses back over the inflow cut' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const stem = await mainStem(pl.gauge, geo.gridFromLonLatBox(...pl.box, 1).zone, Math.max(4, Math.ceil(pl.upM / 1000) + 2), 30);
const ec = edgeCheck(pl, stem);
const plan = { id, made: new Date().toISOString(), experiment: 'FloodSim/EXP-2026-137', bucket: 'TEST', q2Cfs: scr.screen.q2Cfs, up: site.up, nHighFlowDirect: qHigh.length, stepsM3s: STEPS,
  boxCells: Math.round(pl.boxCells), holdMin: pl.holdMin, fillQ: pl.fill.q, fillH: pl.fill.hours, totalH: +pl.totalH.toFixed(2), stepOrder: pl.stepOrder, steps: pl.steps, fault: fault ?? null, edge: ec, ok: !fault && ec.ok };
fs.mkdirSync(path.join(here, id), { recursive: true });
fs.writeFileSync(path.join(here, id, 'plan.json'), JSON.stringify(plan, null, 1));
if (!plan.ok) { console.error(`${id}: plan invalid: ${fault ?? 'edge check failed'}: no clean test exists at this gauge`); process.exit(3); }
console.log(`${id}: plan ok: ${(pl.boxCells / 1e6).toFixed(2)} M cells, steps ${pl.steps.map(q => q[0].toFixed(2) + ' m3/s x ' + q[1] + ' min').join(' then ')}, fill ${pl.fill.q} m3/s ${pl.fill.hours} h, ${pl.totalH.toFixed(1)} h simulated`);
if (planOnly) process.exit(0);
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name);
if (fs.existsSync(path.join(dir, 'project.json'))) { console.error(`"${name}" already exists: not overwritten`); process.exit(4); }
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: plan.made, config: 'A', experiment: 'FloodSim/EXP-2026-137', bucket: 'TEST', rtBackwaterDs: 3, rtStepOrder: 'rising', rtRiseFillMin: 600, ...pl, ring: undefined }, null, 1));
console.log(`PROJECT ${name}`);
