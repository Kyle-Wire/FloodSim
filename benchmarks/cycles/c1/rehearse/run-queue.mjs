// Cycle 1 rehearsal queue (CANDIDATE.md A4): a copy of benchmarks/rating/run-queue.mjs (untouched; RT-3 uses its
// copies), changed where marked "c1:": waits for the BED-1 carve on variants with F1 on, prints "[n/N]" and "job n of N"
// lines for SPARC Live, and scores each filed run with rehearse/score.mjs on tool fields only (--f4, no levels).
//   node benchmarks/cycles/c1/rehearse/run-queue.mjs "C1 05485605 main" "C1 05485605 cand" … [--url …]
// Runs RT-1 projects one after another in a visible Chrome/Edge window (tools/headless.mjs, headed, no background
// throttling), clicking Run once per project, printing the app's log as it goes, and scoring each run when it is filed.
//   node benchmarks/rating/run-queue.mjs "RT-1 08183978 B" "RT-1 06709530 A" … [--url http://localhost:8768]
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
const queue = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--url');
const stamp = () => new Date().toLocaleTimeString();
const say = (s) => console.log(`${stamp()}  ${s}`);

let server = null;
if (!base) {
  const port = await freePort();
  server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
  base = `http://localhost:${port}`;
}
const page = await openBrowser({ headed: true, onConsole: (line, type) => { if (type === 'error' || type === 'exception' || /GPU error|device lost/i.test(line)) say(`[page] ${line}`); } });
const runsOf = (p) => { const d = path.join(projectsDir, p, 'runs'); return fs.existsSync(d) ? fs.readdirSync(d).filter(x => /^2/.test(x)) : []; };

let job = 0;
for (const p of queue) {
  job++; say(`[${job}/${queue.length}] job ${job} of ${queue.length}: ${p}`); // c1: SPARC Live progress
  const before = new Set(runsOf(p));
  say(`${p}: opening`);
  await page.navigate(`${base}/app/map.html?project=${encodeURIComponent(p)}`);
  // Configuration B carves the channel after the project opens, and that resets the run: a click before it is lost.
  const carves = / cand(-F[2367])?$/.test(p); // c1: every variant with F1 (BED-1 carve) on
  for (let i = 0; ; i++) {
    if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)
      && (${!carves} || [...document.getElementById('log').children].some(e => /^Channel bathymetry/.test(e.textContent)))`)) break;
    if (i > 600) throw new Error(`${p}: not ready after 10 min`);
    await sleep(1000);
  }
  await sleep(5000);
  await page.evaluate(`document.getElementById('runBtn').click(), 1`);
  say(`${p}: Run clicked`);
  // the run must show it started within 10 min: a fill line (one per simulated hour) or the clock running
  const started = async () => page.evaluate(`window.__floodsim.run?.playing || [...document.getElementById('log').children].some(e => /^Fill: /.test(e.textContent))`).catch(() => false);
  for (let i = 0; i < 20 && !(await started()); i++) await sleep(30e3);
  if (!(await started())) throw new Error(`${p}: no fill progress or running clock 10 min after Run`);
  let seen = 0, filed = null;
  for (;;) {
    await sleep(30e3);
    if (page.crashed()) throw new Error(`${p}: ${page.crashed()}`);
    const log = await page.evaluate(`[...document.getElementById('log').children].map(e => e.textContent.slice(0, 220))`).catch(() => []);
    for (const l of log.slice(seen)) if (/Fill|steady|River inflow|unavailable|defaults|error|failed|Saved|filed|run/i.test(l)) say(`  ${l}`);
    seen = Math.max(seen, log.length);
    const t = await page.evaluate(`window.__floodsim.run?.t ?? 0`).catch(() => 0);
    if (t > 0 && Math.floor(t / 3600) !== Math.floor((t - 30 * 40) / 3600)) say(`  model time ${(t / 3600).toFixed(1)} h`);
    const fresh = runsOf(p).filter(d => !before.has(d)).sort().at(-1);
    if (fresh) {
      const d = path.join(projectsDir, p, 'runs', fresh), s = path.join(d, 'summary.json');
      if (fs.existsSync(path.join(d, 'gauge_cells.json')) && fs.existsSync(s) && Date.now() - fs.statSync(s).mtimeMs > 15e3) { filed = fresh; break; }
    }
  }
  say(`${p}: filed ${filed}`);
  // c1: tool fields only (rehearse/score.mjs without --levels); levels are compared once all runs are in (REHEARSAL.md)
  const r = spawnSync(process.execPath, [path.join(root, 'benchmarks', 'cycles', 'c1', 'rehearse', 'score.mjs'), path.join(projectsDir, p, 'runs', filed), path.join(projectsDir, p, 'rt1.json'), '--f4'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(projectsDir, p, 'runs', filed, 'c1-tool-fields.json'), r.stdout);
  console.log(r.stdout + r.stderr);
}
say('queue done'); console.log('ALL_DONE'); // c1: SPARC Live
await page.close(); killTree(server); process.exit(0);
