// FloodSim/EXP-2026-144 items 3-4 (CPU, no solver, no model level compared with anything; rule experiments/proposed/EXP-2026-144-*.md):
// the three plans with RT_AREA=fill (the model area grown from the river over the lidar; walls outside, closed box sides) on top of
// each site's own scored build env, or with --off the same env with RT_AREA unset, checked against its filed plan (switch-off).
// Each site's env is copied from its filed builder: Pennypack 01467048 c5/exp120/build.mjs (RT_PEAKREF); Sicklerville 01410784
// c5/exp122/build.mjs (ds 3, rising steps 3.511 then 14.611, fill 600 min); Red Clay 01480015 c8/exp143/build143.mjs up 1500 ds 3
// (White Clay scale 1.516 and the 0.97 m outlet as filed in flows143-up1500-ds3.json). Writes build144-<id>[-off].json here and,
// for a qualifying RT_AREA plan without --dry, the project; prints no measured level.
//   node build144.mjs --site <01467048|01410784|01480015> [--off] [--dry] [--outfall] [--held] [--grow <m>]
// --held (EXP-2026-144 A3, Red Clay): RT_AREA_HELD=pad (box side at the pad-cut low ground held at the outlet level, input heldSide)
// --grow <m> (EXP-2026-144 A2): RT_AREA_GROW, and the A2 check ringFreeboard = 0
// --outfall (FloodSim/EXP-2026-145, Red Clay): adds RT_AREA_OUTFALL=pad (pad-cut low ring points become a free outfall,
// project input polySinks) and that rule's item 4 checks (a) outfall ground above 0.97 m, (b) none within 1,500 m of the gauge
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), RATING = path.resolve(here, '..', '..', '..', 'rating'), C5 = path.resolve(here, '..', '..', 'c5'), C8 = path.resolve(here, '..');
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const ID = opt('site'), OFF = argv.includes('--off'), OUTF = argv.includes('--outfall'), HELD = argv.includes('--held'), GROW = opt('grow'), DRY = argv.includes('--dry') || OFF;
for (const k of ['RT_STEP_ORDER', 'RT_RISE_FILL_MIN', 'RT_STEPS', 'RT_SIZE_LEVEL', 'RT_JOIN_SCALE', 'RT_OUTLET_LEVEL', 'RT_PEAKREF', 'RT_BACKWATER_DS', 'RT_CORRIDOR_CAP', 'RT_JOIN', 'RT_JOIN_SNAP', 'RT_OUTLET_CUT', 'RT_AREA', 'RT_AREA_PAD', 'RT_AREA_OUTFALL', 'RT_AREA_GROW', 'RT_AREA_HELD']) delete process.env[k];
const SITES = {
  '01467048': { name: 'Pennypack Creek at Philadelphia', state: 'Pennsylvania', q2: 4275, area: () => JSON.parse(fs.readFileSync(path.join(C5, 'screen', 'screen.json'), 'utf8')).sites.find(x => x.id === '01467048').meta.areaMi2,
    env: { RT_PEAKREF: path.join(C5, 'screen', 'peakref.json') }, filed: () => { const f = JSON.parse(fs.readFileSync(path.join(C5, 'screen', 'peakplan.json'), 'utf8')).sites.find(x => x.id === '01467048'); return { up: f.structures.up, boxCells: f.p1.boxCells, totalH: f.p1.totalH }; } },
  '01410784': { name: 'Great Egg Harbor River near Sicklerville', state: 'New Jersey', q2: 223, area: () => JSON.parse(fs.readFileSync(path.join(C5, 'screen', 'screen.json'), 'utf8')).sites.find(x => x.id === '01410784').meta.areaMi2,
    env: { RT_BACKWATER_DS: '3', RT_STEP_ORDER: 'rising', RT_RISE_FILL_MIN: '600' }, steps: [14.611, 3.511],
    filed: () => { const f = JSON.parse(fs.readFileSync(path.join(C5, 'exp121', 'p1.json'), 'utf8')).site; return { up: f.structures.up, boxCells: f.p1.boxCells, totalH: f.exp121.simulatedH + 10 }; } },
  '01480015': { name: 'Red Clay Creek at Stanton', state: 'Delaware', q2: null, join: true,
    env: { RT_PEAKREF: path.join(C8, 'exp139', 'peaks-139.json'), RT_BACKWATER_DS: '3', RT_CORRIDOR_CAP: '1500', RT_JOIN: '01479000:1500', RT_JOIN_SNAP: '1', RT_OUTLET_CUT: '1' },
    filed: () => { const f = JSON.parse(fs.readFileSync(path.join(C8, 'exp143', 'build143-up1500-ds3.json'), 'utf8')), up = JSON.parse(fs.readFileSync(path.join(C8, 'exp141', 'plan141-cap1500-ds3.json'), 'utf8')).sites[0].structures.up;
      return { up, boxCells: f.boxCells, totalH: f.totalH, edgeLowRing: f.join.edgeLowRing, inflowAt: f.join.inflowAt, scale: f.scale, outletLevel: f.outletLevel, outletSide: f.join.outletSide }; } },
};
const S = SITES[ID]; if (!S) { console.error('usage: node build144.mjs --site 01467048|01410784|01480015 [--off] [--dry]'); process.exit(2); }
Object.assign(process.env, S.env, OFF ? {} : { RT_AREA: 'fill' }, OUTF && !OFF ? { RT_AREA_OUTFALL: 'pad' } : {}, GROW && !OFF ? { RT_AREA_GROW: GROW } : {}, HELD && !OFF ? { RT_AREA_HELD: 'pad' } : {});
const F = S.filed();
// the site's Q2 row in memory (as its filed builder did), never written to rt3/candidates.json
let memRow;
if (S.join) { const scr = JSON.parse(fs.readFileSync(path.join(C8, 'exp137', 'screen-a2.json'), 'utf8')).sites.find(x => x.id === ID); memRow = { areaMi2: scr.meta.areaMi2, q2: scr.screen.q2Cfs }; }
else memRow = { areaMi2: S.area(), q2: S.q2 };
const RT3CAND = path.join(RATING, 'rt3', 'candidates.json'), realRead = fs.readFileSync;
fs.readFileSync = function (f, ...rest) {
  const out = realRead.call(fs, f, ...rest);
  if (typeof f === 'string' && path.resolve(f) === RT3CAND) { const d = JSON.parse(out); d.rows = [...d.rows, { id: 'USGS-' + ID, name: S.name, state: S.state, ...memRow, from: 'EXP-2026-144 (in memory)' }]; return JSON.stringify(d); }
  return out;
};
const { planSite, sectionFault, projectFor, withSteps } = await import(pathToFileURL(path.join(RATING, 'rt3', 'build.mjs')).href);
const fails = [], note = (ok, what) => { if (!ok) fails.push(what); console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); return ok; };
const t0 = Date.now();
const pl = withSteps(await planSite({ id: ID, region: S.state, up: F.up, curve: 'USA', role: 'site' }), S.steps);
const fault = pl.noEntry ? 'stem does not cross the app side' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'crosses back' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
const tag = `${ID}${OFF ? '-off' : ''}${OUTF ? '-outfall' : ''}${GROW ? '-g' + GROW : ''}${HELD ? '-held' : ''}${process.env.RUN_TAG ? '-' + process.env.RUN_TAG : ''}`, out = { made: new Date().toISOString(), experiment: OUTF ? 'FloodSim/EXP-2026-145' : 'FloodSim/EXP-2026-144', ...(HELD ? { amendment: 'A3' } : {}), site: ID, off: OFF, env: { ...S.env, ...(OFF ? {} : { RT_AREA: 'fill' }), ...(OUTF && !OFF ? { RT_AREA_OUTFALL: 'pad' } : {}), ...(GROW && !OFF ? { RT_AREA_GROW: GROW } : {}), ...(HELD && !OFF ? { RT_AREA_HELD: 'pad' } : {}) }, cpuS: null,
  boxCells: Math.round(pl.boxCells), totalH: pl.totalH, holdMin: pl.holdMin, steps: pl.steps, entrySide: pl.entrySide, ringCross: pl.ringCross, sectionCheck: pl.sectionCheck, corridorKm2: pl.corridorM2 / 1e6,
  filed: F, area: pl.area ? { ...pl.area, ringXY: undefined, boxXY: pl.area.boxXY, outfall: pl.area.outfall ? { ...pl.area.outfall, ll: undefined } : undefined } : null, outfallLL: pl.area?.outfall?.ll ?? null, join: pl.join ? { entrySide: pl.join.entrySide, inflowAt: pl.join.inflowAt, crossFromCutM: pl.join.crossFromCutM, edgeLowRing: pl.join.edgeLowRing, outletSide: pl.join.outletSide, outletDot: pl.join.outletDot, outletCrossBack: pl.join.outletCrossBack, cutDot: pl.join.cutDot, cutByDirection: pl.join.cutByDirection } : null,
  ringXY: pl.area?.ringXY ?? pl.join?.ringXY ?? null, stemXY: pl.join?.stemXY ?? null, stem2XY: pl.join?.stem2XY ?? null, gauge: pl.gauge, zone: pl.zone, fails };
