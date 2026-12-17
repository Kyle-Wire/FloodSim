// Core EXP-2026-719: gate-free dead-end pipes P1-P3 (unseen), filled to 10-90 % then still 1 h, vendored SWMM.
// Books loss (inflow - booked storage change) vs the sloped-pool term (level-pool integral minus L (a1 + a2) / 2).
//   node run719.mjs -> run719.jsonl lines + a summary line
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const PIPES = { P1: { L: 100, D: 0.9, z0: 0.0, z1: -0.5, Q: 0.02 }, P2: { L: 60, D: 0.45, z0: 0.0, z1: -0.1, Q: 0.02 }, P3: { L: 30, D: 1.2, z0: 0.0, z1: -0.6, Q: 0.05 } };
const K = 0.723, area = (D, y) => { const R = D / 2; y = Math.max(0, Math.min(D, y)); const th = 2 * Math.acos((R - y) / R); return R * R * (th - Math.sin(th)) / 2; };
const inp = (p, hours) => `[OPTIONS]
FLOW_UNITS CMS
FLOW_ROUTING DYNWAVE
LINK_OFFSETS DEPTH
ALLOW_PONDING NO
START_DATE 01/01/2000
START_TIME 00:00:00
END_DATE 01/01/2000
END_TIME ${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.round((hours % 1) * 60)).padStart(2, '0')}:00
REPORT_STEP 00:05:00
WET_STEP 00:01:00
DRY_STEP 00:01:00
ROUTING_STEP 1
VARIABLE_STEP 0.75
MIN_SURFAREA 1.2
NORMAL_FLOW_LIMITED BOTH
INERTIAL_DAMPING PARTIAL
SURCHARGE_METHOD SLOT
MIN_SLOPE 0
MAX_TRIALS 8
HEAD_TOLERANCE 0.0015
THREADS 1

[JUNCTIONS]
J0 ${p.z0} 10 0 0 0
J1 ${p.z1} 10 0 0 0

[OUTFALLS]
OX -9 FREE NO

[CONDUITS]
C0 J0 J1 ${p.L} 0.013 0 0 0 0

[XSECTIONS]
C0 CIRCULAR ${p.D} 0 0 0 1

[REPORT]
INPUT NO
NODES NONE
LINKS NONE

[COORDINATES]
J0 0 0
J1 ${p.L} 0
OX ${p.L + 10} 0
`;
const rows = [];
for (const [id, p] of Object.entries(PIPES)) for (const f of [0.1, 0.25, 0.5, 0.75, 0.9]) {
  const full = p.L * Math.PI * p.D * p.D / 4, V = f * full, tFill = V / p.Q, hours = (tFill + 3600) / 3600 + 0.05;
  const s = await loadSWMM(); s.open(inp(p, Math.ceil(hours * 60) / 60)); const j0 = s.index('NODE', 'J0'), j1 = s.index('NODE', 'J1');
  let t = 0, h0 = 0, h1 = 0; while (t < tFill + 3600) { s.setLatFlow(j0, t < tFill ? Math.min(p.Q, (tFill - t) * p.Q) : 0); t += 1; s.stepTo(t); }
  h0 = s.node('HEAD', j0); h1 = s.node('HEAD', j1);
  const c = SWMM.continuity(s.finish(), s.shaft), loss = c.errorPct / 100 * V;
  const trap = p.L * (area(p.D, h0 - p.z0) + area(p.D, h1 - p.z1)) / 2; let integ = 0; const n = 4000;
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, h = h0 + (h1 - h0) * x; integ += area(p.D, h - (p.z0 + (p.z1 - p.z0) * x)) * p.L / n; }
  const r = { pipe: id, fill: f, VM3: +V.toFixed(2), rawPct: c.errorPct, shaftPct: c.correctedPct, lossM3: +loss.toFixed(3), wedgeM3: +(integ - trap).toFixed(3), h0: +h0.toFixed(3), h1: +h1.toFixed(3) };
  rows.push(r); console.log(JSON.stringify(r));
}
const l = rows.map(r => r.lossM3), w = rows.map(r => r.wedgeM3), m = l.reduce((a, b) => a + b) / l.length;
const r2 = (k) => 1 - l.reduce((a, v, i) => a + (v - k * w[i]) ** 2, 0) / l.reduce((a, v) => a + (v - m) ** 2, 0);
const kFit = l.reduce((a, v, i) => a + v * w[i], 0) / w.reduce((a, v) => a + v * v, 0);
const signBad = rows.filter(r => Math.abs(r.wedgeM3) > 0.05 && Math.sign(r.wedgeM3) !== Math.sign(r.lossM3)).length;
console.log(JSON.stringify({ summary: true, R2_k0723: +r2(K).toFixed(3), kFit: +kFit.toFixed(3), R2_kFit: +r2(kFit).toFixed(3), signDisagree: signBad, n: rows.length }));
