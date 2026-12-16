// EXP-522 copy (FloodSim-chk522 = boska2 f5001d2). EXP-521 copy (FloodSim-chk521 = boska2 88febcd + PR 95). A6 copy of build520.mjs: FloodSim-chk520 (boska2 e0054b5 + PR 95 bfbd01a cherry-picked, scratch), page opened as batch.mjs --check opens it (?project=..batch=check), no utilities flag.
// EXP-2026-520 A2 build identity, CPU only: opens the CB project in FloodSim-cb520 (boska2 31cc74f) with a stubbed GPU (no device,
// no solver), dumps the drain network with Core A1's exact toINP call and hashes it. The read-only hooks are put into app/map.js
// for the build and taken out again (git checkout of that one file) before this script ends, so the run uses the clean commit.
import fs from 'node:fs'; import { spawn, execSync } from 'node:child_process'; import { join } from 'node:path';
const root='C:/Users/kylew/sparc-scratch/compound-probe/exp522/FloodSim-chk522', O='C:/Users/kylew/sparc-scratch/compound-probe/exp523/', LOG='C:/Users/kylew/sparc-live/logs/Flood--compound-exp523.log', P=process.argv[2]||'TIDE-edgemere-2025-10-30-CB520';
const log=s=>{console.log(s);fs.appendFileSync(LOG,`${new Date().toISOString().slice(0,19)}Z  ${s}\n`)};
const git=c=>execSync('git '+c,{cwd:root,maxBuffer:1e8}).toString();
const ORIG=fs.readFileSync(join(root,'app/map.js'));
const edit=(f,pairs)=>{let s=fs.readFileSync(join(root,f),'utf8'),crlf=s.includes('\r\n');s=s.replace(/\r\n/g,'\n');for(const [a,b] of pairs){if(s.split(a).length!==2)throw Error(f+': not exactly once: '+a);s=s.replace(a,()=>b)}fs.writeFileSync(join(root,f),crlf?s.replace(/\n/g,'\r\n'):s)};
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///'+root+'/tools/headless.mjs');
const { verify } = await import('file:///'+root+'/benchmarks/compound/verify.mjs');
edit('app/map.js',[["async function initGPU() {\n","async function initGPU() { device = { limits: { maxStorageBuffersPerShaderStage: 10, maxStorageBufferBindingSize: 2 ** 31, maxBufferSize: 2 ** 31 } }; setEngine(false, 'build-only stub: no GPU'); return;\n"],
 ["window.__floodsim = {","window.__b520 = { currentStorm, makeNetwork, toINP, toCells, shoreMask, utilityData, get run() { return run; }, get model() { return model; } };\nwindow.__floodsim = {"]]);
const SENSOR=[-73.7678,40.5966];
const PAGE=`(async()=>{const X=__b520,{model,run}=X,fine=model.fine,f=model.f,W=fine.nx,H=fine.ny,dx=fine.dx,$=id=>document.getElementById(id);
 const INP=n=>X.toINP(n,fine,{durationS:7200,title:'EXP-706 build check',pressurise:true});
 const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
 const n=run.net,sp=X.toCells(fine,[${JSON.stringify(SENSOR)}])[0],water=X.shoreMask(),zAt=p=>f.z[Math.min(H-1,Math.max(0,Math.floor(p[1])))*W+Math.min(W-1,Math.max(0,Math.floor(p[0])))];
 const runNet=n, rebuilt=X.makeNetwork(run.c,run.F), i1=INP(runNet), i2=INP(rebuilt);
 const flagged=n.inlets.filter(g=>g.grates>0).map(g=>{const nd=n.nodes[g.node],fx=g.fineCell%W,fy=(g.fineCell/W)|0;return {node:nd.name,grates:g.grates,real:!!g.real,drop:+(zAt(nd.p)-f.z[g.fineCell]).toFixed(3),water:!!water[g.fineCell],distSensor:+(Math.hypot(fx+.5-sp[0],fy+.5-sp[1])*dx).toFixed(1)}}).filter(g=>g.drop>0.3||g.water);
 return {solver:!!run.solver,F:run.F,c:{nx:run.c.nx,ny:run.c.ny,active:run.c.mask?run.c.mask.reduce((a,b)=>a+(b?1:0),0):null},settings:Object.fromEntries(['shoreOutfalls','shoreLow','downspout','csoOn','localTail','tideSite','designAri','spacing','dxSel','twoWay','csoGates','infraAddInlets','stageNet','outfallCity','outfallReach','histDry','histSrc','histDate','tCoast','startWater','stageEdge','stageHead','startStage'].map(k=>[k,$(k)?($(k).type==='checkbox'?$(k).checked:$(k).value):null])),
  utilityData:X.utilityData(),stats:n.stats,hash:{run:await sha(i1),rebuilt:await sha(i2)},sameAsRebuilt:i1===i2,flagged,inp:i1,storm:(()=>{const st=X.currentStorm?.();return st?{name:st.name,t0:st.t0,t0iso:st.t0?new Date(st.t0).toISOString():null,durationMin:st.durationMin,total:st.total,wlPeak:st.wl?Math.max(...st.wl.v):null,wlName:st.wl?.name??null}:null})(),log:$('log')?.innerText?.slice(-4000)}})()`;