if (OFF) { // item 3: the switch-off, against the filed plan
  note(!fault, `P1 faults clear${fault ? ' (' + fault + ')' : ''}`);
  note(Math.round(pl.boxCells) === F.boxCells, `box ${Math.round(pl.boxCells)} cells = filed ${F.boxCells}`);
  note(Math.abs(pl.totalH - F.totalH) < 0.01, `simulated ${pl.totalH.toFixed(2)} h = filed ${F.totalH.toFixed(2)} h`);
  if (S.join) note(pl.join.edgeLowRing === F.edgeLowRing && JSON.stringify(pl.join.inflowAt) === JSON.stringify(F.inflowAt), `edgeLowRing ${pl.join.edgeLowRing} = ${F.edgeLowRing}, White Clay inflow ${pl.join.inflowAt} = ${F.inflowAt}`);
  note(!pl.area, 'no area block with RT_AREA unset');
} else { // item 4: the qualifying checks
  const A = pl.area, J = pl.join;
  note(!fault, `P1 faults clear${fault ? ' (' + fault + ')' : ''}`);
  note(pl.boxCells <= 20e6, `cells ${(pl.boxCells / 1e6).toFixed(2)} M (<= 20 M; filed corridor build ${(F.boxCells / 1e6).toFixed(2)} M)`);
  note(pl.ringCross === 0, `ring self-crossings ${pl.ringCross} (0)`);
  const sides = [pl.entrySide, ...(J ? [J.entrySide] : []), A.outletSide, ...(HELD && A.held ? [A.held.side] : [])];
  note(new Set(sides).size === sides.length && !A.outletShared && A.outletCrossBack === 0, `inflow(s) and outlet each on a side of their own: ${sides.join(' / ')}; nothing beyond the outlet cut ${A.outletCrossBack}`);
  note(A.ringLow === 0, `ring boundary on ground below its level within 1000 m of the gauge, cut off by the pad (A1): ${A.ringLow} points (0); behind higher ground (reported): ${A.ringLowBehind}`);
  console.log(`  reported: pad-limited ring ${A.padLimitedM} m at pad ${A.pad} m; reach ${(A.reachCells * 9 / 1e6).toFixed(2)} km²; area ${(pl.corridorM2 / 1e6).toFixed(2)} km²; outlet dot ${A.outletDot}`);
  if (HELD) { const H = A.held; // EXP-2026-144 A3
    note(!!H, `A3: a held side cut at the pad-cut low ground${H ? `: ${H.side}, ${H.points} points (ground ${H.groundMin}-${H.groundMax} m), box cut ${H.cutM} m` : ' (no pad-cut low points)'}`);
    if (H) note(H.gaugeToCutM >= 1500, `A3: held side ${H.gaugeToCutM} m from the gauge (>= 1500)`);
    note(!!S.join, 'A3: the site has a held outlet level (Red Clay)'); }
  if (GROW) note(A.ringFreeboard === 0, `A2: ring (grown ${A.grow} m) within 1000 m of the gauge on ground below its level + 0.5 m: ${A.ringFreeboard} points (0)`);
  if (OUTF) { const O = A.outfall; // EXP-2026-145 item 4 (a), (b)
    console.log(`  outfall: ${O.points} ring points (${O.ringM} m), ground ${O.groundMin}-${O.groundMax} m, nearest ${O.gaugeDistMinM} m from the gauge`);
    note(O.points > 0 && O.groundMin > 0.97, `outfall ground above the 0.97 m tide (MHHW, NOAA 8540433): lowest ${O.groundMin} m`);
    note(O.points > 0 && O.gaugeDistMinM >= 1500, `no outfall point within 1,500 m of the gauge: nearest ${O.gaugeDistMinM} m`); }
  if (J) note(J.snapped === true && J.crossFromCutM <= 50 && J.crossBack === 0 && J.cutByMain === 0, `White Clay's cut on the app grid ${J.crossFromCutM} m from plan, nothing crosses back`);
}
out.cpuS = Math.round((Date.now() - t0) / 1000); out.fails = fails;
fs.writeFileSync(path.join(here, `build144-${tag}.json`), JSON.stringify(out));
if (fails.length) { console.log(`${OFF ? 'SWITCH-OFF FAIL' : 'NOT QUALIFIED'} (${tag}): ${fails.length} check(s) failed`); process.exit(3); }
if (DRY) { console.log(`${OFF ? 'switch-off: plan equals the filed one' : 'dry run: checks pass, no project written'} (${out.cpuS} s)`); process.exit(0); }
if (S.join) Object.assign(process.env, { RT_JOIN_SCALE: String(F.scale), RT_OUTLET_LEVEL: String(F.outletLevel) });
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const { name, project, lines } = projectFor(pl, 'A'), dir = path.join(projectsDir, name), inp = project.inputs;
note(inp.polyEdge === 'wall' && inp.sideEdges === (S.join ? 'closed' : 'closedOut') && inp.outSide === pl.area.outletSide, `project: walls outside the polygon, edges ${inp.sideEdges}, outlet ${inp.outSide}`);
if (HELD) note(inp.heldSide === pl.area.held?.side && !inp.polySinks, `project: heldSide ${inp.heldSide}`);
if (OUTF) note(JSON.parse(inp.polySinks ?? '[]').length === pl.area.outfall.points, `project: polySinks ${JSON.parse(inp.polySinks ?? '[]').length} points (free outfall)`);
if (S.join) note(JSON.parse(inp.steadyTest).inflow2?.scale === F.scale && inp.outStage === String(F.outletLevel), `project: White Clay x ${F.scale}, outlet held at ${F.outletLevel} m`);
if (fails.length) process.exit(3);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
fs.writeFileSync(path.join(dir, 'analysis.geojson'), JSON.stringify(lines));
fs.writeFileSync(path.join(dir, 'rt1.json'), JSON.stringify({ made: new Date().toISOString(), config: 'A', experiment: OUTF ? 'FloodSim/EXP-2026-145' : 'FloodSim/EXP-2026-144', ...pl, ring: undefined, area: { ...pl.area, ringXY: undefined }, join: pl.join ? { ...pl.join, ringXY: undefined, stemXY: undefined, stem2XY: undefined } : undefined }, null, 1));
console.log(`wrote "${name}" (${(pl.boxCells / 1e6).toFixed(2)} M cells, ${pl.totalH.toFixed(1)} h)`);
console.log(`PROJECT ${name}`);
