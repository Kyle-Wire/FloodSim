// EXP-2026-143 post hoc diagnostic (model output only; no measured level is read): where the water left the box. Exports the
// filed run's max_depth.asc downsampled to 10 m (max of each 5 x 5 block, cm, uint16) plus the project ring/box and the
// inflow/outlet setup, for a picture. Run on THE-COW: node export.mjs "<project>" <run>
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), [proj, run] = process.argv.slice(2);
const dir = path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), proj), rd = path.join(dir, 'runs', run);
const asc = fs.readFileSync(path.join(rd, 'max_depth.asc'), 'utf8').split(/\s+/), h = {}; let p = 0;
while (/^[a-z]/i.test(asc[p])) { h[asc[p].toLowerCase()] = +asc[p + 1]; p += 2; }
const nx = h.ncols, ny = h.nrows, B = 5, mx = Math.ceil(nx / B), my = Math.ceil(ny / B), out = new Uint16Array(mx * my);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = +asc[p + j * nx + i]; if (d > 0) { const k = Math.floor(j / B) * mx + Math.floor(i / B), v = Math.min(65535, Math.round(d * 100)); if (v > out[k]) out[k] = v; } }
const project = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')), summary = JSON.parse(fs.readFileSync(path.join(rd, 'summary.json'), 'utf8'));
fs.writeFileSync(path.join(here, 'maxdepth10.u16'), Buffer.from(out.buffer));
fs.writeFileSync(path.join(here, 'maxdepth10.json'), JSON.stringify({ note: 'model max depth, cm, max of 5x5 blocks of the 2 m grid; no measured level', nx: mx, ny: my, cell: h.cellsize * B, xll: h.xllcorner, yll: h.yllcorner, rows: ny, epsg: summary.grid?.epsg,
  poly: project.poly, box: project.area, steadyTest: JSON.parse(project.inputs.steadyTest), outSide: project.inputs.outSide, outStage: project.inputs.outStage }));
console.log(`wrote ${mx} x ${my} at ${h.cellsize * B} m`);