const t0=Date.now(); let page, srv;
log('[A6] build identity via batch --check path, no URL flag (CPU, stub GPU, no solver): '+P+' at FloodSim '+git('rev-parse --short HEAD').trim()+', gutterDrop off');
try{ const port=await freePort();
 srv=spawn(process.execPath,[join(root,'server','server.mjs')],{cwd:root,env:{...process.env,PORT:String(port),FLOODSIM_PROJECTS:'C:/Users/kylew/sparc-scratch/compound-probe/exp523/projects',FLOODSIM_OSM_DIR:'C:/Users/kylew/sparc-data/osm'},stdio:['ignore','pipe','pipe']});
 srv.stderr.on('data',d=>fs.appendFileSync(O+'raw/srv.txt',d)); srv.stdout.on('data',d=>fs.appendFileSync(O+'raw/srv.txt',d)); await waitForOutput(srv,b=>b.includes('FloodSim at'),15e3,'server');
 page=await openBrowser({flags:['--disable-gpu','--enable-unsafe-swiftshader','--disable-features=WebGPU'],onConsole:(l,t)=>{if(t==='error'||t==='exception')console.log(t,l.slice(0,300))}});
 await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(P)}&batch=check`);
 let d=null; while(!d){ if(Date.now()-t0>40*60e3) throw Error('not built in 40 min'); if(((Date.now()-t0)/1000|0)%60<2) fs.writeFileSync(O+'raw/pagelog.txt',String(await page.evaluate("document.getElementById('log')?.innerText?.slice(-3000)").catch(e=>'eval '+e.message))); if(page.crashed()) throw Error(page.crashed()); await sleep(2000); d=await page.evaluate('window.__batchDone??null').catch(()=>null);} if(!d.ok) throw Error(d.error);
 for(let i=0;i<60&&!(await page.evaluate('!!__b520.run?.net'));i++) await sleep(1000);
 for(let i=0;i<90&&!(await page.evaluate('(__b520.model?.util?.inlets?.length??0)>0'));i++) await sleep(1000);
 if(!(await page.evaluate('(__b520.model?.util?.inlets?.length??0)>0'))) throw Error('city data did not load (synthetic fallback): stop');
 const n=await page.evaluate(`(async()=>{window.__r=JSON.stringify(await ${PAGE});return window.__r.length})()`); let o=''; for(let i=0;i<n;i+=4e6) o+=await page.evaluate(`window.__r.slice(${i},${i+4e6})`);
 const x=JSON.parse(o); const tag=P.split('-').pop(); fs.writeFileSync(O+`raw/${tag}-A6.inp`,x.inp); delete x.inp; x.verify=verify({utilityData:x.utilityData},['cityDrains']); fs.writeFileSync(O+`raw/${tag}-A6-build.json`,JSON.stringify(x,null,1));
 log(`[A6] ${tag} build done in ${Math.round((Date.now()-t0)/1000)} s: inp sha ${x.hash.run.slice(0,8)} (rebuild same: ${x.sameAsRebuilt}), utility inlets ${x.utilityData?.utilityInlets?.hash} outfalls ${x.utilityData?.utilityOutfalls?.hash}, cityDrains ${x.verify[0].ok?'OK':'MISSING'}, stats ${x.stats.junctions}/${x.stats.pipes}/${x.stats.outfalls}`);
}catch(e){ log('build FAILED: '+e.message); process.exitCode=1 } finally { await page?.close(); killTree(srv); fs.writeFileSync(join(root,'app/map.js'),ORIG); }
