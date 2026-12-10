// Storm surge fast loop (FASTLOOP.md): score a project's latest finished run at its site's own marks, beside the
// no-model baseline (the tide gauge's peak, data/baseline.json). Writes surge-score.json in the run folder.
//   node benchmarks/surge/score.mjs "<project>"          one project
//   node benchmarks/surge/score.mjs --table [variant…]   every scored project → results/<time>.json and a table
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectsDir, latestRun } from '../../tools/suite.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), IN = 0.0254;
const SITES = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
const BASE = new Map(JSON.parse(fs.readFileSync(path.join(here, 'data', 'baseline.json'), 'utf8')).marks.map(m => [m.id, m]));
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export const stats = (e) => ({ n: e.length, medianAbs: med(e.map(Math.abs)), bias: med(e), within1ft: e.length ? e.filter(x => Math.abs(x) <= 0.3048).length / e.length : null });

export function scoreProject(p) {
  const m = /^Surge (\S+) (\S+)$/.exec(p); if (!m) throw new Error(`"${p}" is not a surge project`);
  const site = SITES.find(s => s.id === m[1]), run = latestRun(p, undefined, true); if (!site || !run) throw new Error(`${p}: ${site ? 'no finished run' : 'site not in sites.json'}`);
  const sm = run.summary, pts = sm.validation?.hwm?.points ?? [], ids = new Set(site.mark_ids), rows = [];
  for (const q of pts) {
    const id = Number(/^HWM (\d+)$/.exec(q.name)?.[1]); if (!ids.has(id)) continue; const b = BASE.get(id);
    rows.push({ id, observed: q.observed, model: q.model, error: q.error, call: q.call, wet: q.call === 'right', baseApp: b.err_app, baseGuard: b.err, type: b.type, water: b.water });
  }
  const sc = rows.filter(r => r.error != null), tide = sm.tide ?? sm.forcing?.tide ?? null;
  const out = { project: p, site: site.id, variant: m[2], run: run.dir, commit: sm.commit ?? null, role: site.role, water: site.water, expected: site.marks, scored: sc.length,
    notScored: rows.filter(r => r.error == null).map(r => ({ id: r.id, why: r.call })), missing: [...ids].filter(id => !rows.some(r => r.id === id)),
    tide: tide ? { station: tide.station, edges: tide.edges ?? null, peak: tide.v?.length ? Math.max(...tide.v) : null, guard: tide.guard ?? null } : null,
    // faults that make a run no test of the model (each printed): no tide on the edge, a mark outside the grid
    faults: [!tide ? 'no water level in the run' : tide.edges === false ? 'the tide was not on the edges' : null].filter(Boolean),
    model: stats(sc.map(r => r.error)), wet: sc.length ? sc.filter(r => r.wet).length / sc.length : null,
    baselineApp: stats(sc.map(r => r.baseApp)), baselineGuard: stats(sc.map(r => r.baseGuard)), marks: rows };
  fs.writeFileSync(path.join(projectsDir, p, 'runs', run.dir, 'surge-score.json'), JSON.stringify(out, null, 1));
  return out;
}
const f = (v, d = 2) => (v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d)), u = (v) => (v == null ? '–' : `${v.toFixed(2)} m (${(v / IN).toFixed(0)} in)`);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--table') {
    const want = argv.slice(1), all = [];
    for (const d of fs.readdirSync(projectsDir).filter(d => /^Surge \S+ \S+$/.test(d) && (!want.length || want.includes(d.split(' ')[2])))) { try { all.push(scoreProject(d)); } catch (e) { console.log(`${d}: ${e.message}`); } }
    console.log('| Site | Water | Variant | Marks | Model median miss | Model bias | Wet | Gauge-peak baseline | Tide gauge | Faults |\n|---|---|---|---|---|---|---|---|---|---|');
    for (const s of all) console.log(`| ${s.site} | ${s.water} | ${s.variant} | ${s.scored} of ${s.expected} | ${u(s.model.medianAbs)} | ${f(s.model.bias)} | ${s.wet == null ? '–' : (100 * s.wet).toFixed(0) + ' %'} | ${u(s.baselineApp.medianAbs)} | ${s.tide?.station ?? '–'}${s.tide?.guard ? ' (guard)' : ''} ${s.tide?.peak?.toFixed(2) ?? ''} | ${s.faults.join('; ') || '–'} |`);
    for (const v of [...new Set(all.map(s => s.variant))]) { const e = all.filter(s => s.variant === v && !s.faults.length).flatMap(s => s.marks.filter(r => r.error != null)); const st = stats(e.map(r => r.error)), b = stats(e.map(r => r.baseApp));
      console.log(`\n${v}: ${st.n} marks at ${all.filter(s => s.variant === v).length} sites: median miss ${u(st.medianAbs)}, bias ${f(st.bias)} m, within 1 ft ${(100 * st.within1ft).toFixed(0)} %, wet ${(100 * e.filter(r => r.wet).length / e.length).toFixed(0)} %; gauge-peak baseline ${u(b.medianAbs)}`); }
    const dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'); fs.writeFileSync(file, JSON.stringify(all, null, 1)); console.log(`\nwrote ${file}`);
  } else { const s = scoreProject(argv[0]); console.log(`  ${s.project}: ${s.scored} of ${s.expected} marks, median miss ${u(s.model.medianAbs)}, bias ${f(s.model.bias)} m, wet ${s.wet == null ? '–' : (100 * s.wet).toFixed(0) + ' %'}; gauge-peak baseline ${u(s.baselineApp.medianAbs)}; tide ${s.tide?.station ?? 'none'} peak ${s.tide?.peak?.toFixed(2) ?? '–'} m${s.faults.length ? '; FAULT: ' + s.faults.join('; ') : ''}`); }
}
