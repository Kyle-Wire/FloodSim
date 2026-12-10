// Storm surge fast loop (FASTLOOP.md): run the named projects one after another headless (tools/batch.mjs through
// tools/suite.mjs), skipping any already scored, then score each (score.mjs). Prints "[k/N] job k of N" and "job k done
// in N s" for SPARC Live, and ALL_DONE at the end.
//   node benchmarks/surge/run.mjs "Surge NY-1356--1850 A" … [--url http://localhost:8766]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { projectsDir, runStudy, latestRun } from '../../tools/suite.mjs';
import { expandJobs } from '../../src/batch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), ui = argv.indexOf('--url'), url = ui >= 0 ? argv[ui + 1] : null;
const queue = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url'), N = queue.length;
const say = (s) => console.log(`${new Date().toISOString().slice(0, 19)}Z  ${s}`);
const scoreFile = (p) => { const r = latestRun(p, undefined, true); return r ? path.join(projectsDir, p, 'runs', r.dir, 'surge-score.json') : null; };
let failed = 0;
for (const [i, p] of queue.entries()) {
  const k = i + 1, t0 = Date.now();
  if (scoreFile(p) && fs.existsSync(scoreFile(p))) { say(`[${k}/${N}] job ${k} of ${N}: ${p} already scored, skipped`); continue; }
  say(`[${k}/${N}] job ${k} of ${N}: ${p}`);
  try {
    runStudy(p, expandJobs({ storms: [{ label: 'Surge', stormSrc: 'current', inputs: {} }] }), { url });
    const r = spawnSync(process.execPath, [path.join(here, 'score.mjs'), p], { encoding: 'utf8' }); process.stdout.write(r.stdout || ''); if (r.status !== 0) throw new Error(`scorer: ${(r.stderr || '').slice(0, 300)}`);
    say(`[${k}/${N}] job ${k} done in ${Math.round((Date.now() - t0) / 1000)} s`);
  } catch (e) { failed++; say(`[${k}/${N}] job ${k} FAILED: ${e.message}`); }
}
say(failed ? `${failed} of ${N} failed` : 'ALL_DONE'); console.log(`rc=${failed ? 1 : 0}`); process.exit(failed ? 1 : 0);
