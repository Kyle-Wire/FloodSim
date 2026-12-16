// Storm surge fast loop (FASTLOOP.md): write one FloodSim project per site and variant, with the site's Sandy marks as
// observations. Variants are projects, not batch variants, because the water-level switches are read when the storm
// loads (tools/suite.mjs deriveProject says why).
//   node benchmarks/surge/build.mjs [--site <id>] [--variant A|S1|P] [--all]   (default: the fast-loop DEV sites, variant A)
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), FT = 0.3048;
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
export const EVENT = { date: '2012-10-29', label: 'Storm of 2012-10-29', stn: 'USGS STN, 2012 Sandy' };
/** A: the app as it is (drains off: the surge alone). S1: A + the gauge record guard. P: A with the synthetic sewer (outfalls under the surge). */
export const VARIANTS = { A: {}, S1: { wlGuard: true }, S2: { wlGuard: true, wlBlend: true }, S3: { wlGuard: true, wlLift: 'cora' }, S4: { wlGuard: true, wlLift: 'sensor' }, S5: { wlGuard: true, wlLift: 'sensor2' }, S6: { wlGuard: true, wlLift: 'sensor2', replayInflow: 'recorded' }, A6: { wlGuard: true, replayInflow: 'recorded' }, S7: { wlGuard: true, wlLift: 'sensor2', replayInflow: 'recorded', stageHead: true }, A7: { wlGuard: true, replayInflow: 'recorded', stageHead: true }, S8: { wlGuard: true, wlLift: 'sensor2', stageHead: true }, S7E0: { wlGuard: true, wlLift: 'sensor2', replayInflow: 'none', stageHead: true, stageEdge: false }, S7E: { wlGuard: true, wlLift: 'sensor2', replayInflow: 'none', stageHead: true, stageEdge: true }, P: { drainSrc: 'network' } }; // S8: S5 + stageHead only (EXP-2026-404, Keyport no-change check); S7E: S7 as it actually ran in EXP-2026-403 A1 (no river: 'recorded' now falls back to daily flows, so 'none' keeps it like-for-like) + Core's GPU stageEdge (EXP-2026-417); S7E0: the same with stageEdge off (417 A1: off and on on one commit)
export const SITES = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
const liftFile = k => JSON.parse(fs.readFileSync(path.join(here, 'data', `${k}-lift.json`), 'utf8')).sites;
const LIFT = { cora: liftFile('cora'), sensor: liftFile('sensor'), sensor2: JSON.parse(fs.readFileSync(path.join(here, 'data', 'sensor-lift-v2.json'), 'utf8')).sites }; // S5: as S4 without sensors flagged 'peak suspect'. S6 and A6: S5 and S1 with river entries on recorded flows (P5)
// // S4: USGS Sandy storm-tide sensors near the box minus the gauge (OFR 2013-1043)
// // S3: NOAA CORA, site minus gauge (cora_check.py)
const MARKS = JSON.parse(fs.readFileSync(path.join(here, 'data', 'sandy-hwms.json'), 'utf8')).marks;

export function projectFor(site, variant) {
  const v = VARIANTS[variant]; if (!v) throw new Error(`surge variant ${variant}?`);
  const [w, s, e, n] = site.box, name = `Surge ${site.id} ${variant}`;
  // every coastal Sandy mark in the box goes in (the app skips the indoor ones); the scorer keeps the site's own mark ids
  const obs = MARKS.filter(h => h.environment === 'Coastal' && Number.isFinite(h.elev_ft) && h.longitude_dd >= w && h.longitude_dd <= e && h.latitude_dd >= s && h.latitude_dd <= n)
    .map(h => ({ name: `HWM ${h.id}`, lon: h.longitude_dd, lat: h.latitude_dd, flooded: true, source: EVENT.stn, quality: h.hwm_quality_name ?? '', environment: h.environment ?? '', wse: h.elev_ft * FT, where: h.location_description ?? '' }));
  const { drainSrc = 'none', wlLift, ...sw } = v;
  if (wlLift) { const L = LIFT[wlLift][site.id]; if (!L) throw new Error(`no ${wlLift} lift for ${site.id} (data/${wlLift}-lift.json)`); sw.wlLiftM = String(L.lift_m); }
  const inputs = { dxSel: '2', bathySel: 'off', histEvent: 'date', histDate: EVENT.date, histSrc: 'hourly', tCoast: true, wlGuard: false, wlBlend: false, wlLiftM: '0', replayInflow: '', stageHead: false, dtMode: 'off', dtSurge: 'none',
    tail: '120', infilModel: 'ga', wetness: 'normal', startWater: 'gauge', roof: '100', bankOn: false, sedOn: false, debrisOn: false, csoOn: false,
    giPave: '0', giGarden: '0', giRoof: '0', giTank: '0', speed: '100', calManning: '1', calInfil: '1', frameEvery: '0', hwmEvent: EVENT.stn, ...sw };
  const project = { version: 1, area: site.box, poly: null, place: `${site.id} (storm surge fast loop, Sandy 2012, ${variant})`, stormSrc: 'hist', drainSrc, inputs,
    hist: { event: 'date', label: EVENT.label, date: EVENT.date }, view: { center: [(w + e) / 2, (s + n) / 2], zoom: 14 }, obs, obsEvent: EVENT.stn, name, app: 'FloodSim', maps: [] };
  return { name, project };
}

