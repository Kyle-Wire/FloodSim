// RT-4 step 3 (EXP-2026-108): EXP-2026-700's gauge-cell probe (benchmarks/cycles/c3/exp700/gauge-cell-probe.mjs) on
// software WebGPU (SwiftShader, CPU), so the graphics card is never used. Same page, same check, no solver step, no
// level printed. It refuses to open a project unless the adapter says it is SwiftShader. Needs the checkout that has
// the core's gaugeCellWhy (--root, default ../FloodSim-probe700).
//   node benchmarks/rating/rt4/probe.mjs [--root <FloodSim checkout>] [--out probe.json] "RT-4 <id> A dry" "RT-4 <id> A" …
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2);
const take = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const root = path.resolve(take('--root', path.join(here, '..', '..', '..', '..', 'FloodSim-probe700'))), out = take('--out', null);
// CHI's wait_for_gpu.sh holds GPU jobs while a "floodsim-batch" browser runs, and other runners stop browsers of that name.
// This probe's WebGPU is software, so its browser profile is named floodsim-cpu-probe-* instead (coordinator, 12 Dec 2026);
// the gate's own GPU-load check still sees any load. The rest of tools/headless.mjs is used unchanged.
const src = fs.readFileSync(path.join(root, 'tools', 'headless.mjs'), 'utf8'), named = src.replace("'floodsim-batch-'", "'floodsim-cpu-probe-'");
if (named === src) throw new Error('tools/headless.mjs: browser profile name not found');
const tmp = path.join(fs.mkdtempSync(path.join(tmpdir(), 'rt4-headless-')), 'headless.mjs'); fs.writeFileSync(tmp, named);
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import(pathToFileURL(tmp));
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader'];
const port = await freePort();
const server = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'probe', 'no-overpass.mjs')).href, path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
let page, code = 0;
try {
  await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
  server.stdout.resume(); server.stderr.resume();
  let log = []; page = await openBrowser({ flags: FLAGS, onConsole: (l, t) => { if (t === 'exception' || t === 'error') log.push(l.slice(0, 200)); } });
  await page.navigate(`http://localhost:${port}/package.json`);
  const ad = JSON.parse(await page.evaluate(`(async () => { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); const i = a?.info; return JSON.stringify(i ? { vendor: i.vendor, architecture: i.architecture, device: i.device, description: i.description, bufMB: a.limits.maxStorageBufferBindingSize / 2 ** 20 } : null); })()`));
  console.log('adapter: ' + JSON.stringify(ad));
  if (!/swiftshader/i.test(JSON.stringify(ad))) throw new Error('the WebGPU adapter is not SwiftShader: no project opened');
  const done = out && fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : { probes: [] };
  for (const [n, p] of argv.entries()) {
    log = []; const t0 = Date.now(); let r;
    await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`);
    for (;;) {
      if (await page.evaluate(`!!(window.__floodsim?.run?.c && window.__floodsim?.model?.fine)`).catch(() => false)) break;
      if (Date.now() - t0 > 900e3 || page.crashed()) { r = { error: page.crashed() ?? 'not open after 15 min', sizeNote: await page.evaluate(`document.getElementById('sizeNote')?.textContent`).catch(() => null), log: log.slice(-3) }; break; }
      await sleep(1000);
    }
    r ??= JSON.parse(await page.evaluate(`(async () => {
      const W = await import('/src/waterlevels.js'), S = await import('/src/steady.js'), f = window.__floodsim, r = f.run, c = r.c, F = r.F, fine = f.model.fine;
      const sd = S.parseSteady(document.getElementById('steadyTest')?.value); if (!sd?.gauge) return JSON.stringify({ error: 'no steadyTest gauge' });
      const g = sd.gauge, k = W.cellAt(fine, c, F, g.lon, g.lat), why = W.gaugeCellWhy(c, k), cs = F * fine.dx, q = why ? W.nearestOpenCell(c, k, 100 / cs) : null, o = f.model.osm ?? {};
      return JSON.stringify({ site: g.site, cellM: cs, k, why, open: q ? { m: +(q.d * cs).toFixed(2) } : null, inside: !!c.inside, modelTime: r.t, osm: { buildings: o.buildings?.length, roads: o.roads?.length, waterways: o.waterways?.length } });
    })()`));
    const e = { project: p, ok: !r.error && !r.why, ...r, wallS: Math.round((Date.now() - t0) / 1000) };
    console.log(`[${n + 1}/${argv.length}] ${p}: ${e.ok ? 'OPEN' : 'NOT OK'} ${JSON.stringify(r)} ${e.wallS} s`);
    if (out) { done.probes = [...done.probes.filter(x => x.project !== p), { ...e, checked: new Date().toISOString() }]; fs.writeFileSync(out, JSON.stringify({ made: new Date().toISOString(), adapter: ad, probes: done.probes }, null, 1)); }
  }
} catch (e) { console.log('PROBE FAILED: ' + e.message); code = 1; }
finally { await page?.close(); killTree(server); }
process.exit(code);
