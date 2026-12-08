// BED-3 A1/A2 report (../PROTOCOL.md): per site the configuration A error (../dev.json, RT-3), the oracle (O) and learned
// (L) errors from each project's newest rt2-score.json (rt2/verdict.mjs siteError: mean error of the high-flow
// measurements), and the pass lines O1 and L1 over the A2 sites. Writes ../results/<time>-dev/a1.json and README.md,
// then chart.py draws a1-errors.png.   node benchmarks/rating/bed3/a1/report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { siteError } from '../../rt2/verdict.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const SITES = ['09143000', '04276842', '01115276', '05063398']; // A2
const dev = JSON.parse(fs.readFileSync(path.join(here, '..', 'dev.json'), 'utf8')).sites;
const oracle = JSON.parse(fs.readFileSync(path.join(here, 'oracle.json'), 'utf8')).sites;
const rd = (x, n = 3) => (Number.isFinite(x) ? +x.toFixed(n) : null);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN; };
const newest = (p) => {
  const d = path.join(projectsDir, p, 'runs'); if (!fs.existsSync(d)) return null;
  const r = fs.readdirSync(d).filter(x => /^2/.test(x) && fs.existsSync(path.join(d, x, 'rt2-score.json'))).sort().at(-1);
  return r ? { run: r, sc: JSON.parse(fs.readFileSync(path.join(d, r, 'rt2-score.json'), 'utf8')) } : null;
};
const carveOf = (p, run) => { try { const s = JSON.parse(fs.readFileSync(path.join(projectsDir, p, 'runs', run, 'summary.json'), 'utf8')); return s.bathymetry ?? s.carve ?? null; } catch { return null; } };
const rows = SITES.map(id => {
  const d = dev.find(s => s.id === id), r = { id, state: d?.state, name: d?.name, A: d?.error ?? null, oracle: oracle[id] };
  for (const v of ['O', 'L']) {
    const p = `BED3-A1 ${id} ${v}`, n = newest(p), e = siteError(n?.sc);
    r[v] = e.scored ? rd(e.error) : null; r[v + 'run'] = n?.run ?? null; r[v + 'why'] = e.scored ? null : e.why; r[v + 'n'] = e.n ?? 0; r[v + 'carve'] = n ? carveOf(p, n.run) : null;
  }
  return r;
});
const both = rows.filter(r => r.O != null && r.L != null);
const medO = median(both.map(r => Math.abs(r.O))), medL = median(both.map(r => Math.abs(r.L))), medA = median(both.map(r => Math.abs(r.A)));
const enough = both.length >= 3;
const O1 = !enough ? 'incomplete (fewer than 3 sites with O and L)' : medO <= 0.30 ? 'riverbed is the main cause (median |O| <= 0.30 m)' : medO >= 0.40 ? 'riverbed is not the main cause (median |O| >= 0.40 m): roughness and structures first in cycle 2' : 'between the lines (0.30-0.40 m): no call';
const L1 = !enough ? 'incomplete' : medL - medO <= 0.10 ? 'PASS: BED-3 goes into the cycle 2 candidate (median |L| within 0.10 m of |O|)' : 'FAIL: BED-3 worse than the oracle by more than 0.10 m';
const out = { made: new Date().toISOString(), protocol: 'bed3/PROTOCOL.md A1 + A2', sites: rows, nScored: both.length, medianAbs: { A: rd(medA), O: rd(medO), L: rd(medL) }, O1, L1,
  RI: rows.find(r => r.id === '01115276') };
const dir = path.join(here, '..', 'results', out.made.slice(0, 19).replace(/[-:]/g, '').replace('T', '_') + '-dev');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'a1.json'), JSON.stringify(out, null, 1));
const f = (x) => (x == null ? '—' : `${x >= 0 ? '+' : ''}${x.toFixed(2)}`);
const md = [`# BED-3 A1 (cut by A2), ${out.made.slice(0, 16)}Z: oracle vs learned riverbed on DEV sites`, '',
  'Error = mean model-minus-measured level over the high-flow measurements (rt2/verdict.mjs siteError), m. A = RT-3 configuration A (no carve, `../../dev.json`).', '',
  '| Site | State | A | O (measured channel) | L (BED-3, gauge Q2) | Oracle W × D (m) |', '|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.id} | ${r.state} | ${f(r.A)} | ${r.O != null ? f(r.O) : 'not scored: ' + r.Owhy} | ${r.L != null ? f(r.L) : 'not scored: ' + r.Lwhy} | ${r.oracle.W} × ${r.oracle.D} |`), '',
  `Median |error| over ${both.length} sites with both: A ${f(medA)}, O ${f(medO)}, L ${f(medL)}.`, '',
  `- **O1:** ${O1}.`, `- **L1:** ${L1}.`,
  `- **RI (01115276), reported apart:** A ${f(out.RI.A)}, O ${f(out.RI.O)}, L ${f(out.RI.L)} (check B suggests a structure there).`, '',
  'Chart: `a1-errors.png`.'].join('\n');
fs.writeFileSync(path.join(dir, 'README.md'), md + '\n');
const py = spawnSync('python', [path.join(here, 'chart.py'), path.join(dir, 'a1.json'), path.join(dir, 'a1-errors.png')], { encoding: 'utf8' });
console.log(md); console.log(py.stdout + py.stderr); console.log(dir);
