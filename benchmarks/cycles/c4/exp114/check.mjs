// EXP-2026-114 tool check of one filed run; no observed level is read or compared. Writes <out>/<site>.json: rt2/score.mjs with
// the measurements left out (as rt3/p2.mjs), so `levels` holds q, z, spread and the steady fields per step, plus `books`
// and `edge`. edge: cells of the domain ring's rim (in the ring, a 4-neighbour outside it or the grid) whose maximum depth
// passed 5 cm. "inflow" is within 150 m of the river entry, "outlet" within 350 m of the outlet section's middle (it
// stands 200 m above the open downstream end); "side" is the rest: water that reached a side of the corridor and drains there.
//   node check.mjs "<project>" --run <run folder> --out <folder>
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { score } from '../../../rating/rt2/score.mjs';
import { toUTM } from '../../../../src/geo.js';
const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const dir = path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), argv[0]), run = opt('run'), rd = path.join(dir, 'runs', run);
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), rt1 = J(path.join(dir, 'rt1.json')), project = J(path.join(dir, 'project.json')), summary = J(path.join(rd, 'summary.json'));
const sc = score({ ...rt1, measurements: [] }, { gaugeCells: J(path.join(rd, 'gauge_cells.json')), lines: J(path.join(rd, 'lines.json')), summary });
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
const out = { experiment: 'EXP-2026-114', run, project: argv[0], site: rt1.site.id, commit: summary.commit, steady: sc.steady, setup: sc.setup, gaugeCellsWithin50m: sc.gaugeCellsWithin50m, stepsAsked: rt1.steps, levels: sc.levels,
  settle: summary.steadyFill?.settle, books: { ...B, gapM3: gap, gapShareOfInflow: gap / (B.initial + B.inflow), surfaceRel: rel, within03pct: Math.abs(gap / (B.initial + B.inflow)) <= 0.003 && Math.abs(rel) <= 0.003 },
  edge, planEdgeLowCount: rt1.edgeLow?.length ?? null, buildings: summary.books ? J(path.join(rd, 'buildings.json')).length ?? null : null, wallClockS: summary.results.wallClockS, simulatedS: summary.results.simulatedS };
fs.mkdirSync(opt('out'), { recursive: true }); fs.writeFileSync(path.join(opt('out'), rt1.site.id + '.json'), JSON.stringify(out, null, 1));
console.log(`${rt1.site.id}: ${sc.steady}; setup ${sc.setup}; book gap ${(100 * out.books.gapShareOfInflow).toFixed(5)} % of water in, surface rel ${rel?.toExponential(1)}; rim cells wet > 5 cm: inflow ${edge.inflow}, outlet ${edge.outlet}, side ${edge.side} (deepest ${edge.sideMaxDepthM.toFixed(2)} m, nearest gauge ${edge.sideNearestGaugeM} m)`);
console.log(sc.levels.map(l => `  q in ${l.qIn}: gauge ${l.qGauge}, outlet ${l.qOutlet}, gaugeShare ${l.gaugeShare}, steady ${l.steady}, drift ${l.driftMm} mm, samples ${l.samples}, wet cells ${l.wetCells}`).join('\n'));