// Michael 2018 (STORM2-PLAN.md, pinned in PIN-MICHAEL.md before any Michael level was read). TEST boxes only
// (sites-michael.json, location-only pick). Edge: G = the gauge as a report would run it; S = + local sensor lift =
// mean peak of up to 3 unflagged NAVD88 sensors within 5 km of the box centre (data-check-michael.py's flag) minus the
// peak at the box's gauge. Both with the record guard, recorded river flows and stageHead (surge's replay settings).
export const MICHAEL = { event: { date: '2018-10-10', label: 'Storm of 2018-10-10', stn: 'USGS STN, 2018 Michael' },
  variants: { G: { wlGuard: true, replayInflow: 'recorded', stageHead: true }, S: { wlGuard: true, replayInflow: 'recorded', stageHead: true, wlLift: 'michael' } } };
const kmTo = (a, b, c, d) => 6371 * Math.hypot((d - b) * Math.PI / 180 * Math.cos((a + c) * Math.PI / 360), (c - a) * Math.PI / 180);
export function michaelLift(site) {
  const rd = n => JSON.parse(fs.readFileSync(path.join(here, 'data', n), 'utf8'));
  const G = rd('michael-coops-peaks.json')[site.gauge], P = rd('michael-sensor-peaks.json').peaks.filter(p => p.peak_stage_ft != null && /NAVD/i.test(String(p.datum)) && p.suspect === false); // flag written by data-check-michael.py
  if (!G?.complete) throw new Error(`gauge ${site.gauge} has no complete Michael record: no lift for ${site.id}`);
  const [w, s, e, n] = site.box, c = [(s + n) / 2, (w + e) / 2];
  const near = P.map(p => [kmTo(c[0], c[1], p.lat, p.lon), p]).filter(([d]) => d <= 5).sort((a, b) => a[0] - b[0]).slice(0, 3);
  if (!near.length) throw new Error(`no unflagged sensor within 5 km of ${site.id}`);
  return near.reduce((t, [, p]) => t + Number(p.peak_stage_ft) * FT, 0) / near.length - G.peak;
}
export function michaelProject(site, variant) {
  const v = MICHAEL.variants[variant]; if (!v) throw new Error(`Michael variant ${variant}? (G or S)`);
  if (site.role !== 'TEST') throw new Error(`${site.id} is ${site.role}: Michael builds TEST boxes only`);
  const rd = n => JSON.parse(fs.readFileSync(path.join(here, 'data', n), 'utf8')), E = MICHAEL.event;
  const loc = new Map(rd('michael-marks-loc.json').marks.map(m => [m.id, m])), el = rd('michael-test-marks.json').marks;
  const [w, s, e, n] = site.box, name = `Surge ${site.id} M${variant}`;
  const obs = el.filter(h => Number.isFinite(h.elev_ft) && /NAVD/i.test(String(h.datum).replace(/\s/g, ''))).map(h => ({ h, m: loc.get(h.id) }))
    .filter(({ m }) => m && m.bucket === 'TEST' && m.lon >= w && m.lon <= e && m.lat >= s && m.lat <= n)
    .map(({ h, m }) => ({ name: `HWM ${h.id}`, lon: m.lon, lat: m.lat, flooded: true, source: E.stn, quality: m.quality, environment: 'Coastal', wse: h.elev_ft * FT, where: m.indoors ? 'inside' : '' }));
  const { wlLift, ...sw } = v; if (wlLift) sw.wlLiftM = String(+michaelLift(site).toFixed(3));
  const inputs = { dxSel: '2', bathySel: 'off', histEvent: 'date', histDate: E.date, histSrc: 'hourly', tCoast: true, wlGuard: false, wlBlend: false, wlLiftM: '0', replayInflow: '', stageHead: false, dtMode: 'off', dtSurge: 'none',
    tail: '120', infilModel: 'ga', wetness: 'normal', startWater: 'gauge', roof: '100', bankOn: false, sedOn: false, debrisOn: false, csoOn: false,
    giPave: '0', giGarden: '0', giRoof: '0', giTank: '0', speed: '100', calManning: '1', calInfil: '1', frameEvery: '0', hwmEvent: E.stn, ...sw };
  return { name, project: { version: 1, area: site.box, poly: null, place: `${site.id} (storm surge, Michael 2018 TEST, ${variant})`, stormSrc: 'hist', drainSrc: 'none', inputs,
    hist: { event: 'date', label: E.label, date: E.date }, view: { center: [(w + e) / 2, (s + n) / 2], zoom: 14 }, obs, obsEvent: E.stn, name, app: 'FloodSim', maps: [] } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && opt('storm') === 'michael') {
  const M = JSON.parse(fs.readFileSync(path.join(here, 'sites-michael.json'), 'utf8')).sites, only = opt('site'), variant = opt('variant', 'G');
  for (const site of M.filter(x => (only ? x.id === only : x.fast))) {
    const { name, project } = michaelProject(site, variant), dir = path.join(projectsDir, name);
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
    console.log(`wrote "${name}": ${project.obs.length} TEST marks, ${site.area_km2} km2, ${site.water}, gauge ${site.gauge}, lift ${project.inputs.wlLiftM} m`);
  }
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const only = opt('site'), variant = opt('variant', 'A');
  for (const site of SITES.filter(x => (only ? x.id === only : argv.includes('--all') ? x.role === 'DEV' : x.fast))) {
    if (site.role !== 'DEV' && !argv.includes('--exam')) { console.log(`${site.id} is ${site.role}: not built without --exam`); continue; }
    const { name, project } = projectFor(site, variant), dir = path.join(projectsDir, name);
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
    const kx = 111.32 * Math.cos(site.box[1] * Math.PI / 180);
    console.log(`wrote "${name}": ${project.obs.length} marks in the box (${site.marks} scored), ${((site.box[2] - site.box[0]) * kx).toFixed(1)} × ${((site.box[3] - site.box[1]) * 111.32).toFixed(1)} km, ${site.water}, gauge ${site.gauge}${site.gauge_ok ? '' : ' (stopped before its peak)'}`);
  }
}
