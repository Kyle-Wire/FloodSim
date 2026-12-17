// EXP-2026-129: c5/exp122/run.mjs (the EXP-122-r2 / 124 / 125 runner) copied with one change: instead of clicking Run on a
// fresh run (which fills first), it calls window.__floodsim.resumeRun() (EXP-2026-128: the run set up without its fill and the
// project's runs/_checkpoint put back, refused if the settings differ), checks the log says so, then clicks Run. The run then
// goes on from the checkpoint to its end and is filed as before. Its header:
// EXP-2026-120: c4/exp114/run-peaks.mjs copied unchanged except: the server's output goes to SERVER_LOG (env) so 429s can be
// grepped, and page console lines naming 429 / Too Many Requests are printed. Its header:
// EXP-2026-114: rt3/run-dry.mjs copied (still no scorer, metre values still blanked), with one addition: the app's data
// layer lines (land cover, OpenStreetMap, terrain) are printed once the project is ready. run-dry.mjs's filter drops
// "Land cover unavailable", so a check of its log could never see it. Original header:
// RT-3 P2 dry runs: ../run-queue.mjs copied, with two changes so no level is printed or scored (REGISTRATION.md item 5):
// the RT-1 scorer is not run when a run is filed (rt3/p2.mjs reads the steady fields instead), and metre values in the
// app's log lines are blanked before they are printed.
//   node benchmarks/rating/rt3/run-dry.mjs "RT-3 10140700 A dry" … [--url http://localhost:8768]
import { spawn } from 'node:child_process';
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
  if (process.env.SERVER_LOG) { const w = fs.createWriteStream(process.env.SERVER_LOG, { flags: 'a' }); server.stdout.on('data', d => w.write(d)); server.stderr.on('data', d => w.write(d)); }
  await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
  base = `http://localhost:${port}`;
}
const page = await openBrowser({ headed: true, onConsole: (line, type) => { if (type === 'error' || type === 'exception' || /GPU error|device lost|\b429\b|too many requests/i.test(line)) say(`[page] ${line}`); } });
const runsOf = (p) => { const d = path.join(projectsDir, p, 'runs'); return fs.existsSync(d) ? fs.readdirSync(d).filter(x => /^2/.test(x)) : []; };

for (const p of queue) {
  const before = new Set(runsOf(p));
  say(`${p}: opening`);
  await page.navigate(`${base}/app/map.html?project=${encodeURIComponent(p)}`);
  // Configuration B carves the channel after the project opens, and that resets the run: a click before it is lost.
  const carves = / B$/.test(p);
  for (let i = 0; ; i++) {
    if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)
      && (${!carves} || [...document.getElementById('log').children].some(e => /^Channel bathymetry/.test(e.textContent)))`)) break;
    if (i > 600) throw new Error(`${p}: not ready after 10 min`);
    await sleep(1000);
  }
  await sleep(5000);
  for (const l of await page.evaluate(`[...document.getElementById('log').children].map(e => e.textContent.slice(0, 220))`)) if (/land cover|openstreetmap|buildings|terrain|elevation|lidar|soil|unavailable/i.test(l)) say(`  layer: ${l.replace(/-?\d+(\.\d+)?\s?m(?![³²\w\/])/g, '# m')}`);
  const meta = await page.evaluate(`window.__floodsim.resumeRun().then(m => ({ ok: 1, t: m.t, savedUTC: m.savedUTC, wall: m.wall, commit: m.commit }), e => ({ ok: 0, err: e.message }))`);
  if (!meta.ok) throw new Error(`${p}: resume refused: ${meta.err}`);
  say(`${p}: checkpoint accepted at model time ${(meta.t / 3600).toFixed(2)} h (saved ${meta.savedUTC}, ${Math.round(meta.wall)} s of run wall time, app ${meta.commit})`);
  for (const l of await page.evaluate(`[...document.getElementById('log').children].slice(-6).map(e => e.textContent.slice(0, 220))`)) if (/Resumed|skipped|Fill/i.test(l)) say(`  ${l}`);
  await page.evaluate(`document.getElementById('runBtn').click(), 1`);
  say(`${p}: Run clicked (resumed)`);
  // the run must show it started within 10 min: a fill line (one per simulated hour) or the clock running
  const started = async () => page.evaluate(`window.__floodsim.run?.playing || [...document.getElementById('log').children].some(e => /^Fill: /.test(e.textContent))`).catch(() => false);
  for (let i = 0; i < 20 && !(await started()); i++) await sleep(30e3);
  if (!(await started())) throw new Error(`${p}: no fill progress or running clock 10 min after Run`);
  let seen = 0, filed = null;
  for (;;) {
    await sleep(30e3);
    if (page.crashed()) throw new Error(`${p}: ${page.crashed()}`);
    const log = await page.evaluate(`[...document.getElementById('log').children].map(e => e.textContent.slice(0, 220))`).catch(() => []);
    for (const l of log.slice(seen)) if (/Fill|steady|River inflow|error|failed|Saved|filed|run/i.test(l)) say(`  ${l.replace(/-?\d+(\.\d+)?\s?m(?![³²\w\/])/g, '# m')}`);
    seen = Math.max(seen, log.length);
    const t = await page.evaluate(`window.__floodsim.run?.t ?? 0`).catch(() => 0);
    if (t > 0 && Math.floor(t / 3600) !== Math.floor((t - 30 * 40) / 3600)) say(`  model time ${(t / 3600).toFixed(1)} h`);
    const fresh = runsOf(p).filter(d => !before.has(d)).sort().at(-1);
    if (fresh) {
      const d = path.join(projectsDir, p, 'runs', fresh), s = path.join(d, 'summary.json');
      if (fs.existsSync(path.join(d, 'gauge_cells.json')) && fs.existsSync(s) && Date.now() - fs.statSync(s).mtimeMs > 15e3) { filed = fresh; break; }
      // EXP-2026-107 (12 Dec): the app saves a finished run without gauge_cells.json when it drops the steady-test gauge (its cell is a
      // wall, outside the ring or off the grid); waiting for that file hung forever. Such a run is a failure, not a stall.
      if (!fs.existsSync(path.join(d, 'gauge_cells.json')) && fs.existsSync(s) && Date.now() - fs.statSync(s).mtimeMs > 60e3) { say(`${p}: FAILED, saved without gauge_cells.json`); break; }
    }
  }
  if (!filed) continue;
  say(`${p}: filed ${filed}`);
}
say('queue done');
await page.close(); killTree(server); process.exit(0);
