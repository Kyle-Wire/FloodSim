// EXP-2026-210 (ii)+(iii) T0, builds only: opens each X210 box project in headless Chrome with the GPU stubbed out
// (instrument.mjs; no device, no solver step, no rain or depth read) and records what the drain builder got.
//   node benchmarks/pluvial/diag/exp210/build.mjs warm|nocity [box,box]
// warm:   cache = this worktree's .cache; a miss is copied from the source caches in SRC (FLOODSIM_CACHE_SRC), never moved;
//         FLOODSIM_OFFLINE=all, so nothing is fetched from the internet (pass --net to allow it for misses).
// nocity: cache = a scratch copy of the warm cache with every data.cityofnewyork.us entry left out, FLOODSIM_OFFLINE=all:
//         the city fetch must fail, the app falls back to synthetic inlets, and cityDrains must FAIL.
// SPARC Live: C:/Users/kylew/sparc-live/logs/Flood--pond3-exp210.log ("[i/N]" lines, ALL_DONE or rc=1).
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../../..');
// source caches, read only, first hit wins: the ponding thread's own build worktree, Core's EXP-706 builds-only copy (12 Dec), main
const SRC = ['C:/Users/kylew/FloodSim-pluvial/.cache', 'C:/Users/kylew/sparc-scratch/core/FloodSim-exp706/.cache', 'C:/Users/kylew/FloodSim/.cache'];
const S = 'C:/Users/kylew/sparc-scratch/pond3', LOG = 'C:/Users/kylew/sparc-live/logs/Flood--pond3-exp210.log';
const mode = process.argv[2], only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3].split(',') : null, net = process.argv.includes('--net');
const I0 = Number(process.env.EXP210_I0 || 0), N = Number(process.env.EXP210_N || 0);
if (!['warm', 'nocity'].includes(mode)) throw Error('mode: warm | nocity');
const { verify } = await import(pathToFileURL(path.join(root, 'benchmarks/compound/verify.mjs')).href);
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import(pathToFileURL(path.join(root, 'tools/headless.mjs')).href);
const boxes = JSON.parse(fs.readFileSync(S + '/boxes.json', 'utf8')), names = only ?? Object.keys(boxes), tot = N || names.length;
const log = s => { console.log(s); fs.appendFileSync(LOG, `${new Date().toISOString().slice(0, 19)}Z ${s}\n`); };
const OUT = path.join(here, 'boxes'); fs.mkdirSync(OUT, { recursive: true });
const cacheDir = mode === 'warm' ? path.join(root, '.cache') : S + '/cache-nocity';
const PAGE = (box) => `(async()=>{
 const X=__exp210,model=X.model,run=X.run,fine=model.fine,f=model.f,W=fine.nx,H=fine.ny,dx=fine.dx,$=id=>document.getElementById(id),netw=run.net,u=model.util;
 const st=netw?.stats??null, again=X.makeNetwork(run.c,run.F), same=JSON.stringify(again?.stats)===JSON.stringify(st);
 const logText=$('log')?.innerText??'', utilLines=logText.split('\\n').filter(l=>/utilit|inlets|Department of Environmental/i.test(l)).slice(0,6);
 const res={solver:!!run.solver,settings:{outfallCity:$('outfallCity')?.checked??null,outfallReach:$('outfallReach')?.value??null,downspout:$('downspout')?.value,designAri:$('designAri')?.value,spacing:$('spacing')?.value,csoOn:$('csoOn')?.checked,dxSel:$('dxSel')?.value,utilitiesAll:X.utilOpts.all},
  fine:{nx:W,ny:H,dx,zone:fine.zone},utility:u?{name:u.utility?.name,id:u.utility?.id,combined:!!u.combined,inlets:u.inlets.length,outfalls:u.outfalls.length}:null,
  utilityData:X.utilityData(),stats:st,rebuildSame:same,netKind:netw?.drawn?'layer':'synth',utilLog:utilLines};
 if(${JSON.stringify(box === 'wallabout')}){
  const [sx,sy]=X.toCells(fine,[[${boxes.wallabout?.lon},${boxes.wallabout?.lat}]])[0], si=Math.floor(sx), sj=Math.floor(sy), dist=(p)=>Math.hypot(p[0]-sx,p[1]-sy)*dx;
  let low=null; const R=Math.ceil(15/dx); for(let j=sj-R;j<=sj+R;j++)for(let i=si-R;i<=si+R;i++){if(i<0||j<0||i>=W||j>=H)continue;const k=j*W+i,d=Math.hypot(i+0.5-sx,j+0.5-sy)*dx;if(d>15||!f.road[k]||f.bld[k])continue;if(!low||f.z[k]<low.z)low={z:+f.z[k].toFixed(3),cell:[i,j],dist:+d.toFixed(1)}}
  let boxRoadLow=Infinity,bk=-1; for(let k=0;k<W*H;k++) if(f.road[k]&&!f.bld[k]&&f.z[k]<boxRoadLow){boxRoadLow=f.z[k];bk=k}
  const bcell=[bk%W,(bk/W)|0];
  const edge=(p)=>{const e=[['W',p[0]],['E',W-p[0]],['N',p[1]],['S',H-p[1]]].sort((a,b)=>a[1]-b[1])[0];return {side:e[0],m:+(e[1]*dx).toFixed(1)}};
  const outlets=netw.nodes.map((n,k)=>({n,k})).filter(o=>o.n.outfall).map(({n,k})=>{const pin=netw.pipes.filter(q=>q.to===k),par=pin.length?netw.nodes[pin[0].from]:null,street=par??n;
   return {name:n.name,street_node:par?.name??null,street_ground_m:+street.ground.toFixed(3),invert_m:+n.invert.toFixed(3),D_m:pin.length?pin[0].D:null,L_m:pin.length?+pin[0].L.toFixed(1):null,
    kind:n.offsite?'offsite (builder edge outlet, NORMAL)':n.city||n.realIdx!=null?'city':n.shoreOutfall?'shore':n.toStream||n.stream?'stream':'other',outfallType:n.outfallType??null,city_id:n.city?(u?.outfallAttrs?.[n.city.idx]?.id??null):null,
    edge:edge(street.p),dist_to_sensor_m:+dist(street.p).toFixed(1)}}).sort((a,b)=>a.street_ground_m-b.street_ground_m);
  const lowOut=outlets.length?outlets[0]:null, invLow=outlets.length?Math.min(...outlets.map(o=>o.invert_m)):null;
  const mh=netw.nodes.filter(n=>!n.outfall).map(n=>({name:n.name,ground_m:+n.ground.toFixed(3),invert_m:+n.invert.toFixed(3),dist_to_sensor_m:+dist(n.p).toFixed(1),edge:edge(n.p)}));
  const gr=netw.inlets.filter(g=>g.grates>0).map(g=>{const c=[(g.fineCell%W)+0.5,((g.fineCell/W)|0)+0.5];return {grates:g.grates,real:!!g.real,dist:dist(c),z:+f.z[g.fineCell].toFixed(3)}});
  res.wallabout={sensor:{lon:${boxes.wallabout?.lon},lat:${boxes.wallabout?.lat},cell:[+sx.toFixed(1),+sy.toFixed(1)],ground_m:+f.z[sj*W+si].toFixed(3),road:!!f.road[sj*W+si]},
   dip_low_15m:low,box_lowest_street_m:+boxRoadLow.toFixed(3),box_lowest_street_cell:bcell,box_lowest_street_dist_to_sensor_m:+dist([bcell[0]+0.5,bcell[1]+0.5]).toFixed(1),box_lowest_street_edge:edge(bcell),dip_low_is_box_lowest_street:low?Math.abs(low.z-boxRoadLow)<1e-3:null,
   outlets,lowest_outlet_street:lowOut?{name:lowOut.name,street_ground_m:lowOut.street_ground_m}:null,lowest_outlet_invert_m:invLow,
   manholes_ground_below_lowest_outlet_street:lowOut?mh.filter(m=>m.ground_m<lowOut.street_ground_m).sort((a,b)=>a.ground_m-b.ground_m):[],
   manholes_invert_below_lowest_outlet_street:lowOut?mh.filter(m=>m.invert_m<lowOut.street_ground_m).length:null,
   manholes_invert_below_lowest_outlet_invert:invLow!=null?mh.filter(m=>m.invert_m<invLow).sort((a,b)=>a.invert_m-b.invert_m):[],
   within30:{manholes:mh.filter(m=>m.dist_to_sensor_m<=30).length,manhole_list:mh.filter(m=>m.dist_to_sensor_m<=30).sort((a,b)=>a.dist_to_sensor_m-b.dist_to_sensor_m),inlet_structures:gr.filter(g=>g.dist<=30).length,grates:gr.filter(g=>g.dist<=30).reduce((s,g)=>s+g.grates,0),real_inlets:gr.filter(g=>g.dist<=30&&g.real).length,
    grate_list:gr.filter(g=>g.dist<=30).map(g=>({...g,dist:+g.dist.toFixed(1)})).sort((a,b)=>a.dist-b.dist)},manholes_total:mh.length};
 }
 return res})()`;
