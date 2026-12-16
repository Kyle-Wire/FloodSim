// Run a project's batch study headless: the study planned in the app's Batch drawer (batch.json in the project folder)
// runs job after job in headless Chrome/Edge with the machine's GPU, each run filed in the project as the app files it.
// A crash (the browser, the GPU process, the machine) loses at most the last checkpoint interval: run this again, or let
// it relaunch the browser itself (--retries), and the study carries on with the job under way from its checkpoint.
//
// Usage: node tools/batch.mjs "<project folder>" [--url http://localhost:8766] [--retries 3] [--hours 0] [--headed]
//   <project folder>  the folder's name under the projects directory (Documents/FloodSim Projects, or FLOODSIM_PROJECTS)
//   --url      reuse a running FloodSim server (default: start server/server.mjs on a free port)
//   --retries  relaunches after a browser or GPU crash, or after a build a data service failed (10 min later; default 3)
//   --hours    give up after this many hours (default 0: no limit)
//   --headed   show the browser window
//   --param k=v  add a URL setting to the app page, e.g. --param utilities=all (repeatable; FLOODSIM_URL_PARAMS="a=1&b=2"
//              in the environment adds the same for every runner that calls this, e.g. tools/suite.mjs)
//   --require  layers the build must have, else it fails before any run: utilities,buildings,roads,landcover,soils
//              (utilities=all implies utilities). A failed layer is retried like a failed build (a service may be down).
//   --check    open and build the project and load its storm, run nothing: exit 0 when the storm can run, 3 when it
//              cannot (no storm: a data fetch failed) or a --require layer is missing, 1 when the project did not open. Run it before the GPU gate.
//              Its browser starts with --disable-gpu (16 Dec 2026), so it never touches the card or the GPU queue.
// Exit code 0 when every job is done, 1 when any failed or the study could not finish.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep, GPU_FLAGS, NO_GPU_FLAGS } from './headless.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf('--' + name); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : dflt; };
const VALUED = new Set(['--url', '--retries', '--hours', '--param', '--require']), folder = argv.find((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));
if (!folder) { console.error('Usage: node tools/batch.mjs "<project folder>" [--url …] [--retries 3] [--hours 0] [--headed]'); process.exit(1); }
// URL settings for the app page (Core cycle 5, compound EXP-520: ?utilities=all could not be passed, the run fell back to
// synthetic drains and was voided). --param may repeat; FLOODSIM_URL_PARAMS adds to them.
const extra = new URLSearchParams(process.env.FLOODSIM_URL_PARAMS ?? '');
argv.forEach((a, i) => { if (a === '--param' && argv[i + 1]) { const [k, ...v] = argv[i + 1].split('='); if (k) extra.append(k, v.join('=')); } });
if (opt('require')) extra.set('require', opt('require'));
for (const k of ['project', 'batch']) extra.delete(k);
const extraQS = [...extra].length ? '&' + extra.toString() : '';
const retries = Number(opt('retries', 3)), hours = Number(opt('hours', 0)), headed = argv.includes('--headed'), check = argv.includes('--check');

let server = null, page = null;
const stamp = () => new Date().toLocaleTimeString();
async function finish(code, msg) { if (msg) console.error(msg); await page?.close().catch(() => {}); killTree(server); process.exit(code); }
process.on('SIGINT', () => finish(130, 'interrupted (the study resumes from its last checkpoint next time)'));
if (hours > 0) setTimeout(() => finish(1, `gave up after ${hours} h (the study resumes from its last checkpoint next time)`), hours * 3600e3).unref();

let base = opt('url')?.replace(/\/+$/, '');
if (!base) {
  const port = await freePort();
  server = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
  base = `http://localhost:${port}`;
}
console.log(`${stamp()}  project "${folder}" on ${base}${server ? ' (server started here)' : ''}${extraQS ? `, page settings ${extraQS.slice(1)}` : ''}`);

const t0 = Date.now();
for (let attempt = 0; attempt <= retries; attempt++) {
  if (attempt) console.log(`${stamp()}  relaunching the browser (${attempt} of ${retries}): the job under way resumes from its checkpoint`);
  // --check runs nothing, so it stays off the card (--disable-gpu): it may run before the GPU gate, beside a running job
  page = await openBrowser({ headed, flags: check ? NO_GPU_FLAGS : GPU_FLAGS, onConsole: (line, type) => { if (/^\[batch\]/.test(line) || type === 'error' || type === 'exception' || /GPU error|device lost/i.test(line)) console.log(`${stamp()}  ${line}`); } });
  await page.navigate(`${base}/app/map.html?project=${encodeURIComponent(folder)}&batch=${check ? 'check' : 'run'}${extraQS}`);
  let done = null;
  while (!done && !page.crashed()) {
    await sleep(2000);
    done = await page.evaluate('window.__batchDone ?? null').catch(() => null);
  }
  const why = page.crashed();
  await page.close(); page = null;
  if (done && check) { // --check: report and stop, no retries
    if (!done.ok) await finish(/^Required layer missing/.test(done.error) ? 3 : 1, `CHECK FAILED: ${done.error}`);
    const c = done.check; console.log(`${stamp()}  storm (${c.stormSrc}): ${c.storm ? `${c.storm.name ?? 'unnamed'}, ${c.storm.totalMM} mm over ${c.storm.durationMin} min${c.storm.wl ? `, water level ${c.storm.wl}` : ''}` : 'none'}`);
    if (c.problem) await finish(3, `CHECK: ${c.problem}. Not starting (do not pass the GPU gate).`);
    console.log(`${stamp()}  CHECK OK: the storm can run`); await finish(0);
  }
  if (done) {
    if (!done.ok && /^(Build failed|Required layer missing)/.test(done.error) && attempt < retries) { // a data service was down: wait, then open the project again
      console.log(`${stamp()}  ${done.error}: waiting 10 min, then opening the project again`); await sleep(600e3); continue;
    }
    if (!done.ok) await finish(1, `FAILED: ${done.error}`);
    if (!done.study) await finish(1, `No study in "${folder}": plan one in the app's Batch drawer and Start it (or save it), then run this again.`);
    const jobs = done.study.jobs, n = (s) => jobs.filter(j => j.status === s).length, h = ((Date.now() - t0) / 3600e3).toFixed(2);
    console.log(`\n${stamp()}  ${n('done')} of ${jobs.length} runs done in ${h} h${n('failed') ? `, ${n('failed')} failed:` : ''}`);
    for (const j of jobs.filter(j => j.status === 'failed')) console.log(`  ${j.label}: ${j.error}`);
    for (const j of jobs.filter(j => j.status === 'done')) console.log(`  ${j.label} → runs/${j.dir}`);
    await finish(n('done') === jobs.length ? 0 : 1);
  }
  console.log(`${stamp()}  ${why}`);
}
await finish(1, `FAILED: the browser crashed ${retries + 1} times`);
