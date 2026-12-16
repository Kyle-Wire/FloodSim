import fs from 'node:fs';import {loadSWMM,SWMM} from 'file:///C:/Users/kylew/FloodSim-tr302/src/swmm.js';
const P=JSON.parse(fs.readFileSync('prep.json')),T=P.tide,base=fs.readFileSync('network-edgemere-B.inp','utf8').replace(/\r/g,''),MAX=1.651,LOG='C:/Users/kylew/sparc-live/logs/Flood--compound-exp519.log';
const clock=m=>{const d=m<720?'10/30/2025':'10/31/2025',h=(12+Math.floor(m/60))%24;return `${d} ${String(h).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`};
const rows=(t,n)=>t.match(new RegExp(`\\[${n}\\]\\n([\\s\\S]*?)(?=\\n\\[|$)`))[1].split('\n').map(l=>l.trim().split(/\s+/)).filter(a=>a[0]&&!a[0].startsWith(';'));
function build(o){const G=P[o.geo??'main'],pipe=o.pipe??1,ro=o.rain?(o.scaled?G.runoff_scaled:G.runoff):null;let t=base;
 for(const [k,v] of [['START_DATE','10/30/2025'],['START_TIME','12:00:00'],['REPORT_START_DATE','10/30/2025'],['REPORT_START_TIME','12:00:00'],['END_DATE','10/31/2025'],['END_TIME','00:00:00'],['ROUTING_STEP',1]])t=t.replace(new RegExp(`\\n${k} .*`),`\n${k} ${v}`);
 // connected part only: undirected graph, every component with a low-ground grate or a runoff node (the same set with and without rain)
 const adj=new Map(),C=rows(t,'CONDUITS');for(const c of C)for(const [a,b] of [[c[1],c[2]],[c[2],c[1]]])adj.set(a,[...(adj.get(a)??[]),b]);
 const keep=new Set([...G.grates.map(g=>g[0]),...Object.keys(G.runoff).filter(n=>!/^(POCKET|REST|LOST)$/.test(n))]),q=[...keep];while(q.length)for(const n of adj.get(q.pop())??[])if(!keep.has(n)){keep.add(n);q.push(n)}
 const links=new Set(C.filter(c=>keep.has(c[1])).map(c=>c[0]));
 const sec=(n,f)=>{t=t.replace(new RegExp(`(\\[${n}\\]\\n)([\\s\\S]*?)(?=\\n\\[|$)`),(_,a,b)=>a+b.split('\n').map(l=>!l.trim()||l.trim().startsWith(';')?l:f(l.trim().split(/\s+/))).filter(l=>l!==null).join('\n'))};
 const outs=[];
 sec('JUNCTIONS',a=>keep.has(a[0])?[a[0],a[1],a[2],Math.max(0,T[0][1]-+a[1]).toFixed(3),a[4],a[5]].join(' '):null);
 sec('OUTFALLS',a=>{if(!keep.has(a[0]))return null;const k=o.flap===a[0]?'gated tide':P.shore.includes(a[0])?'open tide':P.tideGate.includes(a[0])?'gated tide':'as built '+a.slice(2).join(' ');outs.push([a[0],k]);return k==='open tide'?`${a[0]} ${a[1]} TIMESERIES TIDE NO`:k==='gated tide'?`${a[0]} ${a[1]} TIMESERIES TIDE YES`:a.join(' ')});
 sec('CONDUITS',a=>links.has(a[0])?a.join(' '):null);sec('COORDINATES',a=>keep.has(a[0])?a.join(' '):null);
 let xs='',x='\n[STORAGE]\n',cv='\n[CURVES]\n',or='\n[ORIFICES]\n',we='\n[WEIRS]\n';const z={};
 for(const [n,s] of Object.entries(G.storage)){z[n]=s.z0;x+=`${n} ${s.z0.toFixed(4)} ${(MAX-s.z0).toFixed(4)} 0 TABULAR C_${n} 0 0\n`;s.levels.forEach((l,i)=>cv+=`C_${n} ${i?'':'Storage '}${(l-s.z0).toFixed(4)} ${s.area[i]}\n`)}
 G.grates.forEach(([n,g,c,w],i)=>{or+=`G${i} ${w} ${n} BOTTOM ${(c-z[w]).toFixed(4)} 0.67 NO 0\n`;xs+=`G${i} RECT_CLOSED 0.2 ${(g*.1/.2).toFixed(4)} 0 0\n`});
 // SWMM weir offsets are measured from the upstream node's invert (POCKET)
 G.weirs.forEach(([c,L],i)=>{we+=`W${i} POCKET REST TRANSVERSE ${(c-z.POCKET).toFixed(4)} 1.70 NO 0 0 NO\n`;xs+=`W${i} RECT_OPEN ${(MAX-c).toFixed(4)} ${L} 0 0\n`});
 sec('XSECTIONS',a=>links.has(a[0])?[a[0],a[1],(+a[2]*pipe).toFixed(4),...a.slice(3)].join(' '):null);t=t.replace(/(\[XSECTIONS\]\n(?:;;.*\n)*)/,(_,a)=>a+xs);
 let ts='\n[TIMESERIES]\n'+T.map((p,i)=>`TIDE ${clock(i*6)} ${p[1].toFixed(4)}`).join('\n')+'\n',inf='\n[INFLOWS]\n',vol=0;const lag=o.lag??0;
 if(ro)for(const [n,v] of Object.entries(ro)){inf+=`${n} FLOW R_${n}\n`;if(lag)ts+=`R_${n} ${clock(0)} 0\nR_${n} ${clock(lag-1)} 0\n`;v.forEach((q,i)=>{const a=i*15+lag;if(a>=720)return;vol+=q;const f=(q/900).toFixed(8);ts+=`R_${n} ${clock(a)} ${f}\nR_${n} ${clock(a+14)} ${f}\n`})}
 const J0=Object.fromEntries(rows(base,'JUNCTIONS').map(a=>[a[0],+a[1]+ +a[2]])),pg=new Set(G.grates.filter(g=>g[3]==='POCKET').map(g=>g[0])),sc=new Set(pg),q2=[...pg];while(q2.length)for(const n of adj.get(q2.pop())??[])if(!sc.has(n)){sc.add(n);q2.push(n)}
 const diag={kept:Object.fromEntries(['J331','J341','J17','O331X','O341X','O17X'].map(n=>[n,keep.has(n)])),pocketTree:Object.fromEntries(['J331','J341','J17','O331X','O341X','O17X'].map(n=>[n,sc.has(n)])),pocketTreeNodes:sc.size,pocketTreeOutfalls:[...sc].filter(n=>/^O/.test(n)),grates:G.grates.length,gratesBelowRim03:G.grates.filter(g=>J0[g[0]]-g[2]>0.3).map(g=>[g[0],g[2],+J0[g[0]].toFixed(3),+(J0[g[0]]-g[2]).toFixed(3),g[3]])};
 return {text:t+x+cv+or+we+ts+(ro?inf:''),vol,nodes:keep.size,outs,diag}}
