// EXP-2026-301 data step (run where USGS is reachable: THE-COW). Pulls a USGS tidal gauge's 6-minute level
// (parameter 62620, ft NAVD88) from the Water Data OGC API "continuous" collection, month by month, and writes only the
// high waters: the highest 30-min-smoothed reading in each tidal cycle (local maximum over +-4 h), with its raw peak.
//   node benchmarks/tidal/gauge/hw_usgs.mjs 01311850 2021-01-01 2026-12-01 benchmarks/tidal/gauge/hw-01311850.json
// Output: { site, param, unit, n_readings, hw: [[isoUTC, peak_m, smoothed_m], ...] }. Small enough to commit.
import { writeFileSync } from 'node:fs';
const [site, from, to, out, param = '62620'] = process.argv.slice(2);
const FT = 0.3048, rows = [];
const get = async (u) => { for (let k = 0; k < 4; k++) { try { const r = await fetch(u, { headers: { accept: 'application/geo+json' } }); if (r.ok) return r.json(); } catch {} await new Promise(r => setTimeout(r, 3000 * (k + 1))); } throw new Error('failed ' + u); };
for (let d = new Date(from); d < new Date(to); d.setUTCMonth(d.getUTCMonth() + 1)) {
  const e = new Date(d); e.setUTCMonth(e.getUTCMonth() + 1);
  let u = `https://api.waterdata.usgs.gov/ogcapi/v0/collections/continuous/items?monitoring_location_id=USGS-${site}&parameter_code=${param}` +
    `&time=${d.toISOString()}/${e.toISOString()}&limit=10000&f=json`;
  let n = 0;
  while (u) { const j = await get(u);
    for (const f of j.features ?? []) { const p = f.properties, v = parseFloat(p.value); if (Number.isFinite(v)) { rows.push([Date.parse(p.time), v * (/ft/i.test(p.unit_of_measure ?? 'ft') ? FT : 1)]); n++; } }
    u = (j.links ?? []).find(l => l.rel === 'next')?.href ?? null; }
  console.log(d.toISOString().slice(0, 7), n);
}
rows.sort((a, b) => a[0] - b[0]);
const sm = rows.map((r, i) => { let s = 0, c = 0; for (let k = i; k >= 0 && r[0] - rows[k][0] <= 15 * 60e3; k--) { s += rows[k][1]; c++; } for (let k = i + 1; k < rows.length && rows[k][0] - r[0] <= 15 * 60e3; k++) { s += rows[k][1]; c++; } return s / c; });
const hw = []; const W = 4 * 3600e3;
for (let i = 0, a = 0, b = 0; i < rows.length; i++) {
  while (rows[i][0] - rows[a][0] > W) a++; while (b + 1 < rows.length && rows[b + 1][0] - rows[i][0] <= W) b++;
  let top = true; for (let k = a; k <= b && top; k++) if (sm[k] > sm[i] || (sm[k] === sm[i] && k < i)) top = false;
  if (!top) continue; let pk = rows[i][1]; for (let k = a; k <= b; k++) if (Math.abs(rows[k][0] - rows[i][0]) <= 3600e3) pk = Math.max(pk, rows[k][1]);
  hw.push([new Date(rows[i][0]).toISOString(), +pk.toFixed(4), +sm[i].toFixed(4)]);
}
writeFileSync(out, JSON.stringify({ site, param, unit: 'm NAVD88', n_readings: rows.length, hw }));
console.log(`${site}: ${rows.length} readings, ${hw.length} high waters -> ${out}`);
