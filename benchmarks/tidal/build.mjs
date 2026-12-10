// Tidal fast-loop project builder (FASTLOOP.md amendment A1): one FloodSim project per box and day.
// A project is a dated replay (stormSrc hist, event "date"): the app loads the day before to the day after, puts NOAA's
// observed water level at the nearest CO-OPS gauge on the open-water edge cells and runs from 12 h before to 6 h after
// the highest water (app/map.js padForSurge). Rain is the site's own hourly record, which is zero on a sunny day
// (score.py refuses a run whose storm total is over 2.5 mm). The box's FloodNet sensors go in as observation points
// WITHOUT their readings, so no measured depth is in the project or the run: score.py joins them afterwards.
//   node benchmarks/tidal/build.mjs --sensors <sensors.csv> [--box hamilton,beach84] [--dates 2024-11-15] [--drain network|none]
//        [--dx 2] [--set k=v,...] [--tag X] [--plan]
// Other inputs are the app's defaults as saved in benchmarks/validation/edwards-branch-clt, with that case's linked
// Charlotte pipe layers cleared.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const BJ = JSON.parse(fs.readFileSync(path.join(here, 'boxes.json'), 'utf8'));
const dates = (opt('dates') ?? BJ.dev_dates[0]).split(','), only = opt('box')?.split(',');
const drain = opt('drain', 'network'), dx = opt('dx', '2'), tag = opt('tag', drain === 'none' ? 'S' : '');
const extra = Object.fromEntries((opt('set') ?? '').split(',').filter(Boolean).map(kv => kv.split('=')).map(([k, v]) => [k, v === 'true' ? true : v === 'false' ? false : v])); // true/false as booleans: the app ticks a checkbox on any non-empty string
const tpl = JSON.parse(fs.readFileSync(path.join(here, '..', 'validation', 'edwards-branch-clt', 'project.json'), 'utf8'));

/** A quoted CSV line → fields. */
const csvLine = (l) => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
function sensors(file) {
  const [h, ...rows] = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean).map(csvLine);
  return rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const SEN = opt('sensors') ? sensors(opt('sensors')) : null;
if (!SEN) throw new Error('--sensors <FloodNet sensors.csv> is needed (NYC Open Data kb2e-tjy3)');

for (const b of BJ.boxes.filter(b => !only || only.includes(b.key))) for (const date of dates) {
  const [w, s, e, n] = b.bbox, inBox = (r) => +r.Longitude > w && +r.Longitude < e && +r.Latitude > s && +r.Latitude < n;
  const names = new Set([...b.scored_names, ...(b.info_names ?? [])]);
  const obs = SEN.filter(r => names.has(r['Sensor Name']) && inBox(r)).map(r => ({ name: r['Sensor ID'], lon: +r.Longitude, lat: +r.Latitude, where: r['Sensor Name'], source: 'FloodNet NYC (NYC Open Data kb2e-tjy3); reading joined after the run' }));
  const missing = [...names].filter(nm => !obs.some(o => o.where === nm));
  const name = `TIDE-${b.key}-${date}${tag ? '-' + tag : ''}`;
  const project = { ...tpl, area: b.bbox, poly: null, place: b.name, stormSrc: 'hist', drainSrc: drain,
    inputs: { ...tpl.inputs, linkPipes: '', linkInlets: '', linkOutfalls: '', hwmEvent: '', dxSel: dx, histEvent: 'date', histDate: date, histSrc: 'hourly', tCoast: true, dtMode: 'off', ...extra },
    hist: { event: 'date', label: 'Another date…', date }, view: { center: [(w + e) / 2, (s + n) / 2], zoom: 15 }, obs, activeScenario: null, scenarios: [], maps: [], name };
  console.log(`${name}  ${obs.length} sensors${missing.length ? ` (not in the box or the file: ${missing.join('; ')})` : ''}  drains ${drain}`);
  if (argv.includes('--plan')) continue;
  const dir = path.join(projectsDir, name);
  if (fs.existsSync(path.join(dir, 'project.json'))) { console.log('  exists: left as it is'); continue; }
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 1));
  fs.writeFileSync(path.join(dir, 'tidal.json'), JSON.stringify({ made: new Date().toISOString(), box: b.key, date, drain, set: extra, scored: b.scored_names }, null, 1));
}
