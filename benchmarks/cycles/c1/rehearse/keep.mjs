// Cycle 1 rehearsal: the keep rule (REHEARSAL.md "Keep rule for phase 4"), applied once every rehearsal run is filed.
// Written 8 Dec 2026 ~04:30Z with 9 of 14 runs filed, before this script compared any level. Disclosed: at 03:20Z an
// unplanned diagnostic chart on THE-COW put Plum Creek's 7 gauge levels beside its USGS measurements (cand 6-8 cm below
// main, all ~0.4 m above the top-flow measurement); nothing below was changed after it. Reading fixed here:
//  - error = model level − observed level (RT-2 scorer's `e`) at each RT-1 measurement in the scored bands (high, mid);
//    the low band is reported, not used, as in RT-2.
//  - per variant: median |e| pooled over every scored measurement of every site; per site medians reported.
//  - F4 on (every variant except main and cand-F4): each step's level is the F4 level (first steady time inside the
//    step, else the hold end) and a step where F4 fired counts as steady; F4 off: RT-2's hold-end level and test.
//    cand-F4 is not a run: it is the cand run scored with F4 off.
//  - rule 1: cand goes to the held-out look only if pooled median |e|(cand) − (main) ≤ 0.05 m.
//  - rule 2: a fix whose removal improves the pooled median by more than 0.05 m (median(cand) − median(cand-Fn) > 0.05)
//    is dropped unless its sandbox case shows a physical error it corrects (written up, not decided here).
// R3 (Rock River) is not in these runs; the output says so.
//   node benchmarks/cycles/c1/rehearse/keep.mjs [--projects <dir>] [--out <file.json>]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { score } from '../../../rating/rt2/score.mjs';
import { sectionAsCell, f4Readings } from './score.mjs';

const argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const projectsDir = opt('projects') ?? process.env.FLOODSIM_PROJECTS ?? path.join(homedir(), 'Documents', 'FloodSim Projects');
const SITES = JSON.parse(fs.readFileSync(new URL('./sites.json', import.meta.url), 'utf8'));
const siteIds = (Array.isArray(SITES) ? SITES : SITES.sites ?? Object.values(SITES)).map(s => s.id ?? s.site ?? s);
const RUNS = ['main', 'cand', 'cand-F1', 'cand-F2', 'cand-F3', 'cand-F6', 'cand-F7'];
const VARIANTS = [...RUNS, 'cand-F4'];
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const rd = (x, k = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** k) / 10 ** k : null);

// RT-2's interpolation (rt2/score.mjs interp, not exported; copied unchanged so F4 levels go through the same rule)
function interp(levels, q) {
  const L = [...levels].sort((a, b) => a.q - b.q);
  for (let i = 1; i < L.length; i++) if (q >= L[i - 1].q && q <= L[i].q) {
    if (!L[i - 1].steady || !L[i].steady || !Number.isFinite(L[i - 1].z) || !Number.isFinite(L[i].z)) return NaN;
    const f = Math.log(q / L[i - 1].q) / Math.log(L[i].q / L[i - 1].q); return L[i - 1].z + f * (L[i].z - L[i - 1].z);
  }
  const hi = L.at(-1), lo2 = L.at(-2);
  if (hi && lo2 && q > hi.q && q <= (hi.qIn ?? hi.q) * 1.0001) {
    if (!lo2.steady || !hi.steady || !Number.isFinite(lo2.z) || !Number.isFinite(hi.z)) return NaN;
    const f = Math.log(q / lo2.q) / Math.log(hi.q / lo2.q); return lo2.z + f * (hi.z - lo2.z);
  }
  return NaN;
}

function scoreRun(dir, rt1, f4) {
  const read = (f, d) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : d);
  const gaugeCells = sectionAsCell(read('gauge_cells.json')), lines = read('lines.json', []);
  const out = score(rt1, { gaugeCells, lines, summary: read('summary.json', {}) });
  let levels = out.levels;
  if (f4) {
    const g = gaugeCells.gauges[0], t0 = Date.UTC(2000, 0, 1), ts = g.t.map(t => (t - t0) / 1000);
    const lv = ts.map((_, k) => { const v = (g.wse[k] ?? []).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; });
    const levelAt = (t) => { let k = -1; for (let q = 0; q < ts.length; q++) { if (ts[q] > t + 1e-6) break; k = q; } return k >= 0 ? lv[k] : NaN; };
    const r = f4Readings(rt1, levelAt, lines.find(l => /gauge/i.test(l.name ?? '')));
    levels = levels.map((l, i) => (r[i] ? { ...l, z: r[i].level, steady: r[i].fired === 'fit' ? l.rising !== false : l.steady, f4: r[i].fired } : l));
  }
  const rows = out.measurements.map(m => { const z = interp(levels, m.q), e = z - m.obs; return { q: m.q, band: m.band, obs: m.obs, model: rd(z), e: rd(e) }; });
  return { setup: out.setup, steady: out.steady, gaugeCells: out.gaugeCellsWithin50m, levels: levels.map(l => ({ q: rd(l.q), z: rd(l.z), steady: l.steady, f4: l.f4 })), rows };
}

const result = { written: '8 Dec 2026 04:30Z; Plum Creek levels glimpsed in a diagnostic chart at 03:20Z (disclosed)', note: 'R3 (Rock River) not run in this rehearsal', sites: {}, variants: {} };
for (const site of siteIds) {
  result.sites[site] = {};
  for (const v of VARIANTS) {
    const proj = path.join(projectsDir, `C1 ${site} ${v === 'cand-F4' ? 'cand' : v}`), runs = path.join(proj, 'runs');
    if (!fs.existsSync(runs)) { result.sites[site][v] = { missing: true }; continue; }
    const run = fs.readdirSync(runs).filter(d => /^2/.test(d) && fs.existsSync(path.join(runs, d, 'gauge_cells.json'))).sort().at(-1);
    if (!run) { result.sites[site][v] = { missing: true }; continue; }
    const rt1 = JSON.parse(fs.readFileSync(path.join(proj, 'rt1.json'), 'utf8'));
    try { result.sites[site][v] = { run, ...scoreRun(path.join(runs, run), rt1, !['main', 'cand-F4'].includes(v)) }; }
    catch (e) { result.sites[site][v] = { run, toolFault: String(e.message) }; }
  }
}
for (const v of VARIANTS) {
  const per = {}, all = [];
  for (const site of siteIds) {
    const r = result.sites[site][v]; if (!r?.rows) continue;
    const errs = r.rows.filter(x => x.band !== 'low' && x.e != null).map(x => Math.abs(x.e));
    per[site] = { n: errs.length, medianAbsE: rd(median(errs)), meanE: rd(r.rows.filter(x => x.band !== 'low' && x.e != null).reduce((p, x) => p + x.e, 0) / (errs.length || NaN)) };
    all.push(...errs);
  }
  result.variants[v] = { n: all.length, pooledMedianAbsE: rd(median(all)), perSite: per };
}
const M = (v) => result.variants[v]?.pooledMedianAbsE;
result.rule1 = { candMinusMain: rd(M('cand') - M('main')), pass: M('cand') - M('main') <= 0.05 };
result.rule2 = Object.fromEntries(['F1', 'F2', 'F3', 'F4', 'F6', 'F7'].map(f => { const d = M('cand') - M(`cand-${f}`); return [f, { removalImprovesBy: rd(d), dropUnlessSandboxPhysics: d > 0.05 }]; }));
const out = opt('out'); const text = JSON.stringify(result, null, 1);
if (out) fs.writeFileSync(out, text);
console.log(text);
