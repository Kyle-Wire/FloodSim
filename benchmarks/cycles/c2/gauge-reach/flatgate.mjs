// P6 step 0: share of NHD-stem stations within 300 m of each gauge that the G5 flatOnly gate (sectionCarve flatTol 0.05)
// calls hydro-flattened, on cached 1 m 3DEP lidar, with the stem's BED-3 bankfull size at the gauge's drainage area.
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { toUTM, fromUTM } from '../../../../src/geo.js'; import { sectionCarve, bed3Bankfull } from '../../../../src/bathymetry.js'; import { loadBed3 } from '../../../../src/bed3.js';
await loadBed3();
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..', '..', '..'), P = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const SITES = (process.env.C2_PROBE || '04276842 010965852 05063398 03202750 03431060 0242354750 01452000 10265150').split(/\s+/), TOL = +(process.env.FLAT_TOL || 0.05), HALF = +(process.env.HALF_M || 300);
const tiles = [];
for (const f of fs.readdirSync(path.join(root, '.cache')).filter(f => f.endsWith('.json'))) {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(root, '.cache', f), 'utf8')); } catch { continue; }
  if (!/3DEPElevation.*exportImage/.test(m.url || '')) continue; const q = new URL(m.url).searchParams, [x0, y0, x1, y1] = q.get('bbox').split(',').map(Number), [nx, ny] = q.get('size').split(',').map(Number), sr = +q.get('bboxSR');
  if (sr > 32600 && sr < 32661) tiles.push({ zone: sr - 32600, x0, y0, x1, y1, nx, ny, dx: (x1 - x0) / nx, file: path.join(root, '.cache', f.slice(0, -5)) });
}
tiles.sort((a, b) => a.dx - b.dx); const td = new Map();
const lidar = (zone, x, y) => { for (const t of tiles) { if (t.zone !== zone || x < t.x0 || x >= t.x1 || y <= t.y0 || y > t.y1) continue; let d = td.get(t.file); if (!d) { const b = fs.readFileSync(t.file); if (b.length < t.nx * t.ny * 4) continue; d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + t.nx * t.ny * 4)); td.set(t.file, d); } const v = d[Math.floor((t.y1 - y) / t.dx) * t.nx + Math.floor((x - t.x0) / t.dx)]; if (Number.isFinite(v) && v > -1000) return v; } return NaN; };
const out = [];
for (const site of SITES) {
  const dir = path.join(P, `C2 ${site} G3`), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8')), sd = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).inputs.steadyTest), zone = rt1.zone;
  const stem = sd.bedStem.map(([a, b]) => toUTM(a, b, zone)), cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]));
  let gch = 0, bd = Infinity; const [gx, gy] = rt1.gaugeXY;
  for (let i = 0; i + 1 < stem.length; i++) { const [ax, ay] = stem[i], [bx, by] = stem[i + 1], vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, u = Math.max(0, Math.min(1, ((gx - ax) * vx + (gy - ay) * vy) / l)), d = Math.hypot(gx - ax - u * vx, gy - ay - u * vy); if (d < bd) { bd = d; gch = cum[i] + u * (cum[i + 1] - cum[i]); } }
  const at = ch => { let i = 0; while (i + 2 < cum.length && cum[i + 1] < ch) i++; const u = (ch - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [stem[i][0] + u * (stem[i + 1][0] - stem[i][0]), stem[i][1] + u * (stem[i + 1][1] - stem[i][1])]; };
  const seg = []; for (let c = Math.max(0, gch - HALF); c <= Math.min(cum.at(-1), gch + HALF); c += 5) seg.push(at(c));
  const [lon, lat] = fromUTM(gx, gy, zone), A = rt1.areaKm2, bf = bed3Bankfull(A, sd.q2PerKm2 * A, lat, lon, lidar(zone, gx, gy));
  const pad = Math.ceil(2 * bf.W + 20), xs = seg.map(p => p[0]), ys = seg.map(p => p[1]), x0 = Math.floor(Math.min(...xs) - pad), y1 = Math.ceil(Math.max(...ys) + pad), nx = Math.ceil(Math.max(...xs) + pad) - x0, ny = y1 - Math.floor(Math.min(...ys) - pad);
  const z = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = lidar(zone, x0 + i + 0.5, y1 - j - 0.5);
  const pts = seg.map(([x, y]) => [x - x0 - 0.5, y1 - y - 0.5]);
  const r = sectionCarve(z, nx, ny, 1, [{ pts, Wp: pts.map(() => bf.W), Dp: pts.map(() => bf.D) }], { minW: 2, flatTol: TOL });
  const L = r.lines[0] ?? {}; out.push({ site, W: +bf.W.toFixed(1), D: +bf.D.toFixed(2), sections: L.sections ?? 0, flat: L.flat ?? 0, share: L.sections ? +(L.flat / L.sections).toFixed(2) : null });
}
fs.writeFileSync(path.join(here, `flatgate-${TOL}.json`), JSON.stringify(out, null, 1)); console.table(out);
