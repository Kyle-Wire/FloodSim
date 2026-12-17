// EXP-2026-305-r2 (17 Dec) build identity before any GPU: open the run project (no URL flags; NYC basins are on by default on the run
// code) in the hook worktree, stub GPU, and hash the network the app itself built with Core A1's toINP call. Want fe923cc1.
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { join } from 'node:path';
const root = 'C:/Users/kylew/sparc-scratch/tidal-c5-305r2/FloodSim-305r2chk', P = 'C:/Users/kylew/sparc-scratch/tidal-c5-305r2/projects', O = 'C:/Users/kylew/sparc-scratch/tidal-c5-305r2/';
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///' + root + '/tools/headless.mjs');
const t0 = Date.now(); let page, srv;
try {
  const port = await freePort(); srv = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port), FLOODSIM_PROJECTS: P, FLOODSIM_OSM_DIR: 'C:/Users/kylew/sparc-data/osm' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
  page = await openBrowser({ flags: ['--disable-gpu', '--enable-unsafe-swiftshader', '--disable-features=WebGPU'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log(t, l.slice(0, 300)); } });
  await page.navigate(`http://localhost:${port}/app/map.html?project=TIDE-edgemere-2026-04-18-B35`);
  let d = null; while (!d) { if (Date.now() - t0 > 14 * 60e3) throw Error('not built in 14 min'); await sleep(2000); d = await page.evaluate('window.__batchDone??null').catch(() => null); }
  if (!d.ok) throw Error(d.error);
  for (let i = 0; i < 90 && !(await page.evaluate('!!__t305.run?.net')); i++) await sleep(1000);
  const x = JSON.parse(await page.evaluate(`(async()=>{const X=__t305,n=X.run.net,s=X.toINP(n,X.model.fine,{durationS:7200,title:'EXP-706 build check',pressurise:true});
   const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
   const n2=X.makeNetwork(X.run.c,X.run.F),s2=X.toINP(n2,X.model.fine,{durationS:7200,title:'EXP-706 build check',pressurise:true});
   const sha2=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s2)))].map(b=>b.toString(16).padStart(2,'0')).join('');
   const v=id=>{const e=document.getElementById(id);return e?(e.type==='checkbox'?e.checked:e.value):null};
   return JSON.stringify({sha,sha2,nodes:n.nodes.length,pipes:n.pipes.length,stats:n.stats,util:X.utilityData(),settings:Object.fromEntries(['histDate','tideSite','histDry','stageNet','outfallCity','outfallReach','shoreOutfalls','shoreLow','dxSel','spacing','designAri','downspout','csoOn','twoWay','localTail','gutterDrop','startStage','ckEvery','stageEdge'].map(k=>[k,v(k)])),inp:s})})()`));
  fs.writeFileSync(O + 'check-network.inp', x.inp); delete x.inp; fs.writeFileSync(O + 'check305.json', JSON.stringify(x, null, 1));
  console.log(JSON.stringify(x, null, 1).slice(0, 2500), Math.round((Date.now() - t0) / 1000) + ' s');
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await page?.close(); killTree(srv); }
