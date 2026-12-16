// EXP-2026-700 probe: open a steady-flow test project (no run) and say whether its gauge's own solver cell can be
// watched, and why not (a wall, outside the area, off the grid), with the nearest open cell. Prints no water level.
// Light: it builds the project as the app does on open, no solver steps. Run where the project lives (THE-COW).
//   node benchmarks/cycles/c3/exp700/gauge-cell-probe.mjs "RT-3 03080000 A dry" ["RT-3 10140700 A dry" …]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../../../tools/headless.mjs';

const root = fileURLToPath(new URL('../../../..', import.meta.url));
const port = await freePort();
const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server/server.mjs');
const page = await openBrowser({});
for (const p of process.argv.slice(2)) {
  await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(p)}`);
  for (let i = 0; ; i++) {
    if (await page.evaluate(`!!(window.__floodsim?.run?.c && window.__floodsim?.model?.fine)`).catch(() => false)) break;
    if (i > 900) { console.log(`${p}: not open after 15 min`); break; }
    await sleep(1000);
  }
  const r = await page.evaluate(`(async () => {
    const W = await import('/src/waterlevels.js'), S = await import('/src/steady.js'), f = window.__floodsim, r = f.run, c = r.c, F = r.F, fine = f.model.fine;
    const sd = S.parseSteady(document.getElementById('steadyTest')?.value); if (!sd?.gauge) return { error: 'no steadyTest gauge' };
    const g = sd.gauge, k = W.cellAt(fine, c, F, g.lon, g.lat), why = W.gaugeCellWhy(c, k), cs = F * fine.dx;
    const q = why ? W.nearestOpenCell(c, k, 100 / cs) : null;
    return JSON.stringify({ site: g.site, cellM: cs, k, why, open: q ? { m: +(q.d * cs).toFixed(2) } : null, inside: !!c.inside });
  })()`);
  console.log(`${p}: ${r}`);
}
await page.close(); killTree(server); process.exit(0);
