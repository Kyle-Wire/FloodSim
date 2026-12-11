// Cycle 2 fast-loop report (../FASTLOOP.md): per DEV site the RT-3 configuration A error (sites.json) and the G1, G12
// and main errors from each project's newest rt2-score.json (rating/rt2/verdict.mjs siteError: mean model-minus-measured
// level over the high-flow measurements), then the pass rule as written in FASTLOOP.md. Writes results/<time>/fast.json
// and README.md, and chart.py draws fast-errors.png.   node benchmarks/cycles/c2/fast/report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { siteError } from '../../../rating/rt2/verdict.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const ONLY = (process.env.C2_SITES || '').split(/\s+/).filter(Boolean); // PROBE: only the probe sites
const SITES = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites.filter(s => !ONLY.length || ONLY.includes(s.id));
const rd = (x, n = 3) => (Number.isFinite(x) ? +x.toFixed(n) : null);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const newest = (p) => {
  const d = path.join(projectsDir, p, 'runs'); if (!fs.existsSync(d)) return null;
  const r = fs.readdirSync(d).filter(x => /^2/.test(x) && fs.existsSync(path.join(d, x, 'rt2-score.json'))).sort().at(-1);
  return r ? { run: r, sc: JSON.parse(fs.readFileSync(path.join(d, r, 'rt2-score.json'), 'utf8')) } : null;
};
const rows = SITES.map(s => {
  const r = { id: s.id, state: s.state, bridge: s.bridge, A: s.error };
  for (const v of ['G1', 'G12', 'G3', 'G32', 'G34', 'G13', 'G135', 'G13F', 'G36', 'G36S', 'main']) {
    const n = newest(`C2 ${s.id} ${v}`); if (!n) { r[v] = null; continue; }
    const e = siteError(n.sc); r[v] = e.scored ? rd(e.error) : null; r[v + 'why'] = e.scored ? null : e.why; r[v + 'run'] = n.run;
  }
  return r;
});
const rule = (base, cand, set) => {
  const both = set.filter(r => r[base] != null && r[cand] != null); if (both.length < Math.ceil(0.7 * set.length)) return { verdict: 'incomplete', n: both.length };
  const mb = median(both.map(r => Math.abs(r[base]))), mc = median(both.map(r => Math.abs(r[cand]))), worst = Math.max(...both.map(r => Math.abs(r[cand]) - Math.abs(r[base])));
  return { n: both.length, medianBase: rd(mb), medianCand: rd(mc), gain: rd(mb - mc), worstGrowth: rd(worst), verdict: mb - mc >= 0.10 && worst <= 0.30 ? 'KEEP' : 'DROP' };
};
const co = rows.find(r => r.id === '09143000'), repro = co?.main == null ? 'not run' : Math.abs(co.main - co.A) <= 0.05 ? 'PASS' : 'FAIL: rerun main before any call';
const out = { made: new Date().toISOString(), rule: 'FASTLOOP.md', sites: rows, repro: { A: co?.A, main: co?.main, verdict: repro },
  G1: rule('A', 'G1', rows), G2: rule('G1', 'G12', rows.filter(r => r.bridge)), G3: rule('A', 'G3', rows), G32: rule('G3', 'G32', rows.filter(r => r.bridge)), G13: rule('G3', 'G13', rows.filter(r => r.G13 != null)), G135: rule('G3', 'G135', rows.filter(r => r.G135 != null)), G13F: rule('G3', 'G13F', rows.filter(r => r.G13F != null)), G36: rule('G3', 'G36', rows.filter(r => r.G36 != null)), G36S: rule('G3', 'G36S', rows.filter(r => r.G36S != null)),
  bias: { A: rd(median(rows.map(r => r.A))), G1: rd(median(rows.filter(r => r.G1 != null).map(r => r.G1))), G3: rd(median(rows.filter(r => r.G3 != null).map(r => r.G3))) } };
