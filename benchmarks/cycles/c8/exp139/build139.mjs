// FloodSim/EXP-2026-139 stage 2 (CPU, no solver, no level compared): write the RT-3 configuration A project for one EXP-139 site,
// from its filed peak-stepped plan (c5/exp120/build.mjs, the Pennypack build, copied; only the sites, the plan files and the
// experiment name changed). Red Clay 01480015: RT_PEAKREF=peaks-139.json, default box (peakplan-139.json, A1). Manasquan 01408029:
// the same with RT_BACKWATER_DS=3 (peakplan-139-ds3.json, A2). The new plan must equal the filed P1 plan (cells, hours, step flows).
// Q2 and the drainage area come from EXP-137 A2's screen, supplied in memory to planSite's read of rt3/candidates.json.
// Measured levels are never printed.
//   node build139.mjs --site 01480015|01408029 [--dx 2]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), RATING = path.resolve(here, '..', '..', '..', 'rating');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const id = opt('site'), dx = opt('dx') ?? '2';
const SITES = {
  '01480015': { name: 'Red Clay Creek at Stanton', state: 'Delaware', ds: null, filed: 'peakplan-139.json' },
  '01408029': { name: 'Manasquan River at Allenwood', state: 'New Jersey', ds: '3', filed: 'peakplan-139-ds3.json' },
};
const S = SITES[id]; if (!S || dx !== '2') { console.error('usage: node build139.mjs --site 01480015|01408029 [--dx 2]'); process.exit(2); }
for (const k of ['RT_BACKWATER_DS', 'RT_STEP_ORDER', 'RT_RISE_FILL_MIN', 'RT_STEPS', 'RT_SIZE_LEVEL']) delete process.env[k];
process.env.RT_PEAKREF = path.join(here, 'peaks-139.json'); if (S.ds) process.env.RT_BACKWATER_DS = S.ds;
const filed = JSON.parse(fs.readFileSync(path.join(here, S.filed), 'utf8')).sites.find(x => x.id === id);
if (!filed?.p1?.pass) { console.error(`${id}: filed plan not found or not a P1 pass`); process.exit(2); }
const scr = JSON.parse(fs.readFileSync(path.join(here, '..', 'exp137', 'screen-a2.json'), 'utf8')).sites.find(x => x.id === id);
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
const memRows = [{ id: 'USGS-' + id, name: S.name, state: S.state, areaMi2: scr.meta.areaMi2, q2: scr.screen.q2Cfs, from: 'EXP-2026-139 (in memory, TEST)' }];
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const pl = await planSite({ id, region: S.state, up: filed.structures.up, curve: 'USA', role: 'site' });
const fault = pl.noEntry ? 'stem does not cross the app side' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'crosses back' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const same = Math.round(pl.boxCells) === filed.p1.boxCells && Math.abs(pl.totalH - filed.p1.totalH) < 0.01 && pl.steps.length === filed.p1.stepFlowsM3s.length
  && pl.steps.every((q, i) => Math.abs(q[0] - filed.p1.stepFlowsM3s[i]) < 1e-3);
if (fault || !same) { console.error(`${id}: plan ${fault ? 'invalid: ' + fault : 'differs from the filed P1 plan'} (box ${Math.round(pl.boxCells)} vs ${filed.p1.boxCells}, ${pl.totalH} h vs ${filed.p1.totalH})`); process.exit(3); }
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config: 'A', experiment: 'FloodSim/EXP-2026-139', ...pl, ring: undefined }, null, 1));
console.log(`${id}: wrote "${name}" (dxSel ${dx}; plan = filed P1 plan: ${(pl.boxCells / 1e6).toFixed(2)} M cells, steps ${pl.steps.map(q => q[0].toFixed(1)).join('/')} m3/s, hold ${pl.holdMin} min, ${pl.totalH.toFixed(1)} h, RT_PEAKREF${S.ds ? ', RT_BACKWATER_DS=' + S.ds : ''})`);
console.log(`PROJECT ${name}`);
