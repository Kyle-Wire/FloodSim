// Sensor-box project builder for the street-sensor fast loops (pluvial FASTLOOP.md; the tidal loop reuses it).
// Writes one FloodSim project per site and day: a box around a FloodNet sensor, the day's dated replay (radar rain,
// observed NOAA water level where the site has a tide gauge), the sensor's peak as the one observation.
// A batch cannot change the replay date or the drainage source per job (both are read when a project opens), so each
// site-day and each drainage source is its own project; designAri and the like go in as batch variants.
//   node benchmarks/pluvial/build.mjs [--sites <sites.json>] [--dates 2025-10-30,2026-08-20] [--site <sensor id>]
//        [--first <n>] [--box-m 600] [--bbox w,s,e,n] [--drain network|none] [--dx 2] [--prefix PLUV] [--set k=v,...] [--plan]
// Inputs not named here are the app's defaults as saved in benchmarks/validation/edwards-branch-clt (a dated radar
// replay at 2 m with the synthetic network), so a project differs from that case only in place, day and what --set names.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const file = opt('sites', path.join(here, 'sites.json')), SJ = JSON.parse(fs.readFileSync(file, 'utf8'));
const dates = (opt('dates') ?? (SJ.dev_storms ?? SJ.dev_episodes?.map(e => e[0]) ?? []).join(',')).split(',').filter(Boolean);
const boxM = Number(opt('box-m', '600')), drain = opt('drain', 'network'), dx = opt('dx', '2'), prefix = opt('prefix', 'PLUV');
if (!['network', 'none'].includes(drain)) throw new Error('--drain takes network or none');
const extra = Object.fromEntries((opt('set') ?? '').split(',').filter(Boolean).map(kv => kv.split('=')));
const tpl = JSON.parse(fs.readFileSync(path.join(here, '..', 'validation', 'edwards-branch-clt', 'project.json'), 'utf8'));
let sites = SJ.sites.filter(s => !opt('site') || s.sensor === opt('site'));
if (opt('first')) sites = sites.slice(0, Number(opt('first')));
if (!sites.length || !dates.length) throw new Error('no sites or no dates');

/** A box of boxM metres centred on the point, in lon/lat (a square on the ground to within the app's own grid). */
export function boxAround(lon, lat, m) {
  const dLat = m / 2 / 111320, dLon = m / 2 / (111320 * Math.cos(lat * Math.PI / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map(v => +v.toFixed(6));
}
/** The sensor's short name for a folder: letters, digits and dashes only (a scenario or project path must have no spaces to be safe in every tool). */
const short = (s) => s.sensor.replace(/[^A-Za-z0-9-]/g, '').slice(0, 28);

for (const s of sites) for (const date of dates) {
  const area = opt('bbox') ? opt('bbox').split(',').map(Number) : boxAround(s.lon, s.lat, boxM);
  const name = `${prefix}-${short(s)}-${date}${drain === 'none' ? '-S' : ''}`;
  // the day's highest reading, in metres; a site that stayed dry is a real observation of zero
  const peakIn = s.peak_in?.[date] ?? null;
  const obs = peakIn == null ? [] : [{ name: s.sensor, lon: s.lon, lat: s.lat, depth: +(peakIn * 0.0254).toFixed(4), flooded: peakIn >= 2, source: 'FloodNet NYC (NYC Open Data aq7i-eu5q)', where: s.name }];
  const project = { ...tpl, area, poly: null, place: `${s.name}, ${s.borough} (FloodNet ${s.sensor})`, stormSrc: 'hist', drainSrc: drain,
    inputs: { ...tpl.inputs, dxSel: dx, histEvent: 'date', histDate: date, histSrc: 'radar', ...extra },
    hist: { event: 'date', label: 'Another date…', date }, view: { center: [s.lon, s.lat], zoom: 16 }, obs, activeScenario: null, scenarios: [], maps: [], name };
  const dir = path.join(projectsDir, name);
  console.log(`${name}  box ${area.join(', ')}  ${peakIn == null ? 'no reading listed' : peakIn + ' in measured'}  drains ${drain}`);
  if (argv.includes('--plan')) continue;
  if (fs.existsSync(path.join(dir, 'project.json'))) { console.log('  exists: left as it is'); continue; }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
  fs.writeFileSync(path.join(dir, 'sensor.json'), JSON.stringify({ made: new Date().toISOString(), site: s, date, boxM, sitesFile: path.basename(path.dirname(file)) + '/' + path.basename(file) }, null, 1));
}
