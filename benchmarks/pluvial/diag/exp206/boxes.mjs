// EXP-2026-206 side data: each PLUV-* project's box (summary settings.area = w,s,e,n lon/lat, from its newest saved run) and
// its listed sensor, so other FloodNet sensors inside each box can be found. Data only.  node boxes.mjs <out.json>
import fs from 'node:fs'; import path from 'node:path';
const PD = path.join(process.env.USERPROFILE || process.env.HOME, 'Documents', 'FloodSim Projects'), rows = [];
for (const p of fs.readdirSync(PD).filter(x => /^PLUV-/.test(x)).sort()) {
  const rd = path.join(PD, p, 'runs'); const runs = fs.existsSync(rd) ? fs.readdirSync(rd).sort().reverse() : []; let S = null, run = null;
  for (const r of runs) { try { S = JSON.parse(fs.readFileSync(path.join(rd, r, 'summary.json'))); run = r; break; } catch {} }
  let site = null; try { site = JSON.parse(fs.readFileSync(path.join(PD, p, 'sensor.json'))).site; } catch {}
  const a = S?.settings?.area; rows.push({ project: p, run, area: a ? { w: a[0], s: a[1], e: a[2], n: a[3] } : null, sensor: site ? { id: site.sensor, name: site.name, lon: site.lon, lat: site.lat } : null });
}
fs.writeFileSync(process.argv[2], JSON.stringify({ experiment: 'FloodSim/EXP-2026-206', note: 'area = summary settings.area (w,s,e,n lon/lat) of the newest saved run', rows }, null, 1));
console.log(rows.length, 'boxes,', rows.filter(r => !r.area).length, 'without area');
