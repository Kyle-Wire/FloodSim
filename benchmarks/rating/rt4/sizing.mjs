// EXP-2026-108 post hoc: size and estimated GPU time of the P1 fails over 20 M cells (CPU, no run, no level). Run time is
// fitted on RT-3's filed runs (SPARC Live log flood--rt3.log, wall seconds) against cells x simulated hours from
// rt3/p1.json, separately for the 4 m dry run (P2) and the 2 m run (P3): log(wall) = a + b log(work). The plan's hours
// are used; a run may settle earlier or run on. Writes sizing.json.    node benchmarks/rating/rt4/sizing.mjs
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(here, f), 'utf8')).sites;
const rt3 = new Map(J('../rt3/p1.json').map(s => [s.id, s])), rt4 = J('p1.json'), names = new Map(J('sites.json').map(s => [s.id, `${s.name}`]));
const log = fs.readFileSync(path.join(homedir(), 'sparc-live', 'logs', 'flood--rt3.log'), 'utf8'), pts = { P2: [], P3: [] }, seen = new Set();
for (const m of log.matchAll(/RT-3 (\d+) A( dry)?: run (\S+) filed, wall (\d+) s/g)) { const s = rt3.get(m[1]); if (!s?.boxMCells || seen.has(m[3])) continue; seen.add(m[3]); const F = m[2] ? 4 : 2; pts[m[2] ? 'P2' : 'P3'].push({ id: m[1], cells: s.boxMCells / F ** 2, hours: s.totalH, wall: +m[4] }); }
const work = (p) => Math.log(p.cells * p.hours);
function fit(P) { const n = P.length, x = P.map(work), y = P.map(p => Math.log(p.wall)), mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  const b = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0), a = my - b * mx, r2 = 1 - x.reduce((s, v, i) => s + (y[i] - a - b * v) ** 2, 0) / y.reduce((s, v) => s + (v - my) ** 2, 0); return { a, b, r2, n }; }
const q = (v, p) => { const s = [...v].sort((i, j) => i - j), k = (s.length - 1) * p, f = Math.floor(k); return s[f] + (k - f) * ((s[f + 1] ?? s[f]) - s[f]); };
const fits = {};
for (const k of ['P2', 'P3']) { const P = pts[k], f = fit(P), loo = P.map((p, i) => { const g = fit(P.filter((_, j) => j !== i)); return p.wall / Math.exp(g.a + g.b * work(p)); });
  fits[k] = { ...f, loRatio: q(loo, 0.1), hiRatio: q(loo, 0.9), cellsM: [Math.min(...P.map(p => p.cells)), Math.max(...P.map(p => p.cells))], hours: [Math.min(...P.map(p => p.hours)), Math.max(...P.map(p => p.hours))] }; }
const est = (k, s) => { const f = fits[k], h = Math.exp(f.a + f.b * work({ cells: s.boxMCells / (k === 'P2' ? 16 : 4), hours: s.totalH })) / 3600; return { h: +h.toFixed(2), lo: +(h * f.loRatio).toFixed(2), hi: +(h * f.hiRatio).toFixed(2) }; };
const row = (s) => ({ id: s.id, name: names.get(s.id) ?? s.name, boxMCells1m: s.boxMCells, overLimit: +(s.boxMCells / 20).toFixed(2), cells2mM: +(s.boxMCells / 4).toFixed(2), cells4mM: +(s.boxMCells / 16).toFixed(2), simH: s.totalH, downKm: +(s.downM / 1000).toFixed(1), gpuMemGB2m: +(s.boxMCells / 4 * 176 / 1e3).toFixed(1), P2: est('P2', s), P3: est('P3', s) });
const big = rt4.filter(s => /over 20 M/.test(s.why ?? '')).map(row).sort((a, b) => a.boxMCells1m - b.boxMCells1m), pass = rt4.filter(s => s.pass).map(row), old = ['01408000', '04072076', '06102500'].map(id => row(rt3.get(id)));
const check = { '01408000': 5179, '04072076': 2049, '01607500': 1506, '06102500': 1687, '03173000': 1685 };
const out = { made: new Date().toISOString(), fits, checkOnExp107DryRuns: Object.entries(check).map(([id, w]) => ({ id, wallS: w, estS: Math.round(est('P2', rt3.get(id)).h * 3600) })), oversized: big, p1Passers: pass, exp107Passers: old };
fs.writeFileSync(path.join(here, 'sizing.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(fits)); console.log(JSON.stringify(out.checkOnExp107DryRuns));
for (const [t, R] of [['oversized', big], ['passers', pass], ['exp107', old]]) { console.log(t); for (const r of R) console.log(r.id, r.boxMCells1m, 'x' + r.overLimit, '2m', r.cells2mM, '4m', r.cells4mM, 'simH', r.simH, 'mem', r.gpuMemGB2m, 'P2', JSON.stringify(r.P2), 'P3', JSON.stringify(r.P3), r.name); }
