// RT-2 setup diagnosis (no level read): for a filed run, the inputs a picture of the setup needs: 3DEP ground at 4 m over
// the run's extent (cached in ../.cache), the NLDI main stem (as build.mjs), the inflow point, the gauge and outlet
// sections, and the run's books and control-line flows. Writes <out>/<id>.dem.f32 and <out>/<id>.json; diag-setup.py
// draws it with the run's max_depth mask (wet extent only).
//   node benchmarks/rating/rt2/diag-setup.mjs <id> <outdir>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { fetchDEM } from '../../../src/ingest.js';
import { toUTM } from '../../../src/geo.js';
import { mainStem } from './crossings.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), CACHE = path.join(here, '..', '.cache');
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const [id, out] = process.argv.slice(2), p = `RT-2 ${id} A`, dir = path.join(projectsDir, p);
const rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8')), proj = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8'));
const run = fs.readdirSync(path.join(dir, 'runs')).filter(d => /^2/.test(d)).sort().at(-1), R = path.join(dir, 'runs', run);
const S = JSON.parse(fs.readFileSync(path.join(R, 'summary.json'), 'utf8'));
const hdr = Object.fromEntries(fs.readFileSync(path.join(R, 'grids', 'max_depth.hdr'), 'utf8').trim().split(/\r?\n/).map(l => l.trim().split(/\s+/)));
const nx = +hdr.ncols, ny = +hdr.nrows, cs = +hdr.cellsize, x0 = +hdr.xllcorner, y0 = +hdr.yllcorner, x1 = x0 + nx * cs, y1 = y0 + ny * cs;
const zone = rt1.zone, epsg = S.grid.epsg, dx = 4;
const grid = { x0, y1, dx, epsg, nx: Math.ceil((x1 - x0) / dx), ny: Math.ceil((y1 - y0) / dx) };
const key = path.join(CACHE, createHash('sha256').update(`diag dem ${epsg} ${x0},${y0},${grid.nx},${grid.ny},${dx}`).digest('hex') + '.f32');
let z; if (fs.existsSync(key)) z = new Float32Array(fs.readFileSync(key).buffer.slice(0)); else { z = (await fetchDEM(grid, (u, i) => fetch(u, i))).z; fs.writeFileSync(key, Buffer.from(z.buffer)); }
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, `${id}.dem.f32`), Buffer.from(z.buffer));
const st = JSON.parse(proj.inputs.steadyTest), u = (ll) => toUTM(ll[0], ll[1], zone);
const stem = (await mainStem(rt1.gauge, zone, 4, 30)).filter(q => q.s >= -rt1.upM - 500 && q.s <= rt1.downM + 500).map(q => [q.x, q.y, q.s]);
const lines = JSON.parse(fs.readFileSync(path.join(R, 'lines.json'), 'utf8')).map(l => ({ name: l.name, faces: l.faces, volume: l.volume, plus: l.plus, minus: l.minus }));
const an = JSON.parse(fs.readFileSync(path.join(dir, 'analysis.geojson'), 'utf8')).features.map(f => ({ name: f.properties.name, xy: f.geometry.coordinates.map(u) }));
fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ id, name: rt1.name, run, depth: path.join(R, 'grids', 'max_depth.f32'), depthGrid: { nx, ny, cs, x0, y0 },
  dem: { nx: grid.nx, ny: grid.ny, dx, x0, y1 }, inflow: u(st.inflow), gauge: u([st.gauge.lon, st.gauge.lat]), entrySide: rt1.entrySide, upM: rt1.upM, downM: rt1.downM,
  boxUTM: [u([rt1.box[0], rt1.box[1]]), u([rt1.box[2], rt1.box[3]])], ring: (proj.poly ?? []).map(u), stem, sections: an, lines, books: S.books, sides: S.solver?.sides, inflowQ: st.steps, fill: st.fill }));
console.log(`${id}: run ${run}; books in ${S.books.inflow.toFixed(0)} out ${S.books.outflow.toFixed(0)} stored ${S.books.stored.toFixed(0)} initial ${S.books.initial.toFixed(0)}; lines ${lines.map(l => `${l.name} ${l.volume.toFixed(0)} m³`).join(', ')}`);
