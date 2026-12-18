// FloodSim/EXP-2026-144 diagnostic (no level read, no run filed): where the page's main thread goes after Run on a project that
// stalls before its fill (Pennypack "RT-3 01467048 A area": 23 min at one core, GPU idle, no "River inflow" line, runs -0015/-0017).
// Opens the project as c8/exp135/run.mjs does, starts the V8 sampling profiler, clicks Run, samples for PROFILE_S seconds (default
// 240), stops the profiler (waiting up to STOP_WAIT_S, default 120 s, for the main thread to answer) and closes. CPU_ONLY=1 runs
// headless on SwiftShader (no GPU). Writes <out>/profile-summary.json (top 40 functions by self time and by total time, with
// file:line, plus the app log lines since Run with metre values blanked) and <out>/run.cpuprofile (the raw profile).
//   node profile144.mjs "<project>" --out <dir>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url)), argv = process.argv.slice(2), p = argv[0], out = argv[argv.indexOf('--out') + 1];
const S = Number(process.env.PROFILE_S || 240), STOP_S = Number(process.env.STOP_WAIT_S || 120), CPU = process.env.CPU_ONLY === '1', say = (s) => console.log(`${new Date().toISOString()}  ${s}`);
fs.mkdirSync(out, { recursive: true });
const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
// CPU_ONLY=1: SwiftShader's CPU WebGPU, headless, so no GPU is used (the stall is one main-thread job, GPU idle)
const page = await openBrowser({ headed: !CPU, ...(CPU ? { flags: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader'] } : {}), onConsole: (line, type) => { if (type === 'error' || type === 'exception') say(`[page] ${line.slice(0, 200)}`); } });
try {
  await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`); say(`${p}: opening`);
  for (let i = 0; ; i++) { if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)`)) break; if (i > 900) throw new Error('not ready after 15 min'); await sleep(1000); }
  await sleep(5000); const n0 = await page.evaluate(`document.getElementById('log').children.length`);
  await page.send('Profiler.enable'); await page.send('Profiler.setSamplingInterval', { interval: CPU ? 10000 : 2000 }); await page.send('Profiler.start');
  await page.evaluate(`document.getElementById('runBtn').click(), 1`); const t0 = Date.now(); say(`Run clicked; profiling ${S} s`);
  await sleep(S * 1000);
  const { profile } = await Promise.race([page.send('Profiler.stop'), sleep(STOP_S * 1000).then(() => { throw new Error(`Profiler.stop did not answer in ${STOP_S} s (main thread blocked)`); })]); say(`profiler stopped after ${Math.round((Date.now() - t0) / 1000)} s; ${profile.nodes.length} nodes, ${profile.samples.length} samples`);
  fs.writeFileSync(path.join(out, 'run.cpuprofile'), JSON.stringify(profile));
  const byId = new Map(profile.nodes.map(n => [n.id, n])), self = new Map(), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const dts = profile.timeDeltas ?? [], key = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
  const tot = new Map();
  profile.samples.forEach((id, i) => { const dt = (dts[i + 1] ?? dts[i] ?? 0) / 1000; const n = byId.get(id); self.set(key(n), (self.get(key(n)) ?? 0) + dt);
    const seen = new Set(); for (let q = id; q != null; q = parent.get(q)) { const k = key(byId.get(q)); if (seen.has(k)) continue; seen.add(k); tot.set(k, (tot.get(k) ?? 0) + dt); } });
  const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, ms]) => ({ fn: k, ms: Math.round(ms) }));
  const logs = (await Promise.race([page.evaluate(`[...document.getElementById('log').children].slice(${n0}).map(e => e.textContent.slice(0, 240))`).catch(() => []), sleep(30000).then(() => ['(page busy: log not read)'])])).map(l => l.replace(/-?\d+(\.\d+)?\s?m(?![³²\w\/])/g, '# m'));
  fs.writeFileSync(path.join(out, 'profile-summary.json'), JSON.stringify({ project: p, profiledS: S, samples: profile.samples.length, self: top(self), total: top(tot), logSinceRun: logs }, null, 1));
  say(`top self: ${top(self).slice(0, 8).map(x => `${x.fn} ${x.ms} ms`).join(' | ')}`);
} finally { await Promise.race([page.close().catch(() => {}), sleep(15000)]); killTree(server); }
process.exit(0);
