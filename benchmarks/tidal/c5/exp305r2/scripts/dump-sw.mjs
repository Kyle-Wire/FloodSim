// Path check, step 1: open a finished tidal project headless (build only, no run) and write the model's own 1 m layers
// to <project>/pathcheck/: ground z (conditioned terrain as the solver's coarsen() reads it), building and road masks,
// NLCD class, plus the water-level edge settings. CPU work in the browser; no solver step is taken.
//   node benchmarks/tidal/pathcheck/dump.mjs TIDE-hamilton-2024-11-15 [TIDE-...]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../tools/headless.mjs';
import { projectsDir } from '../../../tools/suite.mjs';
const root = fileURLToPath(new URL('../../..', import.meta.url));
const port = await freePort();
const server = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
// the browser and the server are always closed, also when a step throws (an orphan headless browser named
// floodsim-batch-* holds wait_for_gpu.sh's queue: 10 Dec 2026, a socket error left one for 80 min)
let page = null;
const quit = (code) => { Promise.resolve(page?.close()).catch(() => {}).finally(() => { killTree(server); process.exit(code); }); };
process.on('uncaughtException', (e) => { console.error(e); quit(1); });
process.on('unhandledRejection', (e) => { console.error(e); quit(1); });
for (const folder of process.argv.slice(2)) {
  try {
  page = await openBrowser({ flags: ['--disable-gpu', '--enable-unsafe-swiftshader', '--disable-features=WebGPU'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log('  page:', l.slice(0, 200)); } });
  await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(folder)}`);
  const t0 = Date.now(); let ok = false;
  while (Date.now() - t0 < 20 * 60e3) { await sleep(3000); ok = await page.evaluate('!!(window.__floodsim?.model?.f?.z && window.__batchDone)').catch(() => false); if (ok) break; }
  if (!ok) { console.log(`${folder}: model not built in 20 min`); continue; }
  // big layers go over the DevTools socket in 2 MB base64 slices (one 10 MB answer closes the socket)
  const pull = async (expr) => {
    const n = await page.evaluate(`(() => { const a = ${expr}; if (!a) return 0; const u = a instanceof Uint8Array ? a : new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); window.__pc = btoa(s); return window.__pc.length; })()`);
    if (!n) return null; let s = '';
    for (let i = 0; i < n; i += 2e6) s += await page.evaluate(`window.__pc.slice(${i}, ${i + 2e6})`);
    return Buffer.from(s, 'base64');
  };
  const b64 = (name) => pull(`window.__floodsim.model.f.${name}`);
  const meta = await page.evaluate(`(() => { const m = window.__floodsim.model; return { grid: m.fine.toJSON(), curb: m.curb, stats: m.f.stats, waterways: (m.osm.waterways||[]).map(w => ({ kind: w.kind, name: w.name ?? null, n: w.line.length })), nlcd: !!m.nlcd }; })()`);
  const out = join(projectsDir, folder, 'pathcheck'); mkdirSync(out, { recursive: true });
  for (const [k, file] of [['z', 'z.f32'], ['bld', 'bld.u8'], ['road', 'road.u8']]) { const b = await b64(k); if (b) writeFileSync(join(out, file), b); }
  const nl = await pull('window.__floodsim.model.nlcd && Uint8Array.from(window.__floodsim.model.nlcd)');
  if (nl) writeFileSync(join(out, 'nlcd.u8'), nl);
  writeFileSync(join(out, 'meta.json'), JSON.stringify(meta, null, 1));
  console.log(`${folder}: ${meta.grid.nx} x ${meta.grid.ny} at ${meta.grid.dx} m written to ${out} (${Math.round((Date.now() - t0) / 1000)} s)`);
  } catch (e) { console.log(`${folder}: FAILED ${e.message}`); }
  finally { await page?.close().catch(() => {}); page = null; }
}
quit(0);
