// Which waterservices URLs does opening the EXP-305 project ask for? Server offline for that host (nothing sent), log misses.
import { spawn } from 'node:child_process'; import { join } from 'node:path';
const root = 'C:/Users/kylew/FloodSim-b305';
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///' + root + '/tools/headless.mjs');
const port = await freePort(); const srv = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port), FLOODSIM_OFFLINE: 'waterservices.usgs.gov', FLOODSIM_PROJECTS: 'C:/Users/kylew/sparc-scratch/tidal-c3/exp305/projects', FLOODSIM_OSM_DIR: 'C:/Users/kylew/sparc-data/osm' }, stdio: ['ignore', 'pipe', 'pipe'] });
srv.stderr.on('data', d => process.stdout.write('srv ' + d)); srv.stdout.on('data', d => { if (/offline/.test(d)) process.stdout.write('srvout ' + d); });
await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
const page = await openBrowser({ flags: ['--disable-gpu', '--disable-features=WebGPU'], onConsole: (l, t) => { if (/NWIS|Error/.test(l)) console.log('page', l.slice(0, 200)); } });
await page.navigate(`http://localhost:${port}/app/map.html?project=TIDE-edgemere-2026-04-18-B35`);
const t0 = Date.now(); let d = null; while (!d && Date.now() - t0 < 150e3) { await sleep(3000); d = await page.evaluate('window.__batchDone??null').catch(() => null); }
console.log('done', JSON.stringify(d)?.slice(0, 200)); await page.close(); killTree(srv);
