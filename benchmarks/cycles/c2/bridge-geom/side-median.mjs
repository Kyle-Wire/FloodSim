// Companion to geom.mjs: top-step gauge level as the scorer takes it (median of wet reading cells within WINDOW_M) from
// all reading cells vs only those downstream of the nearest deck, from gauge_cells.json's own per-minute series.
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { toUTM } from '../../../../src/geo.js';
const here = path.dirname(fileURLToPath(import.meta.url)), P = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const G = JSON.parse(fs.readFileSync(path.join(here, 'geom.json'), 'utf8')), med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const src = fs.readFileSync(path.join(here, '..', '..', '..', 'rating', 'rt2', 'score.mjs'), 'utf8'), WIN = +(src.match(/WINDOW_M\s*=\s*([\d.]+)/)?.[1] ?? 50);
const out = [];
for (const s of G.sites) {
  if (!s.nearestDeck?.within5W) continue;
  const dir = path.join(P, s.project), rd = path.join(dir, 'runs', s.run), gc = JSON.parse(fs.readFileSync(path.join(rd, 'gauge_cells.json'), 'utf8')).gauges[0];
  const sc = JSON.parse(fs.readFileSync(path.join(rd, 'rt2-score.json'), 'utf8')), sd = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).inputs.steadyTest), zone = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8')).zone;
  const stem = sd.bedStem.map(([lo, la]) => toUTM(lo, la, zone)), cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]));
  const ch = ([x, y]) => { let b = { c: 0, d: Infinity }; for (let i = 0; i + 1 < stem.length; i++) { const [ax, ay] = stem[i], [bx, by] = stem[i + 1], vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, u = L ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L)) : 0, d = Math.hypot(x - ax - u * vx, y - ay - u * vy); if (d < b.d) b = { c: cum[i] + u * (cum[i + 1] - cum[i]), d }; } return b.c; };
  const near = gc.cells.map((c, m) => c.distM <= WIN ? m : -1).filter(m => m >= 0), deck = s.nearestDeck.ch, half = 4;
  const down = near.filter(m => ch([gc.cells[m].x, gc.cells[m].y]) > deck + half), up = near.filter(m => ch([gc.cells[m].x, gc.cells[m].y]) < deck - half);
  const v0 = (k, ms) => ms.map(m => gc.wse[k]?.[m]).filter(x => x != null), v = (ms) => v0(k, ms);
  // the top step: the steps go down from the fill, so take the last minute whose all-cell median is within 1 cm of the run's highest
  const mAll = gc.t.map((_, i) => med(v0(i, near)) ?? -Infinity), top = Math.max(...mAll), k = mAll.findLastIndex(z => z >= top - 0.01);
  out.push({ site: s.site, state: s.state, window: WIN, cells: near.length, up: up.length, down: down.length, zAll: med(v(near)), zDown: med(v(down)), zUp: med(v(up)), scoredTop: sc.levels[0].z, errorG3: s.errorG3 });
}
for (const o of out) for (const k of ['zAll', 'zDown', 'zUp']) if (o[k] != null) o[k] = Math.round(o[k] * 1000) / 1000;
fs.writeFileSync(path.join(here, 'side-median.json'), JSON.stringify(out, null, 1));
console.table(out.map(o => ({ ...o, downMinusAll: o.zDown != null && o.zAll != null ? Math.round((o.zDown - o.zAll) * 1000) / 1000 : null })));
