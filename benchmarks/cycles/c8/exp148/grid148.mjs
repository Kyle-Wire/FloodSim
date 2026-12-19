// FloodSim/EXP-2026-148 (CPU only), from exp147/grid147.mjs; also writes the 1 m NLCD class grid (model.f.cls), the build's
// stream-crossing list (model.f.crossings) and channel counts, and the app log lines about crossings. Before that, as grid147: for each project, opens it headless on SwiftShader (CPU
// WebGPU), hooks GPUSolver so the app's first solver of the Run (its warm-up fill, built from the same grid as the run) is kept,
// clicks Run, and writes the solver's own 2 m bed z, Manning n and mask, the outlet cells and the control-line faces. Then closes.
// Reads no gauge level, no water surface. Same route as exp144/export_a4_hook.mjs (19 Dec), done in one go.
//   CPU_ONLY=1 node benchmarks/cycles/c8/exp148/grid148.mjs --out <dir> "<project>" ["<project>" ...]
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
    const tag = p.replace(/\W+/g, '_');
    const meta = await page.evaluate(`(() => { const s = window.__a4.s, F = window.__floodsim, run = F.run, fine = F.model.fine, nx = s.nx, ny = s.ny;
      const z = new Float32Array(nx * ny), n = new Float32Array(nx * ny), m = new Uint8Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = s.idx(i, j), k = j * nx + i; z[k] = s.zh[q] + s.zref; n[k] = s.Sh[q * 4 + 1]; m[k] = s.Sh[q * 4 + 2] ? 1 : 0; }
      const enc = (a) => { const u = new Uint8Array(a.buffer); let x = ''; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(x); };
      window.__a4.bin = { z: enc(z), n: enc(n), mask: enc(m) };
      return { project: ${JSON.stringify(p)}, nx, ny, cellM: s.dx, fine: { x0: fine.x0, y1: fine.y1, zone: fine.zone, dx: fine.dx }, outlet: run.outlet ? { side: run.outlet.side, cells: [...run.outlet.cells] } : null,
        lines: { defs: run.lines.defs.map(d => ({ name: d.name })), faces: run.lines.faces.map(q => ({ i: q.i, j: q.j, axis: q.axis, line: q.line, sign: q.sign })) } }; })()`);
    fs.writeFileSync(path.join(out, `grid-${tag}.json`), JSON.stringify(meta));
    for (const k of ['z', 'n', 'mask']) { const len = await page.evaluate(`window.__a4.bin.${k}.length`); let b64 = ''; for (let o = 0; o < len; o += 2000000) b64 += await page.evaluate(`window.__a4.bin.${k}.slice(${o}, ${o + 2000000})`); fs.writeFileSync(path.join(out, `grid-${tag}.${k}.bin`), Buffer.from(b64, 'base64')); }
    const extra = await page.evaluate(`(() => { const f = window.__floodsim.model.f, fine = window.__floodsim.model.fine, c = f.cls; const u = new Uint8Array(c.buffer, c.byteOffset, c.byteLength); let x = ''; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); window.__a4.cls = btoa(x);
      const ch = f.channels || {}; return { clsNx: f.nx, clsNy: f.ny, clsType: c.constructor.name, fine: { x0: fine.x0, y1: fine.y1, dx: fine.dx, zone: fine.zone },
        crossings: JSON.parse(JSON.stringify(f.crossings ?? null, (k, v) => (ArrayBuffer.isView(v) ? undefined : v))), channels: { snapped: ch.snapped, breaches: ch.breaches, bridges: ch.bridges, fills: ch.fills, offset: ch.offset, list: JSON.parse(JSON.stringify(ch.list ?? ch.sites ?? null, (k, v) => (ArrayBuffer.isView(v) ? undefined : v))) },
        log: [...document.getElementById('log').children].map(e => e.textContent).filter(t => /crossing|culvert|bridge|embankment/i.test(t)).map(t => t.slice(0, 600)) }; })()`);
    fs.writeFileSync(path.join(out, `extra-${tag}.json`), JSON.stringify(extra));
    { const len = await page.evaluate(`window.__a4.cls.length`); let b64 = ''; for (let o = 0; o < len; o += 2000000) b64 += await page.evaluate(`window.__a4.cls.slice(${o}, ${o + 2000000})`); fs.writeFileSync(path.join(out, `cls-${tag}.bin`), Buffer.from(b64, 'base64')); }
    say(`${p}: grid ${meta.nx} x ${meta.ny} written (z, n, mask; ${meta.lines.faces.length} line faces)`);
  } catch (e) { say(`${p}: FAILED ${e.message}`); } finally { try { await page.close(); } catch {} }
}
killTree(server.pid); say('ALL_DONE'); process.exit(0);