const dir = path.join(here, 'results', out.made.slice(0, 19).replace(/[-:]/g, '').replace('T', '_'));
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'fast.json'), JSON.stringify(out, null, 1));
const f = (x) => (x == null ? '—' : `${x >= 0 ? '+' : ''}${x.toFixed(2)}`);
const md = [`# Flood cycle 2 fast loop, ${out.made.slice(0, 16)}Z`, '',
  'Error = mean model-minus-measured level over the high-flow measurements, m. A = RT-3 configuration A (no carve).', '',
  '| Site | State | bridge | A | G1 | G12 | G3 | G32 | G13 |', '|---|---|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.id} | ${r.state} | ${r.bridge ? 'yes' : ''} | ${f(r.A)} | ${r.G1 != null ? f(r.G1) : r.G1why ?? '—'} | ${r.bridge ? (r.G12 != null ? f(r.G12) : r.G12why ?? '—') : ''} | ${r.G3 != null ? f(r.G3) : r.G3why ?? '—'} | ${r.bridge ? (r.G32 != null ? f(r.G32) : r.G32why ?? '—') : ''} | ${r.G13 != null ? f(r.G13) : r.G13why ?? ''} |`), '',
  `- **G13 (G3 + G1 flight-day carve, gauge-reach):** ${out.G13.verdict} — median |error| ${out.G13.medianBase} → ${out.G13.medianCand} m over ${out.G13.n} sites run (gain ${out.G13.gain}, needs ≥ 0.10), worst site growth ${out.G13.worstGrowth} m (needs ≤ 0.30).`,
  `- **G13F (G3 + carve at the lidar-day flow, P7):** ${out.G13F.verdict} — median |error| ${out.G13F.medianBase} → ${out.G13F.medianCand} m over ${out.G13F.n} sites run (gain ${out.G13F.gain}, needs ≥ 0.10), worst site growth ${out.G13F.worstGrowth} m (needs ≤ 0.30).`,
  `- **G36 (G3 + surveyed bed at the gauge, P8 diagnosis):** ${out.G36.verdict} — median |error| ${out.G36.medianBase} → ${out.G36.medianCand} m over ${out.G36.n} sites run (gain ${out.G36.gain}, needs ≥ 0.10), worst site growth ${out.G36.worstGrowth} m (needs ≤ 0.30).`,
  `- **G36S (G36 along the stem snapped to the lidar channel, P9):** ${out.G36S.verdict} — median |error| ${out.G36S.medianBase} → ${out.G36S.medianCand} m over ${out.G36S.n} sites run (gain ${out.G36S.gain}, needs ≥ 0.10), worst site growth ${out.G36S.worstGrowth} m (needs ≤ 0.30).`,
  `- **G135 (G13 carving only hydro-flattened stations, P6):** ${out.G135.verdict} — median |error| ${out.G135.medianBase} → ${out.G135.medianCand} m over ${out.G135.n} sites run (gain ${out.G135.gain}, needs ≥ 0.10), worst site growth ${out.G135.worstGrowth} m (needs ≤ 0.30).`,
  `- Reproduction (main at CO vs RT-3 A): ${repro} (A ${f(co?.A)}, main ${f(co?.main)}).`,
  `- **G1:** ${out.G1.verdict} — median |error| ${out.G1.medianBase} → ${out.G1.medianCand} m over ${out.G1.n} sites (gain ${out.G1.gain}, needs ≥ 0.10), worst site growth ${out.G1.worstGrowth} m (needs ≤ 0.30).`,
  `- **G2:** ${out.G2.verdict} — bridge sites, G1 → G12 median |error| ${out.G2.medianBase} → ${out.G2.medianCand} m (gain ${out.G2.gain}), worst growth ${out.G2.worstGrowth} m.`,
  `- **G3:** ${out.G3.verdict} — median |error| ${out.G3.medianBase} → ${out.G3.medianCand} m over ${out.G3.n} sites (gain ${out.G3.gain}, needs ≥ 0.10), worst site growth ${out.G3.worstGrowth} m (needs ≤ 0.30).`,
  `- **G2 on G3 (P3):** ${out.G32.verdict} — bridge sites, G3 → G32 median |error| ${out.G32.medianBase} → ${out.G32.medianCand} m (gain ${out.G32.gain}, needs ≥ 0.10), worst growth ${out.G32.worstGrowth} m.`,
  `- Median signed error: A ${f(out.bias.A)}, G1 ${f(out.bias.G1)}.`, '', 'Chart: `fast-errors.png`.'].join('\n');
fs.writeFileSync(path.join(dir, 'README.md'), md + '\n');
const py = spawnSync('python', [path.join(here, 'chart.py'), path.join(dir, 'fast.json'), path.join(dir, 'fast-errors.png')], { encoding: 'utf8' });
console.log(md); console.log((py.stdout || '') + (py.stderr || '')); console.log(dir);
