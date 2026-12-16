// Core EXP-2026-720: unseen gate-free dead-end fills (surcharged and not) and a 2-pipe network, vendored SWMM.
// Raw books loss (raw % x inflow) against nodeAreaM3 (k = 1, nodearea.mjs) and EXP-701's shaft reading.
//   node benchmarks/core/exp720/run720.mjs > benchmarks/core/exp720/run720.jsonl
import { loadSWMM, SWMM } from '../../../src/swmm.js';
import { nodeAreaM3 } from './nodearea.mjs';
const pipe = (L, D, z0, z1, Q) => ({ nodes: { J0: z0, J1: z1 }, links: [{ a: 'J0', b: 'J1', L, D }], Q });
const NETS = {
  P1: pipe(100, 0.9, 0.0, -0.5, 0.02), P2: pipe(60, 0.45, 0.0, -0.1, 0.02), P3: pipe(30, 1.2, 0.0, -0.6, 0.05),
  P4: pipe(80, 0.75, 0.0, -0.8, 0.03), P5: pipe(50, 0.6, 0.0, 0.0, 0.02),
  N1: { nodes: { J0: 0.0, J1: -0.2, J2: -0.4 }, links: [{ a: 'J0', b: 'J1', L: 40, D: 0.6 }, { a: 'J1', b: 'J2', L: 40, D: 0.6 }], Q: 0.02 },
};
const CASES = [
  ...['P1', 'P2', 'P3'].flatMap(id => [1.05, 1.2, 1.4].map(f => [id, f, 1.2])),
  ...[0.2, 0.6, 0.95, 1.2, 1.5].map(f => ['P4', f, 1.2]), ...[0.3, 0.7, 1.2].map(f => ['P5', f, 1.2]),
  ...[0.5, 0.9, 1.3].map(f => ['N1', f, 1.2]), ['P4', 1.5, 0.5],
];
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}:00`;
const inp = (net, hours, ms) => `[OPTIONS]
FLOW_UNITS CMS
FLOW_ROUTING DYNWAVE
LINK_OFFSETS DEPTH
ALLOW_PONDING NO
START_DATE 01/01/2000
START_TIME 00:00:00
END_DATE 01/01/2000
END_TIME ${hhmm(hours)}
REPORT_STEP 00:05:00
WET_STEP 00:01:00
DRY_STEP 00:01:00
ROUTING_STEP 1
VARIABLE_STEP 0.75
MIN_SURFAREA ${ms}
NORMAL_FLOW_LIMITED BOTH
INERTIAL_DAMPING PARTIAL
SURCHARGE_METHOD SLOT
MIN_SLOPE 0
MAX_TRIALS 8
HEAD_TOLERANCE 0.0015
THREADS 1

[JUNCTIONS]
${Object.entries(net.nodes).map(([n, z]) => `${n} ${z} 30 0 0 0`).join('\n')}

[OUTFALLS]
OX -9 FREE NO

[CONDUITS]
${net.links.map((l, i) => `C${i} ${l.a} ${l.b} ${l.L} 0.013 0 0 0 0`).join('\n')}

[XSECTIONS]
${net.links.map((l, i) => `C${i} CIRCULAR ${l.D} 0 0 0 1`).join('\n')}

[REPORT]
INPUT NO
NODES NONE
LINKS NONE

[COORDINATES]
${Object.keys(net.nodes).map((n, i) => `${n} ${i * 50} 0`).join('\n')}
OX 999 0
`;
const rows = [];
for (const [id, f, ms] of CASES) {
  const net = NETS[id], full = net.links.reduce((a, l) => a + l.L * Math.PI * l.D * l.D / 4, 0), V = f * full, tFill = V / net.Q;
  const s = await loadSWMM(); s.open(inp(net, Math.ceil(((tFill + 3600) / 3600 + 0.05) * 60) / 60, ms));
  const j0 = s.index('NODE', 'J0'); let t = 0;
  while (t < tFill + 3600) { s.setLatFlow(j0, t < tFill ? Math.min(net.Q, (tFill - t) * net.Q) : 0); t += 1; s.stepTo(t); }
  const heads = Object.fromEntries(Object.keys(net.nodes).map(n => [n, s.node('HEAD', s.index('NODE', n))]));
  const c = SWMM.continuity(s.finish(), s.shaft), loss = c.errorPct / 100 * V, term = nodeAreaM3(net, heads, ms);
  const crownTop = Math.max(...net.links.map(l => Math.max(net.nodes[l.a], net.nodes[l.b]) + l.D));
  const r = { net: id, fill: f, minSurf: ms, VM3: +V.toFixed(2), surcharged: Math.min(...Object.values(heads)) > crownTop - 1e-9 || f > 1,
    rawPct: c.errorPct, shaftPct: c.correctedPct, lossM3: +loss.toFixed(3), nodeAreaM3: +term.nodeAreaM3.toFixed(3),
    residM3: +(loss - term.nodeAreaM3).toFixed(3), shaftResidM3: +(c.correctedPct / 100 * V).toFixed(3), heads: Object.fromEntries(Object.entries(heads).map(([k, v]) => [k, +v.toFixed(3)])) };
  rows.push(r); console.log(JSON.stringify(r));
}
const l = rows.map(r => r.lossM3), w = rows.map(r => r.nodeAreaM3), m = l.reduce((a, b) => a + b) / l.length;
const R2 = 1 - l.reduce((a, v, i) => a + (v - w[i]) ** 2, 0) / l.reduce((a, v) => a + (v - m) ** 2, 0);
const within = rows.filter(r => Math.abs(r.residM3) <= Math.max(0.10, 0.1 * Math.abs(r.lossM3))).length;
const sur = rows.filter(r => r.fill > 1), med = (a) => { a = [...a].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
console.log(JSON.stringify({ summary: true, n: rows.length, R2_k1: +R2.toFixed(4), within, surcharged: sur.length,
  medAbsResid_node: +med(sur.map(r => Math.abs(r.residM3))).toFixed(3), medAbsResid_shaft: +med(sur.map(r => Math.abs(r.shaftResidM3))).toFixed(3),
  H2_allShaftWithin05: sur.every(r => Math.abs(r.shaftPct) <= 0.5) }));
