// FloodSim/EXP-2026-144 A4 raw-data export, step 1 of 2 (CPU only, no level read): opens the project headless on SwiftShader
// (CPU WebGPU, no GPU), clicks Run so the app sets up its own boundary cells, waits until the solver is built, then writes the
// model's own solver-grid arrays and cell lists to <out>/app-*.{bin,json} and closes before any solving matters. Nothing here
// reads a gauge level, levels.json, gauge_cells.json or any water surface. Step 2 (export_a4.py) cuts the edge band.
//   CPU_ONLY=1 node benchmarks/cycles/c8/exp144/export_a4.mjs "<project>" --out <dir>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url)), argv = process.argv.slice(2), p = argv[0], out = argv[argv.indexOf('--out') + 1];
const say = (s) => console.log(`${new Date().toISOString()}  ${s}`);
fs.mkdirSync(out, { recursive: true });
const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
const page = await openBrowser({ headed: false, flags: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader'],
  onConsole: (line, type) => { if (type === 'error' || type === 'exception') say(`[page] ${line.slice(0, 200)}`); } });
const b64 = (expr) => `(() => { const a = ${expr}; if (!a) return null; const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); })()`;
try {
  await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`); say(`${p}: opening (SwiftShader, no GPU)`);
  for (let i = 0; ; i++) { if (await page.evaluate(`!!(window.__floodsim?.run && document.getElementById('runBtn') && !document.getElementById('runBtn').disabled)`)) break; if (i > 1800) throw new Error('not ready after 30 min'); await sleep(1000); }
  await sleep(3000);
  await page.evaluate(`document.getElementById('runBtn').click(), 1`); say('Run clicked; waiting for the solver to be built');
  const LIM = Number(process.env.BUILD_LIMIT_S || 10800), t0 = Date.now(); let seen = await page.evaluate(`document.getElementById('log').children.length`);
  const ev = (e, ms = 60000) => Promise.race([page.evaluate(e), sleep(ms).then(() => '__busy__')]);
  for (;;) {
    const ok = await ev(`!!window.__floodsim.run?.solver`).catch(() => false); if (ok === true) break;
    if ((Date.now() - t0) / 1000 > LIM) throw new Error(`solver not built after ${LIM} s`);
    const lines = await ev(`[...document.getElementById('log').children].slice(${seen}).map(e => e.textContent.slice(0, 160))`).catch(() => []);
    if (Array.isArray(lines) && lines.length) { seen += lines.length; for (const l of lines) say(`  app: ${l.replace(/-?\d+(\.\d+)?\s?m(?![³²\w\/])/g, '# m')}`); }
    else if (lines === '__busy__') say('  page busy (main thread)');
    await sleep(30000);
  }
  say('solver built; reading the model grid and boundary cells');
  const meta = await page.evaluate(`(() => { const F = window.__floodsim, m = F.model, r = F.run, s = r.solver, f = m.f, fine = m.fine, nx = s.nx, ny = s.ny;
    const at = (i, j) => s.STGh[s.idx(i, j)] === 1, stage = [];
    for (let i = 0; i < nx; i++) { if (at(i, -1)) stage.push(i); if (at(i, ny)) stage.push((ny - 1) * nx + i); }
    for (let j = 0; j < ny; j++) { if (at(-1, j)) stage.push(j * nx); if (at(nx, j)) stage.push(j * nx + nx - 1); }
    const outlet = r.outlet ? { side: r.outlet.side, cells: [...r.outlet.cells] } : null, oset = new Set(outlet?.cells ?? []);
    return { nx, ny, cellM: s.dx, F: f.F ?? null, fine: { nx: fine.nx, ny: fine.ny, dx: fine.dx, x0: fine.x0, y1: fine.y1, zone: fine.zone },
      keysF: Object.keys(f), hasInside: !!f.inside, zLen: f.z?.length, maskLen: f.mask?.length,
      stageCells: [...new Set(stage)].sort((a, b) => a - b), outlet, heldSide: document.getElementById('heldSide')?.value || null,
      heldSideCells: [...new Set(stage)].filter(k => !oset.has(k)).sort((a, b) => a - b), solverHeldSideCells: s.heldSideCells ?? f.heldSideCells ?? null,
      inflows: (r.inflow?.entries ?? []).map(e => ({ name: e.name ?? e.label ?? null, label: e.label ?? null, scale: e.scale ?? null, cells: [...e.cells] })),
      lines: { defs: (r.lines?.defs ?? []).map(d => ({ id: d.id, name: d.name, ends: d.ends, faces: d.faces })), faces: (r.lines?.faces ?? []).map(q => ({ i: q.i, j: q.j, axis: q.axis, line: q.line, sign: q.sign })) } }; })()`);
  fs.writeFileSync(path.join(out, 'app-meta.json'), JSON.stringify(meta));
  say(`grid ${meta.nx} x ${meta.ny} at ${meta.cellM} m; stage cells ${meta.stageCells.length} (outlet ${meta.outlet?.cells.length ?? 0}, other ${meta.heldSideCells.length}); inflows ${meta.inflows.map(e => `${e.name} ${e.cells.length}`).join(', ')}; lines ${meta.lines.defs.map(d => d.name).join(', ')}; f keys ${meta.keysF.join(',')}`);
  for (const [name, expr] of [['z', 'window.__floodsim.model.f.z'], ['mask', 'window.__floodsim.model.f.mask'], ['inside', 'window.__floodsim.model.f.inside']]) {
    const s = await page.evaluate(b64(expr)); if (!s) { say(`${name}: not on the grid`); continue; }
    const buf = Buffer.from(s, 'base64'); fs.writeFileSync(path.join(out, `app-${name}.bin`), buf);
    const type = await page.evaluate(`window.__floodsim.model.f.${name}.constructor.name`); fs.writeFileSync(path.join(out, `app-${name}.type`), type); say(`${name}: ${type}, ${buf.length} bytes`);
  }
} finally { await Promise.race([page.close().catch(() => {}), sleep(15000)]); killTree(server); }
process.exit(0);
