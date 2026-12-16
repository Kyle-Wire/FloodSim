// EXP-2026-310 (tidal cycle 3), build only: opens the edgemere box with a stubbed GPU (no device, no solver) in the scratch
// worktree FloodSim-b310 (branch head acc8025 + read-only hooks + ponding's gutterDrop hunk, see instrument.patch), then
// builds the drain network four ways: H = head's own drain code, options off; i = CR settings (patched code, options off);
// ii = i + outfallCity + outfallReach 75; iii = ii + gutterDrop 0.3. Writes raw/<tag>.inp and raw/edgemere-310.json.
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { join } from 'node:path';
const root = 'C:/Users/kylew/sparc-scratch/tidal-c3/FloodSim-b310', O = 'C:/Users/kylew/sparc-scratch/tidal-c3/exp310/', LOG = 'C:/Users/kylew/sparc-live/logs/Flood--tidal-c3.log';
const log = s => { console.log(s); fs.appendFileSync(LOG, `${new Date().toISOString().slice(0, 19)}Z ${s}\n`); };
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///' + root + '/tools/headless.mjs');
const SENSOR = [-73.7678, 40.5966]; // Beach 35 St FloodNet sensor position (lon, lat) from the brief; no depth is read
const PAGE = `(async()=>{
 const X=__t310,{model,run}=X,fine=model.fine,f=model.f,W=fine.nx,H=fine.ny,dx=fine.dx,$=id=>document.getElementById(id);
 const set=(city,reach)=>{$('outfallCity').checked=city;$('outfallReach').value=String(reach)};
 const INP=n=>X.toINP(n,fine,{durationS:7200,title:'EXP-706 build check',pressurise:true}); // Core A1's exact toINP call, so hashes compare
 const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
 const mk=()=>X.makeNetwork(run.c,run.F), water=X.shoreMask();
 set(false,50); globalThis.__extraOpts=null; globalThis.__synFn=(...a)=>X.head.synthNetwork(...a); const nH=mk(); globalThis.__synFn=null;
 const n1=mk(); set(true,75); const n2=mk(); globalThis.__extraOpts={gutterDrop:0.3}; const n3=mk(); globalThis.__extraOpts=null; set(false,50);
 const sp=X.toCells(fine,[${JSON.stringify(SENSOR)}])[0];
 const zAt=p=>f.z[Math.min(H-1,Math.max(0,Math.floor(p[1])))*W+Math.min(W-1,Math.max(0,Math.floor(p[0])))];
 const dump=n=>({stats:n.stats,
  nodes:n.nodes.map(a=>({...a,streetZ:zAt(a.p)})),pipes:n.pipes,
  inlets:n.inlets.map(g=>{const nd=n.nodes[g.node],fx=g.fineCell%W,fy=(g.fineCell/W)|0;return {...g,nodeName:nd.name,z:f.z[g.fineCell],zNode:zAt(nd.p),drop:zAt(nd.p)-f.z[g.fineCell],water:!!water[g.fineCell],
   distSensor:Math.hypot(fx+0.5-sp[0],fy+0.5-sp[1])*dx,distNode:Math.hypot(fx+0.5-nd.p[0],fy+0.5-nd.p[1])*dx}})});
 const hs={H:await sha(INP(nH)),i:await sha(INP(n1)),ii:await sha(INP(n2)),iii:await sha(INP(n3))};
 return {solver:!!run.solver,settings:Object.fromEntries(['shoreOutfalls','shoreLow','downspout','csoOn','localTail','tideSite','designAri','spacing','dxSel','twoWay','csoGates','infraAddInlets','stageNet','outfallCity','outfallReach'].map(k=>[k,$(k)?($(k).type==='checkbox'?$(k).checked:$(k).value):null])),
  utilityData:X.utilityData(),util:{name:model.util?.utility?.name??null,combined:model.util?.combined??null,inlets:model.util?.inlets?.length??0,outfalls:model.util?.outfalls?.length??0},
  fine:{nx:W,ny:H,dx,x0:fine.x0,y1:fine.y1,zone:fine.zone},F:run.F,sensorCell:sp,waterCells:water.reduce((a,b)=>a+(b?1:0),0),hash:hs,
  nets:{H:dump(nH),i:dump(n1),ii:dump(n2),iii:dump(n3)},inp:{H:INP(nH),i:INP(n1),ii:INP(n2),iii:INP(n3)},log:$('log')?.innerText?.slice(-5000)}})()`;
const t0 = Date.now(); let page, srv;
log('[2/2] EXP-310 edgemere build-only (CPU, stub GPU, no solver) started');
try {
  const port = await freePort();
  srv = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port), FLOODSIM_PROJECTS: O + 'projects', FLOODSIM_OSM_DIR: 'C:/Users/kylew/sparc-data/osm' }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr.on('data', d => process.stdout.write('srv ' + d)); await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
  page = await openBrowser({ flags: ['--disable-gpu', '--enable-unsafe-swiftshader', '--disable-features=WebGPU'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log(t, l.slice(0, 300)); } });
  await page.navigate(`http://localhost:${port}/app/map.html?project=T310-edgemere&utilities=all`);
  let d = null; while (!d) { if (Date.now() - t0 > 14 * 60e3) throw Error('not built in 14 min'); if (page.crashed()) throw Error(page.crashed()); await sleep(2000); d = await page.evaluate('window.__batchDone??null').catch(() => null); }
  if (!d.ok) throw Error(d.error);
  for (let i = 0; i < 60 && !(await page.evaluate('!!__t310.run?.net')); i++) await sleep(1000);
  for (let i = 0; i < 90 && !(await page.evaluate('(__t310.model?.util?.inlets?.length??0)>0')); i++) await sleep(1000);
  console.log('util', await page.evaluate('JSON.stringify({u:!!__t310.model?.util,m:!!__t310.model,fm:!!__floodsim.model,mu:__floodsim.model?.util?.inlets?.length,net:__t310.run?.net?.nodes?.length,st:__t310.run?.net?.stats,log:document.getElementById("log")?.innerText?.slice(-1500)})'));
  if (!(await page.evaluate('(__t310.model?.util?.inlets?.length??0)>0'))) throw Error('city data did not load (synthetic fallback): stop, no control'); // compound A11
  const n = await page.evaluate(`(async()=>{window.__r=JSON.stringify(await ${PAGE});return window.__r.length})()`);
  let o = ''; for (let i = 0; i < n; i += 4e6) o += await page.evaluate(`window.__r.slice(${i},${i + 4e6})`);
  const x = JSON.parse(o); for (const v of ['H', 'i', 'ii', 'iii']) fs.writeFileSync(O + `raw/edgemere-${v}.inp`, x.inp[v]); delete x.inp;
  fs.writeFileSync(O + 'raw/edgemere-310.json', JSON.stringify(x));
  log(`[2/2] EXP-310 builds done in ${Math.round((Date.now() - t0) / 1000)} s: util ${x.util.inlets} inlets / ${x.util.outfalls} outfalls, solver ${x.solver}, sha i ${x.hash.i.slice(0, 8)} ii ${x.hash.ii.slice(0, 8)} iii ${x.hash.iii.slice(0, 8)}`);
} catch (e) { log('EXP-310 build FAILED: ' + e.message); process.exitCode = 1; } finally { await page?.close(); killTree(srv); }
