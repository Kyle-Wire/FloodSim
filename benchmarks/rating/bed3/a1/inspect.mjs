// BED-3 A1 carve check (no solver run): opens each A1 project, waits for the carve, and reads the carve from the page
// (window.__floodsim.model.bathy): per reach the cells, volume, D8 area, W, D, bank, centre depth and distance to the
// gauge; at the gauge, the carved width (carved cells within 25 m of the gauge's nearest carved cell / 50 m) against the
// measured W, and the lidar's flatness around it. A carve only 1-2 cells wide on a channel 5-17 m wide is a trench (the
// flatWater mask followed the OSM line because the lidar water is not hydro-flattened), not a channel.
//   node benchmarks/rating/bed3/a1/inspect.mjs [--out file.json]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const argv = process.argv.slice(2), oi = argv.indexOf('--out');
const SITES = ['09143000', '04276842', '01115276', '05063398'];
const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
const page = await openBrowser({ headed: false });
const out = [];
for (const id of SITES) for (const v of ['O', 'L']) {
  const p = `BED3-A1 ${id} ${v}`, rt1 = JSON.parse(fs.readFileSync(path.join(projectsDir, p, 'rt1.json'), 'utf8'));
  await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`);
  for (let j = 0; ; j++) {
    if (await page.evaluate(`!!window.__floodsim?.model?.bathy && [...document.getElementById('log').children].some(e => /^Channel bathymetry/.test(e.textContent))`)) break;
    if (j > 600) throw new Error(`${p}: no carve after 10 min`);
    await sleep(1000);
  }
  const r = await page.evaluate(`(() => {
    const m = window.__floodsim.model, f = m.fine, nx = f.nx, ny = f.ny, dx = f.dx, dz = m.bathy.dz, zl = m.zLidar;
    const [gx, gy] = ${JSON.stringify(rt1.gaugeXY)}, gi = (gx - f.x0) / dx, gj = (f.y1 - gy) / dx;
    // nearest carved cell to the gauge, and the reach (component) it is in
    let gk = -1, bd = Infinity; const R = Math.ceil(300 / dx);
    for (let j = Math.max(0, (gj | 0) - R); j <= Math.min(ny - 1, (gj | 0) + R); j++) for (let i = Math.max(0, (gi | 0) - R); i <= Math.min(nx - 1, (gi | 0) + R); i++) { const k = j * nx + i; if (dz[k] > 0) { const d = Math.hypot(i + .5 - gi, j + .5 - gj); if (d < bd) { bd = d; gk = k; } } }
    let carved = 0, vol = 0; for (let k = 0; k < dz.length; k++) if (dz[k] > 0) { carved++; vol += dz[k] * dx * dx; }
    const near = []; if (gk >= 0) { const ci = gk % nx, cj = (gk / nx) | 0, r = Math.ceil(25 / dx);
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const k = j * nx + i; if (Math.hypot(i - ci, j - cj) * dx <= 25) near.push(k); } }
    const nc = near.filter(k => dz[k] > 0), zw = nc.map(k => zl[k]), zall = near.map(k => zl[k]).sort((a, b) => a - b);
    const flatShare = near.length ? near.filter(k => Math.abs(zl[k] - zl[gk]) <= 0.02).length / near.length : null;
    return { grid: [nx, ny, dx], carvedCells: carved, carvedM3: Math.round(vol), gaugeToCarveM: +(bd * dx).toFixed(1),
      atGauge: { carvedCellsWithin25m: nc.length, carvedWidthM: +(nc.length * dx * dx / 50).toFixed(2), maxDzM: nc.length ? +Math.max(...nc.map(k => dz[k])).toFixed(2) : null,
        lidarRangeOnCarveM: zw.length ? +(Math.max(...zw) - Math.min(...zw)).toFixed(3) : null, lidarP10P90Within25mM: zall.length ? [+zall[zall.length * .1 | 0].toFixed(2), +zall[zall.length * .9 | 0].toFixed(2)] : null,
        shareWithin2cmOfWater: flatShare && +flatShare.toFixed(3) },
      reaches: m.bathy.comps.map(c => ({ cells: c.cells, m3: Math.round(c.volume), areaKm2: +c.areaKm2.toFixed(2), W: +c.W.toFixed(2), D: +c.D.toFixed(3), bank: +c.bank.toFixed(2), dc: +c.dc.toFixed(2) }))
        .sort((a, b) => b.m3 - a.m3) };
  })()`);
  const row = { project: p, site: id, variant: v, ...r };
  out.push(row);
  console.log(`${p}: carved ${r.carvedCells} cells, ${r.carvedM3} m³; at the gauge ${r.atGauge.carvedWidthM} m wide (max ${r.atGauge.maxDzM} m deep), lidar range on the carve ${r.atGauge.lidarRangeOnCarveM} m, ${Math.round(100 * (r.atGauge.shareWithin2cmOfWater ?? 0))} % of cells within 25 m are within 2 cm of the water; top reaches ${JSON.stringify(r.reaches.slice(0, 3))}`);
}
const file = oi >= 0 ? argv[oi + 1] : path.join(path.dirname(fileURLToPath(import.meta.url)), 'inspect.json');
fs.writeFileSync(file, JSON.stringify({ made: new Date().toISOString(), rows: out }, null, 1));
console.log('wrote', file);
await page.close(); killTree(server); process.exit(0);
