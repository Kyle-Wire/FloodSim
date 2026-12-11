// Companion to reach.mjs: the creek along the NHD stem ±400 m around each gauge (G3 run): lowest lidar ground and the
// model's top-step water surface every 10 m, and where the lowest ground first reaches the lowest measured stage.
// If the model reads the measured top stage there, the gauge point (NWIS lat/lon) may sit off its true place along the creek.
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { toUTM } from '../../../../src/geo.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..', '..', '..'), P = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const R = JSON.parse(fs.readFileSync(path.join(here, 'reach.json'), 'utf8'));
const tiles = [];
for (const f of fs.readdirSync(path.join(root, '.cache')).filter(f => f.endsWith('.json'))) {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(root, '.cache', f), 'utf8')); } catch { continue; }
  if (!/3DEPElevation.*exportImage/.test(m.url || '')) continue; const q = new URL(m.url).searchParams, [x0, y0, x1, y1] = q.get('bbox').split(',').map(Number), [nx, ny] = q.get('size').split(',').map(Number), sr = +q.get('bboxSR');
  if (sr > 32600 && sr < 32661) tiles.push({ zone: sr - 32600, x0, y0, x1, y1, nx, ny, dx: (x1 - x0) / nx, file: path.join(root, '.cache', f.slice(0, -5)) });
}
tiles.sort((a, b) => a.dx - b.dx); const td = new Map();
const lidar = (zone, x, y) => { for (const t of tiles) { if (t.zone !== zone || x < t.x0 || x >= t.x1 || y <= t.y0 || y > t.y1) continue; let d = td.get(t.file); if (!d) { const b = fs.readFileSync(t.file); if (b.length < t.nx * t.ny * 4) continue; d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + t.nx * t.ny * 4)); td.set(t.file, d); } const v = d[Math.floor((t.y1 - y) / t.dx) * t.nx + Math.floor((x - t.x0) / t.dx)]; if (Number.isFinite(v) && v > -1000) return v; } return null; };
const grid = (d, n) => { const h = Object.fromEntries(fs.readFileSync(path.join(d, n + '.hdr'), 'utf8').trim().split(/\r?\n/).map(l => l.trim().split(/\s+/))), b = fs.readFileSync(path.join(d, n + '.f32')); return { nx: +h.ncols, ny: +h.nrows, x0: +h.xllcorner, y0: +h.yllcorner, dx: +h.cellsize, z: new Float32Array(b.buffer, b.byteOffset, b.length / 4) }; };
const cell = (g, x, y) => { const i = Math.floor((x - g.x0) / g.dx), j = g.ny - 1 - Math.floor((y - g.y0) / g.dx); if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return null; const v = g.z[j * g.nx + i]; return Number.isFinite(v) && v > -1000 ? v : null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const out = [];
for (const s of R.sites) {
  const dir = path.join(P, `C2 ${s.site} G3`), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8')), sd = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).inputs.steadyTest), zone = rt1.zone;
  const g = path.join(dir, 'runs', s.run, 'grids'), wse = grid(g, 'max_wse'), dep = grid(g, 'max_depth');
  const stem = sd.bedStem.map(([a, b]) => toUTM(a, b, zone)), cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]));
  const at = ch => { ch = Math.max(0, Math.min(cum.at(-1), ch)); let i = 0; while (i + 2 < cum.length && cum[i + 1] < ch) i++; const u = (ch - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [stem[i][0] + u * (stem[i + 1][0] - stem[i][0]), stem[i][1] + u * (stem[i + 1][1] - stem[i][1])]; };
  let gch = 0, bd = Infinity; for (let i = 0; i + 1 < stem.length; i++) { const [ax, ay] = stem[i], [bx, by] = stem[i + 1], vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, u = Math.max(0, Math.min(1, ((rt1.gaugeXY[0] - ax) * vx + (rt1.gaugeXY[1] - ay) * vy) / l)), d = Math.hypot(rt1.gaugeXY[0] - ax - u * vx, rt1.gaugeXY[1] - ay - u * vy); if (d < bd) { bd = d; gch = cum[i] + u * (cum[i + 1] - cum[i]); } }
  const Rr = Math.max(15, rt1.bankfull.W), low = s.bed.lowestMeasuredStage, top = rt1.hTop, prof = [];
  for (let d = -400; d <= 400; d += 10) { const [x, y] = at(gch + d); let gmin = Infinity; const ws = []; for (let a = -Rr; a <= Rr; a += 1) for (let b = -Rr; b <= Rr; b += 1) { if (a * a + b * b > Rr * Rr) continue; const l = lidar(zone, x + a, y + b); if (l != null && l < gmin) gmin = l; const dd = cell(dep, x + a, y + b); if (dd > 0.05) { const w = cell(wse, x + a, y + b); if (w != null) ws.push(w); } } prof.push({ d, groundMin: Number.isFinite(gmin) ? +gmin.toFixed(2) : null, wseTop: ws.length ? +med(ws).toFixed(2) : null }); }
  const atG = prof.find(p => p.d === 0), cand = prof.filter(p => p.groundMin != null && p.groundMin <= low + 0.05).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
  out.push({ site: s.site, state: s.state, high: s.high, errorG3: s.errorG3, gaugeOffStemM: +bd.toFixed(0), lowestMeasuredStage: low, measuredTop: +top.toFixed(2), atGauge: atG, firstMatch: cand ? { d: cand.d, groundMin: cand.groundMin, wseTop: cand.wseTop, wseMinusMeasuredTop: cand.wseTop != null ? +(cand.wseTop - top).toFixed(2) : null } : null, profile: prof });
}
fs.writeFileSync(path.join(here, 'profile.json'), JSON.stringify(out, null, 1));
for (const o of out) console.log(o.state, o.site, 'err', o.errorG3, '| at gauge ground', o.atGauge.groundMin, 'wse', o.atGauge.wseTop, '| low stage', o.lowestMeasuredStage, 'top', o.measuredTop, '| nearest place ground<=low stage:', o.firstMatch ? `${o.firstMatch.d} m, model top there ${o.firstMatch.wseTop} (${o.firstMatch.wseMinusMeasuredTop >= 0 ? '+' : ''}${o.firstMatch.wseMinusMeasuredTop})` : 'none within ±400 m');
