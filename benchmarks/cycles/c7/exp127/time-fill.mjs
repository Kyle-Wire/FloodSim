// EXP-2026-127 (T2 GPU, THE-COW, cap 0.5 GPU h): seconds per fill hour on the Sicklerville project, idle vs CPU-loaded host,
// K = 64 vs sized batches (fillK=sized, EXP-126). The project's steadyTest is changed IN THE PAGE ONLY (not saved): fill 2 h,
// no settle, so each arm is the fill alone; an arm's time = wall time from the log's "Fill: 1 of 2 h" to "Fill: 2 of 2 h"
// (one fill hour after start-up). Checkpoints are switched off in the page (ckEvery 100000 min) so the project's kept
// checkpoints are never touched; no run is filed (each arm is reset right after its fill). No level is printed.
//   node benchmarks/cycles/c7/exp127/time-fill.mjs "RT-3 01410784 A peaks rising" --out <dir> [--cap-s 1800] [--arms idle64,idleK,load64,loadK]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url));
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const proj = argv[0], out = opt('--out', '.'), cap = Number(opt('--cap-s', 1800)), arms = opt('--arms', 'idle64,idleK,load64,loadK').split(',');
const t0 = Date.now(), used = () => (Date.now() - t0) / 1000, say = (s) => console.log(`${new Date().toISOString()}  [${used().toFixed(0)} s]  ${s}`);
fs.mkdirSync(out, { recursive: true });
const cpuPct = async () => new Promise(res => { const a = os.cpus(); setTimeout(() => { const b = os.cpus(); let idle = 0, tot = 0;
  b.forEach((c, i) => { for (const k of Object.keys(c.times)) { const d = c.times[k] - a[i].times[k]; tot += d; if (k === 'idle') idle += d; } }); res(100 * (1 - idle / tot)); }, 10e3); });

const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
const base = `http://localhost:${port}/app/map.html?project=${encodeURIComponent(proj)}`;
const page = await openBrowser({ headed: true, onConsole: (line, type) => { if (type === 'error' || type === 'exception' || /GPU error|device lost/i.test(line)) say(`[page] ${line.slice(0, 200)}`); } });
await page.navigate(base);
for (let i = 0; !(await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)`)); i++) { if (i > 600) throw new Error('not ready after 10 min'); await sleep(1000); }
await sleep(5000);
const st0 = JSON.parse(await page.evaluate(`document.getElementById('steadyTest').value`));
const st = { ...st0, fill: { ...st0.fill, hours: 2 } }; delete st.settle;
say(`project open; fill at ${st0.fill.q} m3/s (project: ${st0.fill.hours} h + settle ${st0.settle ? 'on' : 'off'}); arms: ${arms.join(', ')}; cap ${cap} s`);
await page.evaluate(`(() => { const e = document.getElementById('ckEvery'); if (e) e.value = '100000'; document.getElementById('steadyTest').value = ${JSON.stringify(JSON.stringify(st))}; return 1; })()`);
const results = [];
let hogs = [];
const load = (on) => { if (on && !hogs.length) { const n = Math.max(1, os.cpus().length - 2); for (let i = 0; i < n; i++) hogs.push(spawn(process.execPath, ['-e', 'for(;;){}'], { stdio: 'ignore' })); say(`load on: ${n} busy loops`); }
  if (!on && hogs.length) { hogs.forEach(h => h.kill()); hogs = []; say('load off'); } };
let est = 0;
for (const arm of arms) {
  const loaded = arm.startsWith('load'), sized = arm.endsWith('K');
  if (used() + (est || 420) * (loaded ? 1.5 : 1) > cap) { say(`STOP before ${arm}: ${used().toFixed(0)} s used + estimate would pass the cap ${cap} s`); results.push({ arm, skipped: 'cap' }); continue; }
  load(false);
  if (!loaded) { let c = await cpuPct(), tries = 0; while (c > 20 && tries++ < 18) { say(`host CPU ${c.toFixed(0)} % (> 20 %): waiting for quiet`); await sleep(50e3); c = await cpuPct(); }
    if (c > 20) { say(`host never quiet (${c.toFixed(0)} %): ${arm} skipped`); results.push({ arm, skipped: 'host busy', cpu: c }); continue; } say(`host CPU ${c.toFixed(0)} % before ${arm}`); }
  else load(true);
  await page.evaluate(`(() => { const u = new URL(location.href); if (${sized}) u.searchParams.set('fillK', 'sized'); else u.searchParams.delete('fillK'); history.replaceState(null, '', u); document.getElementById('resetBtn').click(); return 1; })()`);
  await sleep(2000);
  const a0 = Date.now(); const n0 = await page.evaluate(`document.getElementById('log').children.length`);
  await page.evaluate(`document.getElementById('runBtn').click(), 1`); say(`${arm}: Run clicked (fillK ${sized ? 'sized' : '64'})`);
  const marks = {}; const cpu = [];
  for (let i = 0; ; i++) {
    await sleep(1000);
    if (page.crashed()) throw new Error(page.crashed());
    const L = await page.evaluate(`[...document.getElementById('log').children].slice(${n0}).map(e => e.textContent.slice(0, 200))`).catch(() => []);
    for (const l of L) { const m = l.match(/Fill: (\d) of 2 h/); if (m && !marks[m[1]]) { marks[m[1]] = Date.now(); say(`${arm}: ${l.replace(/[\d,.]+ m³ in/, '# m³ in')}`); }
      if (/^Fill: 2 h at/.test(l) && !marks.done) { marks.done = Date.now(); marks.doneLine = l.replace(/[\d,]+ m³ in/, '# m³ in'); } }
    if (i % 30 === 15) cpu.push(+(await cpuPct()).toFixed(0));
    if (marks.done || used() > cap) break;
    if ((Date.now() - a0) > 1500e3) { say(`${arm}: no fill end after 25 min`); break; }
  }
  await page.evaluate(`document.getElementById('resetBtn').click(), 1`).catch(() => {});
  const r = { arm, loaded, sized, startupS: marks[1] ? (marks[1] - a0) / 1000 : null, hourS: marks[1] && marks[2] ? (marks[2] - marks[1]) / 1000 : null, fillLine: marks.doneLine ?? null, cpuDuring: cpu, capHit: !marks.done };
  results.push(r); say(`${arm}: fill hour ${r.hourS ?? '-'} s (start-up ${r.startupS ?? '-'} s)`); est = Math.max(est, (Date.now() - a0) / 1000 + 10);
  if (r.capHit) break;
}
load(false);
const R = Object.fromEntries(results.filter(r => r.hourS).map(r => [r.arm, r.hourS]));
const verdict = { H1_loadSlows: R.load64 && R.idle64 ? +(R.load64 / R.idle64).toFixed(2) : null, H2_sizedSpeeds: R.idle64 && R.idleK ? +(R.idle64 / R.idleK).toFixed(2) : null };
verdict.H1 = verdict.H1_loadSlows == null ? 'not measured' : verdict.H1_loadSlows >= 1.3 ? 'holds' : 'dropped';
verdict.H2 = verdict.H2_sizedSpeeds == null ? 'not measured' : verdict.H2_sizedSpeeds >= 1.3 ? 'holds' : 'dropped';
fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify({ project: proj, commit: process.env.GIT_COMMIT ?? null, cores: os.cpus().length, wallS: used(), results, verdict }, null, 1));
say(`verdict ${JSON.stringify(verdict)}; wall ${used().toFixed(0)} s`); say('ALL_DONE');
await page.close(); killTree(server); process.exit(0);
