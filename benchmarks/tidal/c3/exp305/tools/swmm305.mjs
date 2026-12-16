// EXP-2026-305 A3 precondition (CPU, no 2D surface): SWMM alone on build B, tide only.
// Opens the run project in the hooked worktree (GPU stubbed, NWIS cache-only), takes the app's own network, routing and
// tide-outfall set (toStream || tideGate, as src/coupler.js streamOutfalls), writes the .inp with toINP as the app does
// (pressurise = twoWay, routing = swmmRouting(), hotStage = the starting tide), and runs SWMM for 12 h around high
// water 2026-04-19 01:54Z with the Inwood 01311850 series (cached curl copy, 62620 ft NAVD88 -> m) as every tide outfall's
// stage, max(stage, invert) as the coupler sets it. No lateral inflow; overflow lost (ALLOW_PONDING NO). Prints raw and
// PR 75 shaft-corrected books, the heads at J225 / J216 / J303 at high water, and in/out through C347 (J331 -> O331X).
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { join } from 'node:path';
const root = 'C:/Users/kylew/sparc-scratch/tidal-c3/FloodSim-b305chk', P = 'C:/Users/kylew/sparc-scratch/tidal-c3/exp305/projects', O = 'C:/Users/kylew/sparc-scratch/tidal-c3/exp305/a3/';
fs.mkdirSync(O, { recursive: true });
const { openBrowser, freePort, waitForOutput, killTree, sleep } = await import('file:///' + root + '/tools/headless.mjs');
// tide series: the cached Inwood reply the run itself reads
const iv = JSON.parse(fs.readFileSync('C:/Users/kylew/sparc-scratch/tidal-c3/exp305/nwis/app-iv.json', 'utf8'));
const ts = iv.value.timeSeries.find(t => t.variable.variableCode[0].value === '62620');
const HW = Date.parse('2026-04-19T01:54:00Z'), T0 = HW - 6 * 3600e3, T1 = HW + 6 * 3600e3;
const ser = ts.values[0].value.map(r => [Date.parse(r.dateTime), +r.value * 0.3048]).filter(([t, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
const win = ser.filter(([t]) => t >= T0 - 6 * 60e3 && t <= T1 + 6 * 60e3).map(([t, v]) => [(t - T0) / 1000, v]);
const t0 = Date.now(); let page, srv;
try {
  const port = await freePort(); srv = spawn(process.execPath, [join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port), FLOODSIM_PROJECTS: P, FLOODSIM_OSM_DIR: 'C:/Users/kylew/sparc-data/osm', FLOODSIM_OFFLINE: 'waterservices.usgs.gov' }, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForOutput(srv, b => b.includes('FloodSim at'), 15e3, 'server');
  page = await openBrowser({ flags: ['--disable-gpu', '--enable-unsafe-swiftshader', '--disable-features=WebGPU'], onConsole: (l, t) => { if (t === 'error' || t === 'exception') console.log(t, l.slice(0, 300)); } });
  await page.navigate(`http://localhost:${port}/app/map.html?project=TIDE-edgemere-2026-04-18-B35`);
  let d = null; while (!d) { if (Date.now() - t0 > 14 * 60e3) throw Error('not built in 14 min'); await sleep(2000); d = await page.evaluate('window.__batchDone??null').catch(() => null); }
  if (!d.ok) throw Error(d.error);
  for (let i = 0; i < 90 && !(await page.evaluate('!!__t305.run?.net')); i++) await sleep(1000);
  const x = JSON.parse(await page.evaluate(`(async()=>{const X=__t305; await X.swmmReady; const n=X.run.net, fine=X.model.fine, W=${JSON.stringify(win)};
   const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
   const idSha=await sha(X.toINP(n,fine,{durationS:7200,title:'EXP-706 build check',pressurise:true}));
   const at=t=>{let k=0;while(k<W.length-2&&W[k+1][0]<=t)k++;const [a,va]=W[k],[b,vb]=W[k+1];return va+(vb-va)*Math.min(1,Math.max(0,(t-a)/(b-a)))};
   const routing=X.swmmRouting(), D=12*3600;
   const inp=X.toINP(n,fine,{durationS:D,title:'EXP-305 A3 SWMM-alone tide-only',pressurise:X.run.twoWay??true,routing,hotStage:at(0)});
   const tide=n.nodes.map((q,i)=>q.toStream||q.tideGate?i:-1).filter(i=>i>=0), offsite=n.nodes.map((q,i)=>q.outfall&&!q.toStream&&!q.tideGate?i:-1).filter(i=>i>=0);
   const sw=X.swmmEngine; try{sw._close()}catch(e){} sw.open(inp);
   const idx=tide.map(i=>sw.index('NODE',n.nodes[i].name)), J=['J225','J216','J303'].map(s=>[s,sw.index('NODE',s)]), L=sw.index('LINK','C347');
   let cin=0,cout=0,hw=null,peakQ=0,minQ=0,maxH={}; const trace=[];
   for(let t=0;t<D-1;){ const z=at(t); tide.forEach((i,k)=>sw.setOutfallStage(idx[k],Math.max(z,n.nodes[i].invert)));
     const t2=Math.min(D,t+60); sw.stepTo(t2,dt=>{const q=sw.link('FLOW',L); if(q>0)cin+=q*dt; else cout-=q*dt; peakQ=Math.max(peakQ,q); minQ=Math.min(minQ,q);}); t=t2;
     const h=Object.fromEntries(J.map(([s,j])=>[s,+sw.node('HEAD',j).toFixed(3)])); for(const s in h) maxH[s]=Math.max(maxH[s]??-99,h[s]);
     if(t%600<60) trace.push([t,+z.toFixed(3),h.J225,h.J216,h.J303,+sw.link('FLOW',L).toFixed(3)]);
     if(hw==null&&t>=6*3600) hw={t,tide:+z.toFixed(3),...h,qC347:+sw.link('FLOW',L).toFixed(3)}; }
   const rpt=sw.finish(), books=X.SWMM.continuity(rpt,sw.shaft);
   const flood=(rpt.split('Node Flooding Summary')[1]??'').split('\\n').slice(0,40).join('\\n');
   return JSON.stringify({idSha,inpSha:await sha(inp),nodes:n.nodes.length,pipes:n.pipes.length,tideOutfalls:tide.length,tideNames:tide.map(i=>n.nodes[i].name),offsiteFree:offsite.length,offsiteNames:offsite.map(i=>n.nodes[i].name),
     o331x:(()=>{const i=n.nodes.findIndex(q=>q.name==='O331X');return i<0?null:{toStream:!!n.nodes[i].toStream,tideGate:!!n.nodes[i].tideGate,gated:!!n.nodes[i].gated,invert:n.nodes[i].invert}})(),
     routing,hotStage:+at(0).toFixed(3),hw,maxHead:maxH,C347:{toOutfallM3:+cin.toFixed(1),fromOutfallM3:+cout.toFixed(1),peakToOutfall:+peakQ.toFixed(3),peakFromOutfall:+(-minQ).toFixed(3)},books,ground:Object.fromEntries(['J225','J216','J303'].map(s=>{const q=n.nodes.find(v=>v.name===s);return [s,q?{ground:+q.ground.toFixed(3),invert:+q.invert.toFixed(3)}:null]})),trace,flood,inp,rpt})})()`));
  fs.writeFileSync(O + 'a3-swmm-alone.inp', x.inp); fs.writeFileSync(O + 'a3-swmm-alone.rpt', x.rpt); delete x.inp; delete x.rpt;
  fs.writeFileSync(O + 'a3-swmm-alone.json', JSON.stringify(x, null, 1));
  const { trace, flood, tideNames, offsiteNames, ...short } = x; console.log(JSON.stringify(short, null, 1), Math.round((Date.now() - t0) / 1000) + ' s');
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await page?.close(); killTree(srv); }
