// EXP-2026-204: one block of numbers per arm. node arms-rows.mjs <prefix, e.g. probe/arm- or ""> (reads <prefix><site>-<arm>.json and its .rpt)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const D = path.dirname(fileURLToPath(import.meta.url)), pre = process.argv[2] ?? '', r = (v, n = 3) => v == null ? null : +(+v).toFixed(n);
for (const s of ['bell', 'wallabout', 'linden']) for (const a of (process.argv[3] ?? 'P,O1,O1dry').split(',')) { const f = path.join(D, pre + s + '-' + a + '.json'); if (!fs.existsSync(f)) { console.log(s, a, 'missing'); continue; }
  const i = JSON.parse(fs.readFileSync(f)).info, g = i.grates_within_60m, sum = k => r(g.reduce((t, x) => t + (x[k] || 0), 0)), o = i.outfall_heads, B = i.surface_books_m3, T = i.tide?.trace?.at(-1);
  console.log(`\n## ${s} ${a}  run ${i.run}  t ${i.t_s}  pipes x${i.pipes_x} outhead ${i.outfall_head_below_street_m} one_level ${i.outfall_one_level_m} norain ${i.no_rain} edits ${JSON.stringify(i.inp_edits)}`);
  console.log('sensor_in', r(i.max_sensor_in, 2), 'at_s', r(i.peak_sensor_t_s, 0), 'M15_in', r(i.M15_in, 2), 'wet5cm_s', r(i.first_wet_s, 0), 'wet1cm_s', r(i.first_wet_1cm_s, 0));
  console.log('near grates', g.length, 'intake_m3', sum('intake_m3'), 'backVol_m3', sum('backVol_m3'), 'retVol_m3', sum('retVol_m3'), '| all: intake', r(i.intake_all_m3), 'back', r(i.backVol_all_m3));
  console.log('surcharged', i.surcharged_nodes.count, 'sum_s', i.surcharged_nodes.total_s, 'max_s', i.surcharged_nodes.max_s, 'top', JSON.stringify(i.surcharged_nodes.list.slice(0, 5)));
  if (o[0]?.set_m != null) { const d = o.map(x => Math.abs(x.head_m - x.set_m)); console.log('outfalls', o.length, 'max|head-set|', r(Math.max(...d)), 'worst', JSON.stringify(o[d.indexOf(Math.max(...d))])); }
  if (i.tide) console.log('water outfalls', JSON.stringify(i.water_outfalls_run_to_here), 'cols', i.tide.trace_columns.slice(0, 4).join(','), 'last', JSON.stringify(T));
  console.log('books', JSON.stringify(Object.fromEntries(Object.entries(B).map(([k, v]) => [k, +(+v).toPrecision(5)]))), 'totals', JSON.stringify(Object.fromEntries(Object.entries(i.coupler_totals_m3).map(([k, v]) => [k, r(v, 2)]))), 'swmm', JSON.stringify(i.swmm_continuity)); }
