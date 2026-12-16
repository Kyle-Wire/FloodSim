import fs from 'fs';
import { nodeCrowns, xsectArea } from '/home/user/FloodSim/src/swmm.js';
for (const run of process.argv.slice(2)) {
  const d = `/home/user/FloodSim/benchmarks/compound/results/${run}`;
  const inp = fs.readFileSync(`${d}/network.inp`, 'utf8'), s = JSON.parse(fs.readFileSync(`${d}/summary.json`, 'utf8'));
  const sec = (h) => (inp.split(new RegExp('\\[' + h + '\\]'))[1] ?? '').split(/\n\s*\[/)[0].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/));
  const inv = new Map(sec('OUTFALLS').map(a => [a[0], { z: Number(a[1]), gated: a[a.length - 1] === 'YES' }]));
  const { edges } = nodeCrowns(inp);
  const pts = s.tide.pts, at = (t) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= t) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return pts.at(-1)[1]; };
  const T = s.storm.durationMin * 60, h0 = at(0), h1 = at(T);
  let e0 = 0, e1 = 0, g0 = 0, g1 = 0;
  for (const e of edges) { const o = inv.get(e.outfall); const v0 = 0.5 * e.L * xsectArea(e.shape, e.H, e.W, Math.max(0, h0 - o.z) - e.off), v1 = 0.5 * e.L * xsectArea(e.shape, e.H, e.W, Math.max(0, h1 - o.z) - e.off); e0 += v0; e1 += v1; if (o.gated) { g0 += v0; g1 += v1; } }
  const rpt = fs.readFileSync(`${d}/swmm_report.rpt`, 'utf8'), row = (l) => Number(rpt.match(new RegExp(l + '[ .]+(-?[\\d.]+)\\s+(-?[\\d.]+)'))[2]) * 1000;
  const ins = row('External Inflow') + row('Initial Stored Volume'), out = row('External Outflow') + row('Final Stored Volume') + row('Flooding Loss');
  const err = Number(rpt.match(/Continuity Error \(%\)[ .]+(-?[\d.]+)/)[1]), e = e1 - e0;
  console.log(JSON.stringify({ run, T, h0: +h0.toFixed(3), h1: +h1.toFixed(3), edges: edges.length, outfalls: inv.size, gatedOutfalls: [...inv.values()].filter(o => o.gated).length, insM3: ins, gapM3: +(ins - out).toFixed(0), errPct: err, edgeStartM3: +e0.toFixed(0), edgeEndM3: +e1.toFixed(0), gatedEdgeStartM3: +g0.toFixed(0), gatedEdgeEndM3: +g1.toFixed(0), edgeHalfM3: +e.toFixed(0), edgeCorrectedPct_noShaft: +(err + 100 * e / ins).toFixed(2), shareOfGap: +(-e / (ins - out)).toFixed(2) }));
}