let bad = 0;
for (const [k, box] of names.entries()) {
  const t0 = Date.now(), i = I0 + k + 1; let page, srv; log(`[${i}/${tot}] ${mode} build ${box} (X210-${box})`);
  const clog = S + `/copied-${mode}-${box}.jsonl`, slog = S + `/server-${mode}-${box}.log`; fs.rmSync(clog, { force: true }); // own scratch log of this job only
  try {
    const port = await freePort(), env = { ...process.env, PORT: String(port), FLOODSIM_PROJECTS: S + '/projects', FLOODSIM_CACHE_DIR: cacheDir, FLOODSIM_CACHE_LOG: clog, ...(net ? {} : { FLOODSIM_OFFLINE: 'all' }), ...(mode === 'warm' ? { FLOODSIM_CACHE_SRC: SRC.join(';') } : {}) };
    if (mode === 'nocity') delete env.FLOODSIM_CACHE_SRC;
    srv = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const sl = fs.createWriteStream(slog); srv.stdout.pipe(sl); srv.stderr.pipe(sl);
    await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
    page = await openBrowser({ flags: ['--disable-gpu', '--enable-unsafe-swiftshader', '--disable-features=WebGPU'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log('  page', t, l.slice(0, 200)); } });
    await page.navigate(`http://localhost:${port}/app/map.html?project=X210-${box}&utilities=all`);
    let d = null; while (!d) { if (Date.now() - t0 > 14 * 60e3) throw Error('not built in 14 min'); if (page.crashed()) throw Error(page.crashed()); await sleep(2000); d = await page.evaluate('window.__batchDone??null').catch(() => null); }
    if (!d.ok) throw Error(d.error);
    for (let j = 0; j < 90 && !(await page.evaluate('!!__exp210.run?.net')); j++) await sleep(1000);
    if (!(await page.evaluate('!!__exp210.run?.net'))) throw Error('no drain network built');
    const x = JSON.parse(await page.evaluate(`(async()=>JSON.stringify(await ${PAGE(box)}))()`));
    const v = verify({ utilityData: x.utilityData ?? undefined }, ['cityDrains'])[0];
    const copied = fs.existsSync(clog) ? fs.readFileSync(clog, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
    const misses = fs.readFileSync(slog, 'utf8').split('\n').filter(l => /\[exp210\] cache miss|\[offline\]/.test(l));
    const rec = { box, mode, ...boxes[box], built: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), cityDrains: { ok: v.ok, why: v.why },
      copiedEntries: copied.length, copiedBytes: copied.reduce((s, c) => s + c.bytes, 0), copiedHosts: [...new Set(copied.map(c => new URL(c.url).hostname))], copiedFrom: Object.fromEntries(SRC.map(x => [x, copied.filter(c => c.from === x).length])), cacheMisses: misses, ...x };
    fs.writeFileSync(path.join(OUT, `${box}-${mode}.json`), JSON.stringify(rec, null, 1));
    const s = x.stats ?? {};
    log(`[${i}/${tot}] done ${box} ${mode} in ${rec.seconds} s: cityDrains ${v.ok ? 'PASS' : 'FAIL'} (${v.why}); realInlets ${s.realInlets} grates ${s.grates} junctions ${s.junctions} outfalls ${s.outfalls} offsite ${s.offsiteOutlets} joins ${s.outfallJoins ? s.outfallJoins.filter(j => j.joined).length + " of " + s.outfallJoins.length : 'n/a'}; solver ${x.solver}; misses ${misses.length}`);
  } catch (e) { bad++; log(`[${i}/${tot}] FAILED ${box} ${mode}: ${e.message}`); }
  finally { await page?.close().catch(() => {}); killTree(srv); }
}
if (!process.env.EXP210_NOEND) log(bad ? `rc=1 (${bad} failed)` : 'ALL_DONE');
process.exitCode = bad ? 1 : 0;
