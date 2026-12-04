// RT-2 verdict (REGISTRATION.md, Scoring): pools the filed rt2/score.mjs results (Revision 7; was ../score.mjs) of every RT-2 site under round 4's
// rule. A site's error is the mean of its raw e_i over the direct measurements at or above Q2/2; a site is scored when
// its setup is ok and all three steps are steady. Writes rt2/verdict.json.
//   node benchmarks/rating/rt2/verdict.mjs [--roster rt2/roster.json]
// The roster is the 40 site ids as run (sites.json's "site" rows, with any reserve that replaced an Invalid setup
// before its levels were read, as roster.json records).
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
export const RULE = { median: 0.30, bias: 0.20, over: 0.60, overShare: 0.20, minSites: 30, fault: 50 };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const rd = (v, d = 3) => (Number.isFinite(v) ? +v.toFixed(d) : null);

/** One site from its score file (../score.mjs output) → { scored, error, n, why } */
export function siteError(sc) {
  if (!sc) return { scored: false, why: 'no filed run' };
  const high = (sc.measurements ?? []).filter(m => m.band === 'high' && Number.isFinite(m.e));
  const error = high.length ? high.reduce((a, m) => a + m.e, 0) / high.length : NaN;
  const base = { n: high.length, error: rd(error), errorNet: sc.rows?.high?.biasM ?? null, rt1Row: sc.rows?.high?.verdict ?? null, setup: sc.setup, steady: sc.steady,
    scatterM: sc.reference?.scatterM ?? null, underBed: sc.reference?.measuredUnderBed?.high ?? null };
  if (sc.setup !== 'ok') return { ...base, scored: false, why: sc.setup };
  if (sc.steady !== 'all steps steady') return { ...base, scored: false, why: sc.steady };
  if (!high.length) return { ...base, scored: false, why: 'no high-flow measurement with a model level' };
  return { ...base, scored: true };
}

/** Round 4's rule over the scored sites' errors. */
export function pool(errors) {
  const n = errors.length, abs = errors.map(Math.abs), med = median(abs), mean = n ? errors.reduce((a, b) => a + b, 0) / n : NaN, over = n ? abs.filter(v => v > RULE.over).length / n : NaN;
  const rows = { median: med <= RULE.median, bias: Math.abs(mean) <= RULE.bias, over: over <= RULE.overShare };
  const verdict = n < RULE.minSites ? 'NO VERDICT' : rows.median && rows.bias && rows.over ? 'PASS' : 'FAIL';
  return { n, medianAbs: rd(med), meanError: rd(mean), shareOver060: rd(over), rows, verdict, faults: abs.filter(v => v > RULE.fault).length };
}

function newestScore(id) {
  const runs = path.join(projectsDir, `RT-2 ${id} A`, 'runs'); if (!fs.existsSync(runs)) return null;
  const d = fs.readdirSync(runs).filter(x => !x.startsWith('_') && fs.existsSync(path.join(runs, x, 'rt2-score.json'))).sort().at(-1);
  return d ? JSON.parse(fs.readFileSync(path.join(runs, d, 'rt2-score.json'), 'utf8')) : null;
}

function main() {
  const argv = process.argv.slice(2), ri = argv.indexOf('--roster');
  const sites = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
  const roster = ri >= 0 ? JSON.parse(fs.readFileSync(argv[ri + 1], 'utf8')).ids
    : fs.existsSync(path.join(here, 'roster.json')) ? JSON.parse(fs.readFileSync(path.join(here, 'roster.json'), 'utf8')).ids
    : sites.filter(s => s.role === 'site').map(s => s.id);
  const per = roster.map(id => ({ id, state: sites.find(s => s.id === id)?.state, ...siteError(newestScore(id)) }));
  const out = { made: new Date().toISOString(), rule: RULE, ...pool(per.filter(p => p.scored).map(p => p.error)), insufficient: per.filter(p => !p.scored).length, sites: per };
  fs.writeFileSync(path.join(here, 'verdict.json'), JSON.stringify(out, null, 1));
  for (const p of per) console.log(`${p.id} ${p.state ?? ''}: ${p.scored ? `${p.error >= 0 ? '+' : ''}${p.error} m (n ${p.n})` : 'not scored — ' + p.why}`);
  console.log(`\nRT-2: ${out.verdict}. ${out.n} sites scored (${out.insufficient} not); median miss ${out.medianAbs} m (≤ 0.30), mean error ${out.meanError} m (±0.20), over 0.60 m ${rd(100 * out.shareOver060, 0)} % (≤ 20 %)`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
