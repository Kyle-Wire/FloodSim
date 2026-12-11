// Second-storm counts (10 Dec 2026, Kyle's card "Keyport rerun + plan 2nd storm"): what USGS STN holds for four storms
// that are still unread exam data. COUNTS ONLY: the high-water-mark route returns elevations in the same rows, so each
// row is cut to the fields named in HWM_KEEP as it is parsed; peak values sit behind a route that is never called
// (a data file row carries only the id of its peak summary).
//   node benchmarks/surge/storm2-counts.mjs      -> data/storm2-counts.json and a table
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.waterdata.usgs.gov/stnservices', here = path.dirname(fileURLToPath(import.meta.url));
const STORMS = { 287: '2018 Michael', 133: '2003 Isabel', 18: '2012 Isaac', 303: '2020 Laura' };
const HWM_KEEP = ['event_name', 'environment', 'state_name', 'vertical_datum_name'];
const SENSOR_KEEP = ['id', 'event_name', 'sensor_type_name', 'deployment_type_name', 'site_id', 'site_number', 'latitude', 'longitude', 'state_name', 'county_name', 'site_waterbody', 'interval'];
async function get(route, keep) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + route).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return (await r.json()).map(x => Object.fromEntries(keep.map(k => [k, x[k] ?? null])));
    if (i >= 3) throw new Error(`${r.status} ${route}`);
    await new Promise(ok => setTimeout(ok, 5000 * (i + 1)));
  }
}
const ev = await get('/events/', ['id', 'name']);
for (const [id, n] of Object.entries(STORMS)) if (ev.find(e => e.id === +id)?.name !== n) throw new Error(`event ${id} is not ${n}`);
const dataFiles = await get('/datafiles/', ['id', 'sensor', 'peak_summary']);
const ref = x => (x && typeof x === 'object' ? x.id : x);
const bySensor = new Map();
for (const d of dataFiles) { const k = ref(d.sensor), v = bySensor.get(k) ?? { files: 0, peaks: 0 }; v.files++; if (d.peak_summary != null) v.peaks++; bySensor.set(k, v); }

// any file attached to the sensor, by type (name, description and path are dropped: they can quote a level)
const ftype = new Map((await get('/filetypes/', ['id', 'type'])).map(t => [t.id, t.type])), att = new Map();
for (const f of await get('/files/', ['filetype', 'sensor'])) { const k = ref(f.sensor); if (k == null) continue; const a = att.get(k) ?? {}, t = ftype.get(ref(f.filetype)) ?? '?'; a[t] = (a[t] ?? 0) + 1; att.set(k, a); }
const FULL = { AL: 'Alabama', FL: 'Florida', LA: 'Louisiana', MS: 'Mississippi', TX: 'Texas', VA: 'Virginia', MD: 'Maryland', NC: 'North Carolina', DC: 'District of Columbia' };

const out = { fetched: new Date().toISOString(), source: `${API}: events, hwms/filteredhwms, sensors/filteredsensors, datafiles`,
  note: 'Counts only. The high-water-mark rows came with elevations; they were dropped on arrival and never printed or written. Peak values were not requested. water_level = deployment type Water Level; rapid_gauge = Rapid Deployment Gage. with_file / with_peak = water-level sensors that have a processed data file / a file linked to a peak summary; with_attachment = ones with any attached file of type Data. Attached file names and descriptions were dropped.', storms: {} };
for (const [id, name] of Object.entries(STORMS)) {
  const all = await get(`/hwms/filteredhwms/?event=${id}`, HWM_KEEP), hwm = all.filter(h => h.event_name === name);
  const sen = (await get(`/sensors/filteredsensors/?event=${id}`, SENSOR_KEEP)).filter(s => s.event_name === name);
  if (hwm.length !== all.length) console.log(`${name}: the service returned ${all.length} mark rows, ${hwm.length} for this event`);
  const S = {}, st = k => (S[FULL[k] ?? k ?? '?'] ??= { hwm: 0, hwm_coastal: 0, hwm_coastal_navd88: 0, water_level: 0, rapid_gauge: 0, wave: 0, with_file: 0, with_peak: 0, with_attachment: 0 });
  for (const h of hwm) { const c = st(h.state_name); c.hwm++; if (/coast/i.test(h.environment ?? '')) { c.hwm_coastal++; if (/NAVD\s*88/i.test(h.vertical_datum_name ?? '')) c.hwm_coastal_navd88++; } }
  const sensors = [], types = {};
  for (const s of sen) {
    const c = st(s.state_name), f = bySensor.get(s.id) ?? { files: 0, peaks: 0 }, t = `${s.sensor_type_name} / ${s.deployment_type_name}`; types[t] = (types[t] ?? 0) + 1;
    const wl = /water level/i.test(s.deployment_type_name ?? ''), rdg = /rapid/i.test(s.sensor_type_name ?? '');
    if (/wave/i.test(s.deployment_type_name ?? '')) c.wave++;
    if (rdg) c.rapid_gauge++; else if (wl) c.water_level++;
    if (wl || rdg) { if (wl && !rdg) { if (f.files) c.with_file++; if (f.peaks) c.with_peak++; if (att.get(s.id)?.Data) c.with_attachment++; }
      sensors.push({ id: s.id, site: s.site_number, lat: s.latitude, lon: s.longitude, state: s.state_name, county: s.county_name, water: s.site_waterbody, kind: rdg ? 'rapid gauge' : 'water level', data_files: f.files, peak_summaries: f.peaks, attached: att.get(s.id) ?? {} }); }
  }
  out.storms[name] = { event_id: +id, states: S, sensor_types: types, sensors };
}
fs.writeFileSync(path.join(here, 'data', 'storm2-counts.json'), JSON.stringify(out, null, 1) + '\n');
console.log('| Storm | State | Marks | Coastal marks | ...NAVD88 | Water-level sensors | ...with data file | ...with peak summary | ...with attached data | Rapid gauges | Wave |\n|---|---|---|---|---|---|---|---|---|---|---|');
for (const [n, s] of Object.entries(out.storms)) { for (const [k, c] of Object.entries(s.states).sort()) console.log(`| ${n} | ${k} | ${c.hwm} | ${c.hwm_coastal} | ${c.hwm_coastal_navd88} | ${c.water_level} | ${c.with_file} | ${c.with_peak} | ${c.with_attachment} | ${c.rapid_gauge} | ${c.wave} |`); console.log('   types', JSON.stringify(s.sensor_types), 'attached', JSON.stringify(s.sensors.reduce((a, x) => { for (const t in x.attached) a[t] = (a[t] ?? 0) + 1; return a; }, {}))); }
