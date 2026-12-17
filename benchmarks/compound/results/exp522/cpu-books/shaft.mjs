import fs from 'fs';
import { nodeCrowns } from '/home/user/FloodSim/src/swmm.js';
const d = '/home/user/FloodSim/benchmarks/compound/results/' + process.argv[2];
const inp = fs.readFileSync(`${d}/network.inp`, 'utf8');
const sec = (h) => (inp.split(new RegExp('\\[' + h + '\\]'))[1] ?? '').split(/\n\s*\[/)[0].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/));
const { crowns, minSurfArea } = nodeCrowns(inp);
const inv = new Map(sec('JUNCTIONS').map(a => [a[0], { z: +a[1], ymax: +a[2] }]));
for (const h of [-0.027, -0.5, -1.0]) { let v = 0, n = 0; for (const [k, c] of crowns) { const j = inv.get(k); const over = Math.min(h - (j.z + c), j.ymax - c); if (over > 0) { v += minSurfArea * over; n++; } } console.log(JSON.stringify({ head: h, minSurfArea: +minSurfArea.toFixed(3), surchargedNodes: n, of: crowns.size, shaftM3: +v.toFixed(0) })); }
