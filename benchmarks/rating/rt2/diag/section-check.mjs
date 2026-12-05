import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os';
import { toUTM } from 'file:///C:/Users/kylew/FloodSim-rt2/src/geo.js';
import { mainStem } from 'file:///C:/Users/kylew/FloodSim-rt2/benchmarks/rating/rt2/crossings.mjs';
const PD = path.join(homedir(), 'Documents', 'FloodSim Projects');
const ids = JSON.parse(fs.readFileSync('C:/Users/kylew/FloodSim-rt2/benchmarks/rating/rt2/roster.json', 'utf8')).ids;
const X = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (!den) return null; const q = [c[0] - a[0], c[1] - a[1]], t = (q[0] * s[1] - q[1] * s[0]) / den, u = (q[0] * r[1] - q[1] * r[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null; };
const rows = [];
for (const id of ids) {
  const dir = path.join(PD, `RT-2 ${id} A`), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8'));
  const P = (await mainStem(rt1.gauge, rt1.zone, 4, 30)).filter(q => q.s >= -rt1.upM - 300 && q.s <= rt1.downM + 300);
  const an = JSON.parse(fs.readFileSync(path.join(dir, 'analysis.geojson'), 'utf8')).features;
  const row = { site: id };
  for (const f of an) { const [a, b] = f.geometry.coordinates.map(c => toUTM(c[0], c[1], rt1.zone)); const ss = [];
    for (let i = 1; i < P.length; i++) { const t = X([P[i - 1].x, P[i - 1].y], [P[i].x, P[i].y], a, b); if (t !== null) ss.push(Math.round(P[i - 1].s + t * (P[i].s - P[i - 1].s))); }
    row[f.properties.name] = { crossings: ss.length, atS: ss, lengthM: Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])) }; }
  rows.push(row);
}
const multi = (k) => rows.filter(r => r[k]?.crossings !== 1);
console.log(JSON.stringify({ gaugeNotOnce: multi('gauge section').length, outletNotOnce: multi('outlet section').length, either: rows.filter(r => r['gauge section']?.crossings !== 1 || r['outlet section']?.crossings !== 1).length }));
for (const r of rows) console.log(r.site, 'gauge', r['gauge section'].crossings, JSON.stringify(r['gauge section'].atS), r['gauge section'].lengthM + ' m', '| outlet', r['outlet section'].crossings, r['outlet section'].lengthM + ' m');
fs.writeFileSync('C:/Users/kylew/rt2-runner/section-check.json', JSON.stringify(rows, null, 1));
