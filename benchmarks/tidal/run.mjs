// Run the tidal fast-loop projects headless, one after another (each a one-job study of the project's storm as set).
//   node benchmarks/tidal/run.mjs TIDE-hamilton-2024-11-15 [TIDE-...] [--url http://localhost:8766]
// A project with a finished run is skipped (delete its runs folder to repeat it). Prints "job i of n" lines for SPARC Live.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectsDir, runStudy, latestRun } from '../../tools/suite.mjs';
import { expandJobs, VARIANTS } from '../../src/batch.js';
const argv = process.argv.slice(2), ui = argv.indexOf('--url'), url = ui >= 0 ? argv[ui + 1] : null;
const folders = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url');
let failed = 0;
for (const [i, f] of folders.entries()) {
  const t0 = Date.now(); console.log(`job ${i + 1} of ${folders.length}: ${f}`);
  if (!existsSync(join(projectsDir, f, 'project.json'))) { console.log(`  no such project`); failed++; continue; }
  if (latestRun(f)) { console.log(`  has a finished run: skipped`); continue; }
  try {
    runStudy(f, expandJobs({ storms: [{ label: 'Tide replay', stormSrc: 'current', inputs: {} }], variants: [VARIANTS.base] }), { url });
    const r = latestRun(f), wl = r?.summary?.storm?.waterLevel;
    console.log(`job ${i + 1} done in ${Math.round((Date.now() - t0) / 1000)} s: ${r ? r.dir : 'NO finished run'}; ${wl ? `tide from ${wl.station}, peak ${Math.max(...wl.m).toFixed(2)} m` : 'NO water level on the edges'}; ${r?.summary?.storm?.label ?? ''}`);
    if (!r || !wl) failed++;
  } catch (e) { console.log(`job ${i + 1} FAILED after ${Math.round((Date.now() - t0) / 1000)} s: ${e.message}`); failed++; }
}
process.exit(failed ? 1 : 0);
