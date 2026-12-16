// FloodSim/EXP-2026-124: c5/exp122/check.mjs copied with ONE change, registered in EXP-2026-123 before this run: the missing-frames
// trigger is ../frames.mjs framesRule (R1 read windows + R2 recorder health) in place of the whole-run "largest gap <= 3 x median".
// Gap places go to <out>/frames-gaps.json. Everything else (P2 rule, outlet 5 %, rises-with-flow, gauge walled) is unchanged.
// EXP-2026-122: exp121/check.mjs copied; the run rises (low step first), so Revision 4's falls rule is replaced by "level must rise
// with flow": the level at each higher step must be above the level at the step below it (model levels only, no measurement).
// EXP-2026-121: exp120/check.mjs copied; at P3 a fail of the P2 rule is a not-scored trigger (EXP-121 has no separate P2).
// FloodSim/EXP-2026-122 tool check of one filed run (P2 dry run or P3 scoring run). No observed level is read or compared,
// and no level is printed. It joins three earlier checks, unchanged in substance:
//  - c4/exp114/check.mjs: rt2/score.mjs with the measurements left out, the water books, and wet rim cells (edge);
//  - rt3/p2.mjs (via c3/exp107/p3tools.mjs): the P2 pass rule (entry placed, gauge section >= 90 % of the top inflow, a gauge
//    cell over 10 cm at every step, every step steady; Revision 2's 20 min window at P2 only) and the missing-frames test;
//  - EXP-2026-120's not-scored triggers that show in run fields: a step whose outlet-section flow differs from its inflow by
//    more than 5 % (EXP-114 lesson), missing frames, the gauge dropped or walled (no gauge_cells.json / no used cell within 50 m).
//    The log triggers (Land cover unavailable, 429s) are grepped by exp120.sh from the raw app and server logs.
// Writes <out>/<stage>-tools.json (tool fields only). For P3 it also writes <out>/levels.json (rt2/score.mjs levels per step,
// model levels included, for the independent verifier; not printed).
//   node check.mjs "<project>" --run <run folder> --out <folder> --stage p2|p3
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { score } from '../../../rating/rt2/score.mjs';
import { stepWindows } from '../../../../src/steady.js';
import { toUTM } from '../../../../src/geo.js';
import { framesRule } from '../frames.mjs';
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const stage = opt('stage'), outDir = opt('out'), run = opt('run');
const dir = path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), argv[0]), rd = path.join(dir, 'runs', run);
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), rt1 = J(path.join(dir, 'rt1.json')), project = J(path.join(dir, 'project.json')), summary = J(path.join(rd, 'summary.json'));
const gcFile = path.join(rd, 'gauge_cells.json'), hasGC = fs.existsSync(gcFile);
fs.mkdirSync(outDir, { recursive: true });
const triggers = [];
if (!hasGC) {
  triggers.push('gauge dropped by the app (no gauge_cells.json: gauge cell a wall, outside the ring or off the grid)');
  const out = { experiment: 'FloodSim/EXP-2026-124', stage, run, project: argv[0], site: rt1.site.id, gaugeCellsFile: false, notScored: triggers, p2: stage === 'p2' ? { pass: false, why: triggers[0] } : undefined };
  fs.writeFileSync(path.join(outDir, `${stage}-tools.json`), JSON.stringify(out, null, 1)); console.log(`${rt1.site.id} ${stage}: NOT SCORABLE: ${triggers[0]}`); process.exit(0);
}
const gc = J(gcFile), lines = fs.existsSync(path.join(rd, 'lines.json')) ? J(path.join(rd, 'lines.json')) : [];
const sc = score({ ...rt1, measurements: [] }, { gaugeCells: gc, lines, summary });
// ---- edge (c4/exp114/check.mjs, unchanged)
const asc = fs.readFileSync(path.join(rd, 'max_depth.asc'), 'utf8').split(/\s+/), h = {}; let p = 0;
while (/^[a-z]/i.test(asc[p])) { h[asc[p].toLowerCase()] = +asc[p + 1]; p += 2; }
const nx = h.ncols, ny = h.nrows, dx = h.cellsize, zone = summary.grid.epsg % 100, y1 = h.yllcorner + ny * dx, ring = project.poly.map(q => toUTM(q[0], q[1], zone));
const cell = (k) => [h.xllcorner + (k % nx + 0.5) * dx, y1 - (Math.floor(k / nx) + 0.5) * dx], inside = new Uint8Array(nx * ny);
for (let j = 0; j < ny; j++) { const y = y1 - (j + 0.5) * dx, xs = [];
  for (let i = 0, q = ring.length - 1; i < ring.length; q = i++) { const [xi, yi] = ring[i], [xq, yq] = ring[q]; if ((yi > y) !== (yq > y)) xs.push((xq - xi) * (y - yi) / (yq - yi) + xi); }
  xs.sort((a, b) => a - b); for (let m = 0; m + 1 < xs.length; m += 2) for (let i = Math.max(0, Math.ceil((xs[m] - h.xllcorner) / dx - 0.5)); i < nx && h.xllcorner + (i + 0.5) * dx < xs[m + 1]; i++) inside[j * nx + i] = 1; }
