import fs from 'fs'; import { stepWindows } from 'file:///C:/Users/kylew/FloodSim-c2/src/steady.js';
const P='C:/Users/kylew/Documents/FloodSim Projects/'; const md=a=>{a=[...a].sort((x,y)=>x-y);const n=a.length;return n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2}; const f=x=>(x>=0?'+':'')+x.toFixed(2);
for (const s of ['05063398','010965852','01452000']) { const R={};
 for (const v of ['G3','G36-K1','G36S']) { const d=`${P}C2 ${s} ${v}/`; if(!fs.existsSync(d+'runs'))continue; const r=fs.readdirSync(d+'runs').filter(x=>fs.existsSync(d+'runs/'+x+'/rt2-score.json')).sort().at(-1); if(!r)continue;
  const rt=JSON.parse(fs.readFileSync(d+'rt1.json')), g=JSON.parse(fs.readFileSync(d+'runs/'+r+'/gauge_cells.json')).gauges[0], W=stepWindows({steps:rt.steps,ramp:Number(rt.ramp??10)||10}), T0=Date.UTC(2000,0,1)/1000;
  R[v]={g,A:W.map(w=>{let b=-1;g.t.forEach((t,i)=>{if(t/1000-T0<=w.t1+1)b=i});return new Map(g.cells.map((c,i)=>[c.k,c.distM<=50?g.wse[b][i]:null]).filter(([,z])=>z!=null))})}; }
 const vs=Object.keys(R), K=[...R.G3.A[0].keys()].filter(k=>vs.every(v=>R[v].A.every(a=>a.has(k)))); console.log(s,'cells wet in every run and step:',K.length,'of',R.G3.A[0].size);
 for(const v of vs.slice(1)) console.log('  ',v,'change vs G3 at steps 1-3: scored cells',R[v].A.map((a,i)=>f(md([...a.values()])-md([...R.G3.A[i].values()]))).join(' '),'| shared cells (median of cell changes)',R[v].A.map((a,i)=>f(md(K.map(k=>a.get(k)-R.G3.A[i].get(k))))).join(' '),'| range',R[v].A.slice(0,1).map((a,i)=>{const q=K.map(k=>a.get(k)-R.G3.A[i].get(k));return f(Math.min(...q))+'..'+f(Math.max(...q))}).join()); }
