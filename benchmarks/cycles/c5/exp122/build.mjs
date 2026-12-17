// FloodSim/EXP-2026-122: exp121/build.mjs with one more opt-in, RT_STEP_ORDER=rising (rt3/build.mjs withSteps): EXP-121's box exactly
// (RT_BACKWATER_DS=3, checked against exp121/p1.json), the same 2 flows run lowest first: fill 2 holds at 3.5 m3/s, hold 300 min;
// then 14.6 m3/s held 600 + 300 min (RT_RISE_FILL_MIN=600). 10 + 5 + 15 = 30 h simulated. EXP-121 header follows:
// FloodSim/EXP-2026-121 (exp120/build.mjs with two opt-ins: RT_BACKWATER_DS=3 and the 2 steps through withSteps): write the project from the plan as checked in exp121/p1.json; EXP-120 header follows:
// FloodSim/EXP-2026-120: write the RT-3 configuration A project for one EXP-120 site, from the plan exactly as filed in
// ../screen (rt3/build.mjs planSite + projectFor, unchanged). The two sites are not in rt3/sites.json, so (as screen.mjs did
// for P1) their Q2 rows are supplied in memory to planSite's read of rt3/candidates.json; no registered file is written.
// Pennypack 01467048 is planned with RT_PEAKREF=../screen/peakref.json (EXP-2026-119); Sicklerville 01410784 without it
// (EXP-2026-117 plan; switchoff.json shows the build unchanged with it unset). The plan's box must match the filed P1 box.
//   node build.mjs --site <id> --dx <4|2>
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), RATING = path.resolve(here, '..', '..', '..', 'rating');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const id = opt('site'), dx = opt('dx');
const SITES = {
  '01467048': { name: 'Pennypack Creek at Philadelphia', state: 'Pennsylvania', q2: 4275, peakref: true, filed: ['peakplan.json', 2377364] },
  '01410784': { name: 'Great Egg Harbor River near Sicklerville', state: 'New Jersey', q2: 223, peakref: false, filed: ['screen.json', 9289228] },
};
const S = SITES[id]; if (!S || !['2', '4'].includes(dx)) { console.error('usage: node build.mjs --site 01467048|01410784 --dx 4|2'); process.exit(2); }
if (id !== '01410784') { console.error('EXP-122 builds 01410784 only'); process.exit(2); }
process.env.RT_BACKWATER_DS = '3'; process.env.RT_STEP_ORDER = 'rising'; process.env.RT_RISE_FILL_MIN = '600';
if (S.peakref) process.env.RT_PEAKREF = path.join(here, '..', 'screen', 'peakref.json'); else delete process.env.RT_PEAKREF;
const filed = JSON.parse(fs.readFileSync(path.join(here, '..', 'exp121', 'p1.json'), 'utf8')).site;
if (!filed?.p1?.pass) { console.error(`${id}: filed plan not found or not a P1 pass`); process.exit(2); }
const area = (JSON.parse(fs.readFileSync(path.join(here, '..', 'screen', 'screen.json'), 'utf8')).sites.find(x => x.id === id)).meta.areaMi2;
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
const memRows = [{ id: 'USGS-' + id, name: S.name, state: S.state, areaMi2: area, q2: S.q2, from: 'EXP-2026-120 (in memory, as EXP-2026-117/119)' }];
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, ...memRows]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor, withSteps } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const STEPS = [14.611, 3.511];   // EXP-121: top and bottom of the 7 direct measurements at or above Q2/2
const pl = withSteps(await planSite({ id, region: S.state, up: filed.structures.up, curve: 'USA', role: 'site' }), STEPS);
const fault = pl.noEntry ? 'stem does not cross the app side' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'crosses back' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const same = Math.round(pl.boxCells) === filed.p1.boxCells && Math.abs(pl.totalH - (filed.exp121.simulatedH + 10)) < 0.01 && pl.holdMin === filed.p1.holdMin && pl.steps.length === 2
  && pl.stepOrder === 'rising' && pl.fill.q === 3.511 && pl.steps[0][0] === 3.511 && pl.steps[0][1] === pl.holdMin && pl.steps[1][0] === 14.611 && pl.steps[1][1] === pl.holdMin + 600;
if (fault || !same) { console.error(`${id}: plan ${fault ? 'invalid: ' + fault : 'differs from the filed P1 plan'} (box ${Math.round(pl.boxCells)} vs ${filed.p1.boxCells}, ${pl.totalH} h vs ${filed.p1.totalH})`); process.exit(3); }
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config: 'A', experiment: 'FloodSim/EXP-2026-122-r2', rtBackwaterDs: 3, rtStepOrder: 'rising', rtRiseFillMin: 600, ...pl, ring: undefined }, null, 1));
console.log(`${id}: wrote "${name}" (dxSel ${dx}; plan = filed P1 plan: ${(pl.boxCells / 1e6).toFixed(2)} M cells, steps ${pl.steps.map(q => q[0].toFixed(1) + ' x ' + q[1] + ' min').join(' then ')} (fill ${pl.fill.q} m3/s ${pl.fill.hours} h), hold ${pl.holdMin} min, ${pl.totalH.toFixed(1)} h${S.peakref ? ', RT_PEAKREF' : ''})`);
console.log(`PROJECT ${name}`);
