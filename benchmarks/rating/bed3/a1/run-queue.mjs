// BED-3 A1 (../PROTOCOL.md): the A1 jobs one after another (A2: 4 sites, 8 jobs). ../../run-queue.mjs copied, with these changes:
//   - the queue is fixed (A1 order: shortest sites first, O then L per site) and printed as "[k/8] job k of 8" and
//     "job k done in N s" lines for SPARC Live;
//   - every project carves (O and L both use the BED3 option), so Run waits for the "Channel bathymetry" log line;
//   - a project whose newest run already has rt2-score.json is skipped (resume after a drop); a run cut off mid-way
//     leaves no score and is run again;
//   - each filed run is scored with the RT-3 scorer, ../../rt2/score.mjs (Revision 8), unchanged.
//   node benchmarks/rating/bed3/a1/run-queue.mjs [--url http://localhost:8768]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const argv = process.argv.slice(2), ui = argv.indexOf('--url');
let base = ui >= 0 ? argv[ui + 1] : null;
const SITES = ['09143000', '04276842', '01115276', '05063398']; // A2 (PROTOCOL.md): GPU budget ~8 h; VA, KY skipped
const queue = SITES.flatMap(s => [`BED3-A1 ${s} O`, `BED3-A1 ${s} L`]), N = queue.length;
const stamp = () => new Date().toISOString().slice(0, 19) + 'Z';
const say = (s) => console.log(`${stamp()}  ${s}`);
const runsOf = (p) => { const d = path.join(projectsDir, p, 'runs'); return fs.existsSync(d) ? fs.readdirSync(d).filter(x => /^2/.test(x)) : []; };
const scored = (p) => runsOf(p).some(r => fs.existsSync(path.join(projectsDir, p, 'runs', r, 'rt2-score.json')));

const todo = queue.filter(p => !scored(p));
say(`A1 queue: ${N - todo.length} of ${N} already scored, ${todo.length} to run`);
let server = null, page = null;
if (todo.length) {
  if (!base) {
    const port = await freePort();
    server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
    await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
    base = `http://localhost:${port}`;
  }
  page = await openBrowser({ headed: true, onConsole: (line, type) => { if (type === 'error' || type === 'exception' || /GPU error|device lost/i.test(line)) say(`[page] ${line}`); } });
}

for (const [i, p] of queue.entries()) {
  const k = i + 1;
  if (scored(p)) { say(`[${k}/${N}] job ${k} of ${N}: ${p} already scored, skipped`); continue; }
  const t0 = Date.now(), before = new Set(runsOf(p));
  say(`[${k}/${N}] job ${k} of ${N}: ${p} opening`);
  await page.navigate(`${base}/app/map.html?project=${encodeURIComponent(p)}`);
  for (let j = 0; ; j++) {
    if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)
      && [...document.getElementById('log').children].some(e => /^Channel bathymetry/.test(e.textContent))`)) break;
    if (j > 600) throw new Error(`${p}: not ready after 10 min`);
    await sleep(1000);
  }
  const carveLog = await page.evaluate(`[...document.getElementById('log').children].map(e => e.textContent).filter(t => /Measured channel at the gauge|^Channel bathymetry|BED-3/.test(t)).map(t => t.slice(0, 300))`);
  for (const l of carveLog) say(`  ${l}`);
  await sleep(5000);
  await page.evaluate(`document.getElementById('runBtn').click(), 1`);
  say(`${p}: Run clicked`);
  const started = async () => page.evaluate(`window.__floodsim.run?.playing || [...document.getElementById('log').children].some(e => /^Fill: /.test(e.textContent))`).catch(() => false);
  for (let j = 0; j < 20 && !(await started()); j++) await sleep(30e3);
  if (!(await started())) throw new Error(`${p}: no fill progress or running clock 10 min after Run`);
  let seen = 0, filed = null, lastH = -1;
  for (;;) {
    await sleep(30e3);
    if (page.crashed()) throw new Error(`${p}: ${page.crashed()}`);
    const log = await page.evaluate(`[...document.getElementById('log').children].map(e => e.textContent.slice(0, 220))`).catch(() => []);
    for (const l of log.slice(seen)) if (/steady|error|failed|filed/i.test(l)) say(`  ${l}`);
    seen = Math.max(seen, log.length);
    const t = await page.evaluate(`window.__floodsim.run?.t ?? 0`).catch(() => 0), h = Math.floor(t / 3600);
    if (h > lastH && h % 5 === 0) { say(`  [${k}/${N}] model time ${h} h`); lastH = h; }
    const fresh = runsOf(p).filter(d => !before.has(d)).sort().at(-1);
    if (fresh) {
      const d = path.join(projectsDir, p, 'runs', fresh), s = path.join(d, 'summary.json');
      if (fs.existsSync(path.join(d, 'gauge_cells.json')) && fs.existsSync(s) && Date.now() - fs.statSync(s).mtimeMs > 15e3) { filed = fresh; break; }
      // EXP-2026-700: a finished run with no gauge_cells.json (its gauge had no watched cell) is never filed: skip it, don't wait
      if (!fs.existsSync(path.join(d, 'gauge_cells.json')) && fs.existsSync(s) && Date.now() - fs.statSync(s).mtimeMs > 60e3) { say(`${p}: FAILED, run ${fresh} saved without gauge_cells.json (the gauge had no watched cell: see the app log)`); break; }
    }
  }
  if (!filed) continue;
  say(`${p}: filed ${filed}`);
  const r = spawnSync(process.execPath, [path.join(root, 'benchmarks', 'rating', 'rt2', 'score.mjs'), p, '--run', filed], { encoding: 'utf8' });
  if (r.status !== 0 || !fs.existsSync(path.join(projectsDir, p, 'runs', filed, 'rt2-score.json'))) throw new Error(`${p}: scorer failed: ${(r.stderr || '').slice(0, 300)}`);
  say(`[${k}/${N}] job ${k} done in ${Math.round((Date.now() - t0) / 1000)} s (scored)`);
}
say('queue done');
if (page) await page.close();
killTree(server); process.exit(0);