const inflow = toUTM(...rt1.inflowAt, zone), os = rt1.sections.outlet.map(q => toUTM(q[0], q[1], zone)), om = [(os[0][0] + os[1][0]) / 2, (os[0][1] + os[1][1]) / 2], gXY = toUTM(...rt1.gauge, zone);
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), edge = { rimCells: 0, wetOver: 0.05, inflow: 0, outlet: 0, side: 0, sideMaxDepthM: 0, sideNearestGaugeM: null, sideDeepest: null };
for (let k = 0; k < nx * ny; k++) { if (!inside[k]) continue; const i = k % nx;
  if (!(i === 0 || i === nx - 1 || k < nx || k >= nx * (ny - 1) || !inside[k - 1] || !inside[k + 1] || !inside[k - nx] || !inside[k + nx])) continue;
  edge.rimCells++; const d = +asc[p + k]; if (!(d > 0.05)) continue; const c = cell(k), where = D(c, inflow) < 150 ? 'inflow' : D(c, om) < 350 ? 'outlet' : 'side'; edge[where]++;
  if (where === 'side') { const g = Math.round(D(c, gXY)); if (edge.sideNearestGaugeM === null || g < edge.sideNearestGaugeM) edge.sideNearestGaugeM = g; if (d > edge.sideMaxDepthM) { edge.sideMaxDepthM = d; edge.sideDeepest = c.map(Math.round); } } }
const B = summary.books, gap = B.initial + B.inflow + B.rain - B.outflow - B.infil - B.stored, rel = summary.validation?.mass?.surface;
const books = { ...B, gapM3: gap, gapShareOfInflow: gap / (B.initial + B.inflow), surfaceRel: rel, within03pct: Math.abs(gap / (B.initial + B.inflow)) <= 0.003 && Math.abs(rel) <= 0.003, outflowShareOfWaterIn: B.outflow / (B.initial + B.inflow) };
// ---- P2 rule + frames (rt3/p2.mjs as c3/exp107/p3tools.mjs)
const W = stepWindows({ steps: rt1.steps, ramp: Number.isFinite(Number(rt1.ramp)) ? Number(rt1.ramp) : 10 }), g = gc.gauges[0], t0 = Date.UTC(2000, 0, 1);
const near = g.cells.map((c, m) => (c.distM <= 50 ? m : -1)).filter(m => m >= 0), usedNear = g.cells.filter(c => c.distM <= 50 && c.used !== false).length;
const deep = W.map(w => { let k = -1; g.t.forEach((t, i) => { if ((t - t0) / 1000 <= w.t1 + 1) k = i; }); if (k < 0) return 0;
  return near.filter(m => { const z = g.wse[k]?.[m], c = g.cells[m], b = c.bed ?? c.lidar; return z != null && Number.isFinite(b) && z - b > 0.10; }).length; });
const inf = (summary.inflow ?? []).filter(f => f.site === 'steady'), entryPlaced = inf.length > 0 && inf.some(f => (f.series ?? []).some(([, q]) => q > 0));
const med = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : NaN; };
const series = g.t.map((t, k) => { const v = near.map(m => g.wse[k]?.[m]).filter(x => x != null); return { t: (t - t0) / 1000, z: v.length ? med(v) : NaN }; });
const steps = sc.levels.map((l, i) => { const e = { step: i + 1, qIn: l.qIn, qGauge: l.qGauge, qOutlet: l.qOutlet, outletShareOfInflow: +(l.qOutlet / l.qIn).toFixed(4), gaugeShare: l.gaugeShare,
    wetCells: l.wetCells, deepCells: deep[i], steady: l.steady, steadyLevel: l.steadyLevel, steadyFlow: l.steadyFlow, rising: l.rising, driftMm: l.driftMm, samples: l.samples };
  if (stage === 'p2' && l.samples < 5) { const hh = series.filter(q => q.t > W[i].t1 - 1201 && q.t <= W[i].t1 + 1), zs = hh.map(q => q.z);
    const d = hh.length >= 5 && zs.every(Number.isFinite) ? Math.max(...zs) - Math.min(...zs) : NaN;
    e.rev2 = { window: '20 min', samples: hh.length, driftMm: Number.isFinite(d) ? +(d * 1000).toFixed(2) : null }; e.steadyLevel = Number.isFinite(d) && Math.round(d * 1e6) / 1e3 <= 1 && l.rising; }
  return e; });
