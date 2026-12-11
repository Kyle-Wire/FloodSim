// Scorer for the street-sensor fast loops (pluvial FASTLOOP.md; tidal and compound reuse it).
// Reads every finished run of the projects build.mjs made (their one observation is the sensor's peak depth), takes
// the app's own point score from each run's calibration.csv, and prints the table and the pass-rule numbers.
//   node benchmarks/pluvial/score.mjs [--prefix PLUV] [--out results.json]
// The model depth is the app's (app/map.js scoreNow): the highest wet 1 m pixel within 3 m of the sensor whose ground
// is not above the sensor's (+0.3 m), minus the ground at the sensor. Wet = 2 in (0.05 m) or more.
// A variant is a run's batch label; "-S" projects (drainage none) are reported as variant S.
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), prefix = opt('prefix', 'PLUV');
const IN = 0.0254, WET = 0.05;

/** calibration.csv → [{ name, observed, model }] (m). */
export function readCal(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/), cols = head.split(','), ix = (c) => cols.indexOf(c);
  return rows.map(r => { const m = r.match(/^("(?:[^"\\]|\\.)*"|[^,]*),(.*)$/), rest = m[2].split(','), name = JSON.parse(m[1].startsWith('"') ? m[1] : JSON.stringify(m[1]));
    const v = (c) => { const s = rest[ix(c) - 1]; return s === '' || s == null ? null : Number(s); };
    return { name, observed: v('observed_m'), model: v('model_depth_m') ?? v('model_m') }; });
}
/** The pass-rule numbers over rows of { observed, model } in metres. */
export function summarise(rows) {
  const miss = rows.map(r => Math.abs(r.model - r.observed)).sort((a, b) => a - b), n = miss.length;
  const med = n ? (n % 2 ? miss[(n - 1) / 2] : (miss[n / 2 - 1] + miss[n / 2]) / 2) : null;
  const right = rows.filter(r => (r.model >= WET) === (r.observed >= WET)).length;
  return { n, medianMissIn: med == null ? null : +(med / IN).toFixed(2), wetDry: n ? +(right / n).toFixed(3) : null,
    biasIn: n ? +(rows.reduce((a, r) => a + r.model - r.observed, 0) / n / IN).toFixed(2) : null };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('score.mjs')) {
  const out = [];
  for (const name of fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir).filter(d => d.startsWith(prefix + '-')).sort() : []) {
    const dir = path.join(projectsDir, name), sj = path.join(dir, 'sensor.json'), runs = path.join(dir, 'runs');
    if (!fs.existsSync(sj) || !fs.existsSync(runs)) continue;
    const meta = JSON.parse(fs.readFileSync(sj, 'utf8')), batch = fs.existsSync(path.join(dir, 'batch.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'batch.json'), 'utf8')) : null;
    for (const run of fs.readdirSync(runs)) {
      const cal = path.join(runs, run, 'calibration.csv'); if (!fs.existsSync(cal)) continue;
      const p = readCal(fs.readFileSync(cal, 'utf8')).find(r => r.name === meta.site.sensor); if (!p || p.observed == null || p.model == null) continue;
      const job = batch?.jobs?.find(j => j.dir === run), variant = (name.endsWith('-S') ? 'S' : '') + (job?.variant?.key && job.variant.key !== 'base' ? (name.endsWith('-S') ? '+' : '') + job.variant.key : name.endsWith('-S') ? '' : 'A');
      out.push({ project: name, run, variant, sensor: meta.site.sensor, date: meta.date, observed: p.observed, model: p.model });
    }
  }
  const by = Object.groupBy(out, r => r.variant);
  for (const [v, rows] of Object.entries(by)) {
    console.log(`\nvariant ${v}`);
    for (const r of rows) console.log(`  ${r.sensor.padEnd(40)} ${r.date}  measured ${(r.observed / IN).toFixed(1).padStart(5)} in  model ${(r.model / IN).toFixed(1).padStart(5)} in  miss ${((r.model - r.observed) / IN).toFixed(1).padStart(6)} in`);
    const s = summarise(rows); console.log(`  n ${s.n}  median |miss| ${s.medianMissIn} in  wet/dry right ${(s.wetDry * 100).toFixed(0)} %  bias ${s.biasIn} in`);
  }
  if (!out.length) console.log(`no scored runs under ${projectsDir} with prefix ${prefix}-`);
  if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify({ made: new Date().toISOString(), prefix, rows: out, summary: Object.fromEntries(Object.entries(by).map(([v, r]) => [v, summarise(r)])) }, null, 1));
}
