// Runs the sensor-box projects build.mjs made, one project after another on the GPU (tools/suite.mjs runStudy).
//   node benchmarks/pluvial/run.mjs [--prefix PLUV] [--match <text in the project name>] [--variants base,P5,P2] [--dry]
// A project with drainage "network" runs the variants named (base = today's model, P5 / P2 = designAri 5 / 2);
// RS = roof downspouts 100 % to the sewer; a "-S" project (drainage none) runs base only. Progress lines suit SPARC Live ("job 3 of 9", "ALL_DONE").
import fs from 'node:fs';
import path from 'node:path';
import * as B from '../../src/batch.js';
import * as S from '../../tools/suite.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const prefix = opt('prefix', 'PLUV'), match = opt('match', ''), want = opt('variants', 'base,P5').split(',');
const VAR = { base: B.VARIANTS.base, P5: { key: 'P5', label: 'pipes sized for the 5-yr storm', inputs: { designAri: '5' } }, P2: { key: 'P2', label: 'pipes sized for the 2-yr storm', inputs: { designAri: '2' } },
  RS: { key: 'RS', label: 'roofs drain to the sewer', inputs: { downspout: '100' } } };
for (const k of want) if (!VAR[k]) throw new Error(`unknown variant ${k}`);
const projects = fs.readdirSync(S.projectsDir).filter(d => d.startsWith(prefix + '-') && d.includes(match) && fs.existsSync(path.join(S.projectsDir, d, 'sensor.json'))).sort();
const plan = projects.map(p => ({ p, jobs: B.expandJobs({ storms: [{ label: p.slice(-10 - (p.endsWith('-S') ? 2 : 0)).replace(/-S$/, ''), stormSrc: 'current', inputs: {} }], variants: p.endsWith('-S') ? [VAR.base] : want.map(k => VAR[k]) }) }));
const total = plan.reduce((a, x) => a + x.jobs.length, 0); let n = 0, failed = 0;
console.log(`${projects.length} projects, ${total} jobs`);
for (const { p, jobs } of plan) {
  for (const j of jobs) console.log(`  ${p}: ${j.label}`);
  if (argv.includes('--dry')) continue;
  const t0 = Date.now(); let done;
  try { done = S.runStudy(p, jobs); } catch (e) { console.log(`  ${p} FAILED: ${e.message}`); done = JSON.parse(fs.readFileSync(path.join(S.projectsDir, p, 'batch.json'), 'utf8')); }
  for (const j of done.jobs) { n++; if (j.status !== 'done') failed++; console.log(`job ${n} of ${total} ${j.status === 'done' ? 'done' : 'FAILED'}: ${p} ${j.label}${j.error ? ' (' + j.error + ')' : ''}`); }
  console.log(`  ${p} took ${Math.round((Date.now() - t0) / 1000)} s`);
}
if (!argv.includes('--dry')) console.log(`ALL_DONE rc=${failed ? 1 : 0} (${total - failed} of ${total} done)`);
process.exitCode = failed ? 1 : 0;
