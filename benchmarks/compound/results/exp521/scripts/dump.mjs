// EXP-521 copy (FloodSim-chk521 = boska2 88febcd + PR 95). A6 copy of build520.mjs: FloodSim-chk520 (boska2 e0054b5 + PR 95 bfbd01a cherry-picked, scratch), page opened as batch.mjs --check opens it (?project=..batch=check), no utilities flag.
// EXP-2026-520 A2 build identity, CPU only: opens the CB project in FloodSim-cb520 (boska2 31cc74f) with a stubbed GPU (no device,
// no solver), dumps the drain network with Core A1's exact toINP call and hashes it. The read-only hooks are put into app/map.js
// for the build and taken out again (git checkout of that one file) before this script ends, so the run uses the clean commit.
import fs from 'node:fs'; import { spawn, execSync } from 'node:child_process'; import { join } from 'node:path';
const root='C:/Users/kylew/sparc-scratch/compound-probe/exp520/FloodSim-chk521', O='C:/Users/kylew/sparc-scratch/compound-probe/exp520/', LOG='C:/Users/kylew/sparc-scratch/compound-probe/exp521/ghost/ghost.log', P=process.argv[2]||'TIDE-edgemere-2025-10-30-CB520';
const log=s=>{console.log(s);fs.appendFileSync(LOG,`${new Date().toISOString().slice(0,19)}Z  ${s}\n`)};
const git=c=>execSync('git '+c,{cwd:root,maxBuffer:1e8}).toString();
const ORIG=fs.readFileSync(join(root,'app/map.js'));
const edit=(f,pairs)=>{let s=fs.readFileSync(join(root,f),'utf8'),crlf=s.includes('\r\n');s=s.replace(/\r\n/g,'\n');for(const [a,b] of pairs){if(s.split(a).length!==2)throw Error(f+': not exactly once: '+a);s=s.replace(a,()=>b)}fs.writeFileSync(join(root,f),crlf?s.replace(/\n/g,'\r\n'):s)};
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///'+root+'/tools/headless.mjs');
const { verify } = await import('file:///'+root+'/benchmarks/compound/verify.mjs');
edit('app/map.js',[["async function initGPU() {\n","async function initGPU() { device = { limits: { maxStorageBuffersPerShaderStage: 10, maxStorageBufferBindingSize: 2 ** 31, maxBufferSize: 2 ** 31 } }; setEngine(false, 'build-only stub: no GPU'); return;\n"],
 ["window.__floodsim = {","window.__b520 = { stageEdgeCells, sideBC, stageAt, currentStorm, makeNetwork, toINP, toCells, shoreMask, utilityData, get run() { return run; }, get model() { return model; } };\nwindow.__floodsim = {"]]);
const SENSOR=[-73.7678,40.5966];
const PAGE=`(async()=>{const X=__b520,{model,run}=X,c=run.c,F=run.F,st=X.currentStorm();
 const cells=X.stageEdgeCells(c,F,c.mask,st), bc=X.sideBC(cells?.length);
 const arr=a=>a?Array.from(a):null;
 return {nx:c.nx,ny:c.ny,F,dx:F,z:arr(c.z),mask:arr(c.mask),manning:typeof c.manning==='number'?c.manning:arr(c.manning),stageCells:Array.from(cells||[]),bc,
  wl:{t:st.wl.t,v:st.wl.v},t0:st.t0,stage0:X.stageAt(st,0),inp:''};})()`;
const t0=Date.now(); let page, srv;
log('[ghost] grid dump for the EXP-521 ghost-ratio check, stub page via batch --check path, no URL flag (CPU, stub GPU, no solver): '+P+' at FloodSim '+git('rev-parse --short HEAD').trim()+', gutterDrop off');
try{ const port=await freePort();
 srv=spawn(process.execPath,[join(root,'server','server.mjs')],{cwd:root,env:{...process.env,PORT:String(port),FLOODSIM_PROJECTS:O+'projects',FLOODSIM_OSM_DIR:'C:/Users/kylew/sparc-data/osm'},stdio:['ignore','pipe','pipe']});
 srv.stderr.on('data',d=>fs.appendFileSync(O+'raw/srv.txt',d)); srv.stdout.on('data',d=>fs.appendFileSync(O+'raw/srv.txt',d)); await waitForOutput(srv,b=>b.includes('FloodSim at'),15e3,'server');
 page=await openBrowser({flags:['--disable-gpu','--enable-unsafe-swiftshader','--disable-features=WebGPU'],onConsole:(l,t)=>{if(t==='error'||t==='exception')console.log(t,l.slice(0,300))}});
 await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(P)}&batch=check`);
 let d=null; while(!d){ if(Date.now()-t0>40*60e3) throw Error('not built in 40 min'); if(((Date.now()-t0)/1000|0)%60<2) fs.writeFileSync(O+'raw/pagelog.txt',String(await page.evaluate("document.getElementById('log')?.innerText?.slice(-3000)").catch(e=>'eval '+e.message))); if(page.crashed()) throw Error(page.crashed()); await sleep(2000); d=await page.evaluate('window.__batchDone??null').catch(()=>null);} if(!d.ok) throw Error(d.error);
 for(let i=0;i<60&&!(await page.evaluate('!!__b520.run?.net'));i++) await sleep(1000);
 for(let i=0;i<90&&!(await page.evaluate('(__b520.model?.util?.inlets?.length??0)>0'));i++) await sleep(1000);
 if(!(await page.evaluate('(__b520.model?.util?.inlets?.length??0)>0'))) throw Error('city data did not load (synthetic fallback): stop');
 const n=await page.evaluate(`(async()=>{window.__r=JSON.stringify(await ${PAGE});return window.__r.length})()`); let o=''; for(let i=0;i<n;i+=4e6) o+=await page.evaluate(`window.__r.slice(${i},${i+4e6})`);
 const x=JSON.parse(o); fs.writeFileSync('C:/Users/kylew/sparc-scratch/compound-probe/exp521/ghost/grid.json',JSON.stringify(x)); log(`[ghost] grid dumped: ${x.nx}x${x.ny}, ${x.stageCells.length} stage cells, bc ${JSON.stringify(x.bc)}`);
 log(`[A6] ${tag} build done in ${Math.round((Date.now()-t0)/1000)} s: inp sha ${x.hash.run.slice(0,8)} (rebuild same: ${x.sameAsRebuilt}), utility inlets ${x.utilityData?.utilityInlets?.hash} outfalls ${x.utilityData?.utilityOutfalls?.hash}, cityDrains ${x.verify[0].ok?'OK':'MISSING'}, stats ${x.stats.junctions}/${x.stats.pipes}/${x.stats.outfalls}`);
}catch(e){ log('build FAILED: '+e.message); process.exitCode=1 } finally { await page?.close(); killTree(srv); fs.writeFileSync(join(root,'app/map.js'),ORIG); }
