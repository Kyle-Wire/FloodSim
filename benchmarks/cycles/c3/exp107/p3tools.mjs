// EXP-2026-107 P3 tool-field check: rt3/p2.mjs copied (measurements removed, tool fields only, no level printed or
// written), pointed at the P3 project "RT-3 <id> A" and writing p3-tools.json here. Added: frame count and largest gap
// between gauge readings (missing frames). Pass rule as P2 plus no gap over 3x the median spacing.
// RT-3 P2, the dry-run check (REGISTRATION.md item 5). For one filed dry run ("RT-3 <id> A dry"), score it with
// rt2/score.mjs with the measurements left out, so no model level is compared with one, and keep only tool fields:
// setup, and per step gaugeShare, wetCells, steadyLevel, steadyFlow, rising, driftMm, plus deepCells (gauge cells within
// 50 m over 10 cm deep at the step's last reading). No level is printed or written. Revision 2 below.
//   node benchmarks/rating/rt3/p2.mjs <id> [--run <run folder>]   → merges into rt3/p2.json, prints PASS/FAIL and why
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { score } from '../../../rating/rt2/score.mjs';
import { stepWindows } from '../../../../src/steady.js';

const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'p3-tools.json');
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const argv = process.argv.slice(2), id = argv[0], ri = argv.indexOf('--run');
const pi = argv.indexOf("--project"), proj = pi > 0 ? argv[pi + 1] : `RT-3 ${id} A`, dir = path.join(projectsDir, proj), runs = path.join(dir, 'runs');
const run = ri > 0 ? argv[ri + 1] : fs.readdirSync(runs).filter(d => /^2/.test(d) && fs.existsSync(path.join(runs, d, 'gauge_cells.json'))).sort().at(-1);
const rd = (f, d) => (fs.existsSync(path.join(runs, run, f)) ? JSON.parse(fs.readFileSync(path.join(runs, run, f), 'utf8')) : d);
const rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8'));
const gc = rd('gauge_cells.json'), lines = rd('lines.json', []), summary = rd('summary.json', {});
const sc = score({ ...rt1, measurements: [] }, { gaugeCells: gc, lines, summary });
// deep cells: at each step's last reading, gauge cells within 50 m with water over 10 cm above their bed
const W = stepWindows({ steps: rt1.steps, ramp: Number.isFinite(Number(rt1.ramp)) ? Number(rt1.ramp) : 10 }), g = gc.gauges[0], t0 = Date.UTC(2000, 0, 1);
const near = g.cells.map((c, m) => (c.distM <= 50 ? m : -1)).filter(m => m >= 0);
const deep = W.map(w => { let k = -1; g.t.forEach((t, i) => { if ((t - t0) / 1000 <= w.t1 + 1) k = i; }); if (k < 0) return 0;
  return near.filter(m => { const z = g.wse[k]?.[m], c = g.cells[m], b = c.bed ?? c.lidar; return z != null && Number.isFinite(b) && z - b > 0.10; }).length; });
const inflow = (summary.inflow ?? []).filter(f => f.site === 'steady');
const entryPlaced = inflow.length > 0 && inflow.some(f => (f.series ?? []).some(([, q]) => q > 0));
// Revision 2 (P2 only): a step with under 5 readings in its last 10 min is judged on its last 20 min (at least 5
// readings, all within 1 mm). The reading is the median of the wet gauge cells, as rt2/score.mjs; only the range is kept.
const med = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : NaN; };
const series = g.t.map((t, k) => { const v = near.map(m => g.wse[k]?.[m]).filter(x => x != null); return { t: (t - t0) / 1000, z: v.length ? med(v) : NaN }; });
const steps = sc.levels.map((l, i) => { const e = { step: i + 1, gaugeShare: l.gaugeShare, wetCells: l.wetCells, deepCells: deep[i], steadyLevel: l.steadyLevel, steadyFlow: l.steadyFlow, rising: l.rising, driftMm: l.driftMm, samples: l.samples };
  if (l.samples < 5) { const h = series.filter(p => p.t > W[i].t1 - 1201 && p.t <= W[i].t1 + 1), zs = h.map(p => p.z);
    const d = h.length >= 5 && zs.every(Number.isFinite) ? Math.max(...zs) - Math.min(...zs) : NaN;
    Object.assign(e, { rev2: { window: '20 min', samples: h.length, driftMm: Number.isFinite(d) ? +(d * 1000).toFixed(2) : null } });
    e.steadyLevel = Number.isFinite(d) && Math.round(d * 1e6) / 1e3 <= 1 && l.rising; }
  return e; });
const top = sc.levels.reduce((a, b, i) => (b.qIn > sc.levels[a].qIn ? i : a), 0);
const why = [];
if (!entryPlaced) why.push('no inflow entry placed');
if (!(steps[top].gaugeShare >= 0.9)) why.push(`gauge section passes ${Math.round(100 * (steps[top].gaugeShare ?? 0))} % of the top inflow (90 % needed)`);
const dry = steps.filter(s => !(s.deepCells >= 1)).map(s => s.step); if (dry.length) why.push(`no gauge cell over 10 cm at step ${dry.join(', ')}`);
const uns = steps.filter(s => !(s.steadyLevel && s.steadyFlow && s.rising)).map(s => `${s.step}${s.steadyLevel ? '' : s.rev2 ? `L(20 min: ${s.rev2.samples} readings, ${s.rev2.driftMm ?? '?'} mm)` : 'L'}${s.steadyFlow ? '' : 'Q'}${s.rising ? '' : 'R'}`); if (uns.length) why.push(`not steady at step ${uns.join(', ')} (L level, Q flow, R ordering; Revision 2: 20 min where 10 min has under 5 readings)`);
const dts = g.t.slice(1).map((t, i) => (t - g.t[i]) / 1000), mdt = med(dts), maxGap = dts.length ? Math.max(...dts) : NaN;
const frames = { readings: g.t.length, medianSpacingS: mdt, maxGapS: maxGap, ok: g.t.length > 10 && maxGap <= 3 * mdt };
if (!frames.ok) why.push(`missing frames (largest gap ${maxGap} s, median ${mdt} s, ${g.t.length} readings)`);
const e = { id, project: proj, run, frames, pass: why.length === 0, why: why.join('; ') || null, setup: sc.setup, entry: inflow.map(f => f.name), steps, checked: new Date().toISOString() };
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { sites: [] }, keep = new Map(prev.sites.map(s => [s.id, s]));
keep.set(id, e);
fs.writeFileSync(OUT, JSON.stringify({ made: new Date().toISOString(), rule: 'EXP-2026-107 P3 tool check (rt3 item 5 rule + frames); tool fields only', sites: [...keep.values()] }, null, 1));
console.log(`${id} P3 tools ${e.pass ? 'PASS' : 'FAIL — ' + e.why} (run ${run}; setup ${sc.setup})`);
