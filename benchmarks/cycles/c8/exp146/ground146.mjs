// FloodSim/EXP-2026-146 A1 (c), DEM part (CPU only, no level read): for each project, opens it headless on SwiftShader (CPU
// WebGPU), hooks GPUSolver so the app's first solver of the Run (its warm-up fill, built from the same grid as the run) is kept,
// clicks Run, and writes the gauge section's faces with the solver's own 2 m ground z of the cells on each side. Then closes.
// Reads no gauge level, no water surface. Same route as exp144/export_a4_hook.mjs (19 Dec), done in one go.
//   CPU_ONLY=1 node benchmarks/cycles/c8/exp146/ground146.mjs --out <dir> "<project>" ["<project>" ...]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from "../../../../tools/headless.mjs";

const root = fileURLToPath(new URL("../../../..", import.meta.url)), argv = process.argv.slice(2), out = argv[argv.indexOf("--out") + 1], projects = argv.filter((a, k) => a !== "--out" && argv[k - 1] !== "--out");
const say = (s) => console.log(`${new Date().toISOString()}  ${s}`);
fs.mkdirSync(out, { recursive: true });
const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
for (const p of projects) {
  const page = await openBrowser({ headed: false, flags: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader'],
    onConsole: (line, type) => { if (type === 'error' || type === 'exception') say(`[page] ${line.slice(0, 200)}`); } });
  try {
    await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`); say(`${p}: opening (SwiftShader, no GPU)`);
    for (let i = 0; ; i++) { if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)`)) break; if (i > 1800) throw new Error('not ready after 30 min'); await sleep(1000); }
    await sleep(3000);
    await page.evaluate(`(async () => { const S = await import('/src/solver-gpu.js'); window.__a4 = {}; const P = S.GPUSolver.prototype;
      for (const n of ['setDepth', 'setStage', 'advance', 'frame', 'setInletRates']) { const f = P[n]; P[n] = function (...x) { window.__a4.s ??= this; return f.apply(this, x); }; } return 1; })()`);
    await page.evaluate(`document.getElementById('runBtn').click(), 1`); say('Run clicked; waiting for the first solver');
    for (let i = 0; ; i++) { if (await page.evaluate(`!!window.__a4?.s && !!window.__floodsim.run?.lines?.defs?.length`).catch(() => false)) break; if (i > 3600) throw new Error('no solver after 60 min'); await sleep(1000); }
    const r = await page.evaluate(`(() => { const s = window.__a4.s, F = window.__floodsim, run = F.run, fine = F.model.fine, nx = s.nx, ny = s.ny;
      const Z = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny) ? null : s.zh[s.idx(i, j)] + s.zref, M = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny) ? 0 : (s.Sh[s.idx(i, j) * 4 + 2] ? 1 : 0);
      const L = run.lines.defs.findIndex(d => /gauge/i.test(d.name));
      const faces = run.lines.faces.filter(q => q.line === L).map(q => { const a = q.axis === 0 ? [q.i - 1, q.j] : [q.i, q.j - 1], b = [q.i, q.j];
        return { i: q.i, j: q.j, axis: q.axis, zA: Z(...a), zB: Z(...b), mA: M(...a), mB: M(...b) }; });
      return { project: ${JSON.stringify(p)}, nx, ny, cellM: s.dx, fine: { x0: fine.x0, y1: fine.y1, zone: fine.zone, dx: fine.dx }, line: { name: run.lines.defs[L].name, ends: run.lines.defs[L].ends }, faces }; })()`);
    fs.writeFileSync(path.join(out, `ground-${p.replace(/\W+/g, '_')}.json`), JSON.stringify(r)); say(`${p}: ${r.faces.length} gauge-section faces written`);
  } catch (e) { say(`${p}: FAILED ${e.message}`); } finally { try { await page.close(); } catch {} }
}
killTree(server.pid); say('ALL_DONE'); process.exit(0);
