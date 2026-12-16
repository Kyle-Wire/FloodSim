// watch_points.json for EXP-520: the Beach 35 St sensor (location only; no depth read), its 5 m disc, and every run cell (2 m) whose centre is within 5 m, one point each, for the A5 read over time.
import fs from 'node:fs';const G=await import('file:///C:/Users/kylew/FloodSim-cb520/src/geo.js');
const S=[-73.7678,40.5966],x0=603552,y1=4495432,z=18,s=2,[X,Y]=G.toUTM(S[0],S[1],z),pts=[{name:'sensor',lon:S[0],lat:S[1],radiusM:1},{name:'sensor-5m',lon:S[0],lat:S[1],radiusM:5}];
const i0=Math.floor((X-x0)/s-0.5)-4,j0=Math.floor((y1-Y)/s-0.5)-4;
for(let j=j0;j<j0+10;j++)for(let i=i0;i<i0+10;i++){const x=x0+(i+.5)*s,y=y1-(j+.5)*s;if(Math.hypot(x-X,y-Y)<=5){const [lo,la]=G.fromUTM(x,y,z);pts.push({name:`c${i}_${j}`,lon:+lo.toFixed(7),lat:+la.toFixed(7),radiusM:0.5})}}
const j={note:'EXP-2026-520: Beach 35 St sensor position (lon/lat from tidal EXP-310 brief), 5 m disc, and each 2 m run cell centred within 5 m (radiusM 0.5 -> that one cell). No sensor reading in this file.',points:pts};
for(const t of['CB520','TB520'])fs.writeFileSync(`projects/TIDE-edgemere-2025-10-30-${t}/watch_points.json`,JSON.stringify(j,null,1));console.log(pts.length,'points',X,Y);
