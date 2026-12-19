// FloodSim/EXP-2026-144 rule item 6(b): c6/exp124/check.mjs run unchanged (its triggers, the outlet-section 5 % rule included,
// stand as written; that rule is stricter than item 6's 90 %), then item 6's new trigger: a wet cell (model max depth > 0.05 m)
// inside the polygon against the outside wall, within 1,000 m of the gauge. A cell counts as "against the wall" where a 4-neighbour
// is outside the polygon and dry there (depth 0: the wall), so a one-cell difference between this test's polygon fill and the
// app's cannot make one. Model depths only; no measured level is read or printed.
//   node check144.mjs "<project>" --run <run> --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { toUTM } from '../../../../src/geo.js';

const here = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const proj = argv[0], run = opt('run'), out = opt('out');
// EXP-2026-144 A3: a two-inflow project (Red Clay, steadyTest.inflow2) runs c8/exp143/check143.mjs (check.mjs unchanged, then its
// outlet share judged against both inflows), as EXP-2026-143 did; one inflow runs check.mjs as before
const twoIn = (() => { try { return !!JSON.parse(JSON.parse(fs.readFileSync(path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), proj, 'project.json'), 'utf8')).inputs.steadyTest).inflow2; } catch { return false; } })();
const r = twoIn ? spawnSync(process.execPath, [path.resolve(here, '..', 'exp143', 'check143.mjs'), proj, '--run', run, '--out', out], { encoding: 'utf8' })
  : spawnSync(process.execPath, [path.resolve(here, '..', '..', 'c6', 'exp124', 'check.mjs'), proj, '--run', run, '--out', out, '--stage', 'p3'], { encoding: 'utf8' });
process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? '');
const f = path.join(out, 'p3-tools.json'); if (!fs.existsSync(f)) { console.log('check144: check.mjs wrote no p3-tools.json'); process.exit(r.status || 1); }
const t = JSON.parse(fs.readFileSync(f, 'utf8'));
const dir = path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), proj), rd = path.join(dir, 'runs', run);
const project = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')), summary = JSON.parse(fs.readFileSync(path.join(rd, 'summary.json'), 'utf8'));
const st = JSON.parse(project.inputs.steadyTest), zone = (summary.grid?.epsg ?? 0) - 32600;
const added = [];
if (project.inputs.polyEdge !== 'wall') added.push('the project does not have polyEdge "wall"');
if (summary.solver?.polyEdge !== 'wall') added.push('summary.json does not record solver.polyEdge "wall" (the walls were not applied)');
// EXP-2026-144 A3: a held side must have been applied (summary solver.heldSide, with cells)
if (project.inputs.heldSide && !(summary.solver?.heldSide === project.inputs.heldSide && summary.solver?.heldSideCells > 0)) added.push(`heldSide ${project.inputs.heldSide} not applied (summary.json solver.heldSide ${summary.solver?.heldSide ?? 'none'}, cells ${summary.solver?.heldSideCells ?? 0})`);
// the max depth grid (ESRI ASCII, row 0 north)
const asc = fs.readFileSync(path.join(rd, 'max_depth.asc'), 'utf8').split(/\s+/), h = {}; let p = 0;
while (/^[a-z]/i.test(asc[p])) { h[asc[p].toLowerCase()] = +asc[p + 1]; p += 2; }
const nx = h.ncols, ny = h.nrows, c = h.cellsize, x0 = h.xllcorner, ytop = h.yllcorner + ny * c, nod = h.nodata_value;
const dep = (i, j) => { const v = +asc[p + j * nx + i]; return v === nod || !Number.isFinite(v) ? 0 : v; };
const ring = project.poly.map(([lo, la]) => toUTM(lo, la, zone)), [gx, gy] = toUTM(st.gauge.lon, st.gauge.lat, zone), R = 1000;
const i0 = Math.max(0, Math.floor((gx - R - x0) / c) - 1), i1 = Math.min(nx - 1, Math.ceil((gx + R - x0) / c) + 1), j0 = Math.max(0, Math.floor((ytop - gy - R) / c) - 1), j1 = Math.min(ny - 1, Math.ceil((ytop - gy + R) / c) + 1);
const W = i1 - i0 + 1, H = j1 - j0 + 1, inside = new Uint8Array(W * H);
for (let j = 0; j < H; j++) { const y = ytop - (j0 + j + 0.5) * c, xs = [];   // scanline fill of the ring at cell centres
  for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) { const [xa, ya] = ring[k], [xb, yb] = ring[m]; if ((ya > y) !== (yb > y)) xs.push(xa + (y - ya) * (xb - xa) / (yb - ya)); }
  xs.sort((a, b) => a - b);
  for (let q = 0; q + 1 < xs.length; q += 2) { const a = Math.ceil((xs[q] - x0) / c - 0.5) - i0, b = Math.floor((xs[q + 1] - x0) / c - 0.5) - i0; for (let i = Math.max(0, a); i <= Math.min(W - 1, b); i++) inside[j * W + i] = 1; } }
const hits = [];
for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
  if (!inside[j * W + i]) continue; const I = i0 + i, Jr = j0 + j, d = dep(I, Jr); if (!(d > 0.05)) continue;
  const x = x0 + (I + 0.5) * c, y = ytop - (Jr + 0.5) * c; if (Math.hypot(x - gx, y - gy) > R) continue;
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inside[(j + b) * W + i + a] && dep(I + a, Jr + b) === 0)) hits.push({ x: Math.round(x), y: Math.round(y), distM: Math.round(Math.hypot(x - gx, y - gy)) });
}
if (hits.length) added.push(`${hits.length} wet cell(s) (> 0.05 m) against the outside wall within ${R} m of the gauge (nearest ${Math.min(...hits.map(q => q.distM))} m)`);
t.exp144 = { rule: 'EXP-2026-144 item 6(b)', polyEdge: summary.solver?.polyEdge ?? null, polyWallCells: summary.solver?.polyWallCells ?? null, sides: summary.solver?.sides ?? null, wallContactNearGauge: hits.length, wallContactAt: hits.slice(0, 50) };
t.notScored = [...(t.notScored ?? []), ...added];
fs.writeFileSync(f, JSON.stringify(t, null, 1));
console.log(`check144: polyEdge ${t.exp144.polyEdge} (${t.exp144.polyWallCells} wall cells), sides ${t.exp144.sides}; wet cells against the wall within ${R} m of the gauge: ${hits.length}; outlet share by step: ${(t.steps ?? []).map(s => `step ${s.step} ${(100 * s.qOutlet / s.qIn).toFixed(1)} %`).join(', ')}; not-scored triggers: ${t.notScored.length ? t.notScored.join('; ') : 'none'}`);