async function go(name,o){const {text,vol,nodes,outs,diag}=build(o);fs.writeFileSync(`case-${name}.inp`,text);const e=await loadSWMM();e.open(text);const K=['POCKET','REST'].map(n=>e.index('NODE',n)),pk=[-9,-9],tp=[0,0],S=[];let over=0;
 for(let t=60;t<=43200;t+=60){e.stepTo(t,dt=>{K.forEach((k,i)=>{const h=e.node('HEAD',k);if(h>pk[i]){pk[i]=h;tp[i]=e.t}over+=e.node('OVERFLOW',k)*dt})});if(t%360===0)S.push([t/3600,...K.map(k=>+e.node('HEAD',k).toFixed(4))])}
 const rpt=e.finish();fs.writeFileSync(`case-${name}.rpt`,rpt);const c=SWMM.continuity(rpt),tt=s=>new Date(Date.parse('2025-10-30T12:00Z')+s*1e3).toISOString().slice(11,16)+'Z';
 return {pocketPeak_m:+pk[0].toFixed(4),pocketPeakAt:tt(tp[0]),restPeak_m:+pk[1].toFixed(4),restPeakAt:tt(tp[1]),runoff_m3:Math.round(vol),spill_m3:+over.toFixed(1),continuityPct:c.errorPct,continuity:c,nodes,outfalls:outs,diag,series:S}}
const V={x1:{},x08:{pipe:.8},x2:{pipe:2},flap_x1:{flap:'O331X'}},out={};let n=0;
for(const [k,o] of Object.entries(V)){for(const r of [0,1]){const id=`${k}_${r?'rain':'none'}`;try{out[id]=await go(id,{...o,rain:r})}catch(e){out[id]={error:e.message}}
 const q=out[id];if(r)q.added_in=+((q.pocketPeak_m-out[k+'_none'].pocketPeak_m)/.0254).toFixed(2);fs.appendFileSync(LOG,`${new Date().toISOString()}  [${k==='flap_x1'?4:3}/6] run ${++n} of 8: ${id} done${q.error?' ERROR '+q.error:` pocket ${q.pocketPeak_m} m cont ${q.continuityPct}%`}\n`);console.log(id,q.error??[q.pocketPeak_m,q.pocketPeakAt,'rest',q.restPeak_m,q.restPeakAt,'added',q.added_in,'vol',q.runoff_m3,'spill',q.spill_m3,'cont%',q.continuityPct,'nodes',q.nodes].join(' '))}}
fs.writeFileSync('runs.json',JSON.stringify(out));console.log(JSON.stringify(out.x1_none.outfalls));console.log(JSON.stringify(out.x1_none.diag));