const top = steps.reduce((a, b, i) => (b.qIn > steps[a].qIn ? i : a), 0), why = [];
if (!entryPlaced) why.push('no inflow entry placed');
if (!(steps[top].gaugeShare >= 0.9)) why.push(`gauge section passes ${Math.round(100 * (steps[top].gaugeShare ?? 0))} % of the top inflow (90 % needed)`);
const dry = steps.filter(s => !(s.deepCells >= 1)).map(s => s.step); if (dry.length) why.push(`no gauge cell over 10 cm at step ${dry.join(', ')}`);
const uns = steps.filter(s => !(s.steadyLevel && s.steadyFlow && s.rising)).map(s => `${s.step}${s.steadyLevel ? '' : 'L'}${s.steadyFlow ? '' : 'Q'}${s.rising ? '' : 'R'}`); if (uns.length) why.push(`not steady at step ${uns.join(', ')}`);
// the first interval (t = 0 to the first sampled frame, 300 s on EXP-114's 03202750 run) is the start-up, not a missing frame:
// it is recorded but not judged (EXP-120 change to p3tools.mjs, made on that EXP-114 run before any EXP-120 run)
const dAll = g.t.slice(1).map((t, i) => (t - g.t[i]) / 1000), dts = dAll.slice(1), mdt = med(dts), maxGap = dts.length ? Math.max(...dts) : NaN;
const FR = framesRule(g.t.map(t => (t - t0) / 1000), W);
fs.writeFileSync(path.join(outDir, 'frames-gaps.json'), JSON.stringify({ experiment: 'FloodSim/EXP-2026-124', ...FR }, null, 1));
const frames = { rule: 'EXP-2026-123', readings: g.t.length, firstIntervalS: dAll[0] ?? null, medianSpacingS: mdt, maxGapS: maxGap, ok: FR.ok, gapsOver3x: FR.gaps.length, gapsInReadWindows: FR.gaps.filter(x => x.inReadWindow).length };
if (!frames.ok) why.push(`missing frames (EXP-123 rule: ${FR.why.join('; ')})`);
// ---- EXP-120 not-scored triggers from run fields
for (const s of steps) if (!(Math.abs(1 - s.outletShareOfInflow) <= 0.05)) triggers.push(`step ${s.step} (${s.qIn} m3/s): outlet section passes ${(100 * s.outletShareOfInflow).toFixed(1)} % of the inflow (5 % allowed)`);
if (!frames.ok) triggers.push(why.at(-1));
if (stage === 'p3' && why.length) triggers.push('P2 rule on this run: ' + why.join('; '));
{ const up = [...sc.levels].sort((p, q) => p.qIn - q.qIn); for (let i = 1; i < up.length; i++) if (!(up[i].z > up[i - 1].z)) triggers.push(`level does not rise with flow from ${up[i - 1].qIn} to ${up[i].qIn} m3/s (EXP-122 rule in place of Revision 4's falls rule)`); }
if (!(usedNear > 0)) triggers.push('no used gauge cell within 50 m (gauge cell a wall or dry ground)');
const out = { experiment: 'FloodSim/EXP-2026-124', stage, run, project: argv[0], site: rt1.site.id, commit: summary.commit, gaugeCellsFile: true, gaugeCellsWithin50m: sc.gaugeCellsWithin50m, usedGaugeCellsWithin50m: usedNear,
  steady: sc.steady, setup: sc.setup, entry: inf.map(f => f.name), steps, frames, books, edge, planEdgeLowCount: rt1.edgeLow?.length ?? null,
  p2: stage === 'p2' ? { pass: why.length === 0, why: why.join('; ') || null, rule: 'rt3/REGISTRATION.md item 5 + Revision 2' } : undefined, p2RuleOnThisRun: stage === 'p3' ? { pass: why.length === 0, why: why.join('; ') || null } : undefined,
  notScored: triggers, wallClockS: summary.results?.wallClockS, simulatedS: summary.results?.simulatedS };
fs.writeFileSync(path.join(outDir, `${stage}-tools.json`), JSON.stringify(out, null, 1));
if (stage === 'p3') fs.writeFileSync(path.join(outDir, 'levels.json'), JSON.stringify({ experiment: 'FloodSim/EXP-2026-124', run, note: 'rt2/score.mjs levels per step, measurements left out; model levels for the independent verifier (not compared here)', steady: sc.steady, setup: sc.setup, levels: sc.levels }, null, 1));
console.log(`${rt1.site.id} ${stage}: ${sc.steady}; setup ${sc.setup}; ${stage === 'p2' ? `P2 ${why.length ? 'FAIL: ' + why.join('; ') : 'PASS'}; ` : ''}books gap ${(100 * books.gapShareOfInflow).toFixed(5)} % of water in; frames ${frames.ok ? 'ok' : 'MISSING'} (${frames.readings} readings); rim wet > 5 cm: inflow ${edge.inflow}, outlet ${edge.outlet}, side ${edge.side}; not-scored triggers: ${triggers.length ? triggers.join('; ') : 'none'}`);
for (const s of steps) console.log(`  step ${s.step}: q in ${s.qIn} m3/s, outlet ${s.qOutlet} (${(100 * s.outletShareOfInflow).toFixed(1)} %), gaugeShare ${s.gaugeShare}, steady ${s.steadyLevel && s.steadyFlow && s.rising}, deep cells ${s.deepCells}, samples ${s.samples}`);
