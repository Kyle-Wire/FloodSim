// EXP-314 ghost check (copy of compound EXP-521 ghost.mjs, paths only) runner: node ghost.mjs <state.json> <label> [T s]. CPU only (SwiftShader WebGPU, --disable-gpu).
import fs from 'node:fs'; import { spawn } from 'node:child_process';
const root = 'C:/Users/kylew/sparc-scratch/tidal-c4/FloodSim-314chk', here = 'C:/Users/kylew/sparc-scratch/tidal-c4/exp314/ghost/';
const [stateFile, label, Ts] = process.argv.slice(2), T = Number(Ts ?? 1);
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///' + root + '/tools/headless.mjs');
fs.copyFileSync(stateFile, root + '/scratch-ghost/state-' + label + '.json');
const port = await freePort(), srv = spawn(process.execPath, [root + '/server/server.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
const page = await openBrowser({ flags: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log(t, l.slice(0, 300)); } });
try {
  await page.navigate(`http://localhost:${port}/scratch-ghost/ghost.html`);
  for (let i = 0; i < 60 && !(await page.evaluate('!!window.ghostReady')); i++) await sleep(500);
  const t0 = Date.now(), n = await page.evaluate(`(async()=>{window.__r=await ghost('state-${label}.json',${T});return window.__r.length})()`);
  let o = ''; for (let i = 0; i < n; i += 4e6) o += await page.evaluate(`window.__r.slice(${i},${i + 4e6})`);
  const R = JSON.parse(o), G = JSON.parse(fs.readFileSync(here + 'grid.json')), nx = G.nx, ny = G.ny;
  const rows = [[], [], []]; // edge cells, 1 inside, 2 inside
  for (const k of G.stageCells) { const i = k % nx, j = (k / nx) | 0, inw = i === 0 ? [1, 0] : i === nx - 1 ? [-1, 0] : j === 0 ? [0, 1] : [0, -1]; for (let d = 0; d < 3; d++) rows[d].push((j + d * inw[1]) * nx + i + d * inw[0]); }
  const stat = (key, cells) => { const r = [], dd = []; let n0 = 0; for (const k of cells) { const dC = R.cpu[k] - R.h0[k], dG = R[key].h[k] - R.h0[k]; dd.push(Math.abs(R[key].h[k] - R.cpu[k])); if (Math.abs(dC) > 1e-5) r.push(dG / dC); else n0++; }
    r.sort((a, b) => a - b); dd.sort((a, b) => a - b); const q = p => r.length ? +r[Math.min(r.length - 1, Math.floor(p * r.length))].toFixed(4) : null;
    return { cells: cells.length, scored: r.length, tinyChange: n0, within2pct: r.length ? +(r.filter(x => x >= 0.98 && x <= 1.02).length / r.length).toFixed(4) : null, p05: q(.05), median: q(.5), p95: q(.95), min: q(0), max: q(.9999), maxAbsDiffM: +dd.at(-1).toExponential(3), medAbsDiffM: +dd[dd.length >> 1].toExponential(3) }; };
  const res = { label, stateT: R.t, stage: R.stage, T, cpuSteps: R.cpuSteps, gpuT: { off: R.gpuOff.t, on: R.gpuOn.t }, wall_s: (Date.now() - t0) / 1000 };
  for (const key of ['gpuOff', 'gpuOn']) res[key] = rows.map((c, d) => ({ row: d, ...stat(key, c) }));
  // per-cell table at the edge for Core
  res.cellTable = G.stageCells.map((k, m) => { const dC = R.cpu[k] - R.h0[k]; return { k, i: k % nx, j: (k / nx) | 0, h0: +R.h0[k].toFixed(5), dCpu: +dC.toExponential(4), ratioOff: Math.abs(dC) > 1e-5 ? +((R.gpuOff.h[k] - R.h0[k]) / dC).toFixed(4) : null, ratioOn: Math.abs(dC) > 1e-5 ? +((R.gpuOn.h[k] - R.h0[k]) / dC).toFixed(4) : null }; });
  fs.writeFileSync(here + `ghost-${label}.json`, JSON.stringify(res, null, 1));
  console.log(JSON.stringify({ ...res, cellTable: undefined }, null, 0));
} finally { await page.close(); killTree(srv); }
