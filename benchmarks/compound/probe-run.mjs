// Run compound probe projects headless, one after another (FASTLOOP.md A4/A5). As benchmarks/tidal/run.mjs, but a
// rain-only project (no water level on the edge) is not a failure, and every run is checked with verify.mjs.
//   node benchmarks/compound/probe-run.mjs TIDE-hamilton-2023-09-29-C:rain,coast,drains [...] [--url http://localhost:8766]
// A project with a finished run is skipped. Prints "job i of n" lines for SPARC Live.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { projectsDir, runStudy, latestRun } from '../../tools/suite.mjs';
import { expandJobs, VARIANTS } from '../../src/batch.js';
import { verify } from './verify.mjs';
const argv = process.argv.slice(2), ui = argv.indexOf('--url'), url = ui >= 0 ? argv[ui + 1] : null;
const jobs = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url').map(a => a.split(':'));
let failed = 0;
const check = (f, want) => { const r = latestRun(f); if (!r) return false; const rows = verify(r.summary, want.split(',')); for (const x of rows) console.log(`  verify ${x.ok ? 'ok  ' : 'FAIL'} ${x.block}: ${x.why}`); return rows.every(x => x.ok); };
for (const [i, [f, want]] of jobs.entries()) {
  const t0 = Date.now(); console.log(`job ${i + 1} of ${jobs.length}: ${f}`);
  if (!existsSync(join(projectsDir, f, 'project.json'))) { console.log('  no such project'); failed++; continue; }
  if (latestRun(f)) { console.log('  has a finished run: skipped'); if (!check(f, want)) failed++; continue; }
  try {
    runStudy(f, expandJobs({ storms: [{ label: 'Compound replay', stormSrc: 'current', inputs: {} }], variants: [VARIANTS.base] }), { url });
    const r = latestRun(f), st = r?.summary?.storm;
    console.log(`job ${i + 1} done in ${Math.round((Date.now() - t0) / 1000)} s: ${r ? r.dir : 'NO finished run'}; rain ${st?.totalMM ?? st?.total ?? '?'} mm; ${st?.waterLevel ? `tide from ${st.waterLevel.station}, peak ${Math.max(...st.waterLevel.m).toFixed(2)} m` : 'no water level'}`);
    if (!r || !check(f, want)) failed++;
  } catch (e) { console.log(`job ${i + 1} FAILED after ${Math.round((Date.now() - t0) / 1000)} s: ${e.message}`); failed++; }
}
process.exit(failed ? 1 : 0);
