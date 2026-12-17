// Core EXP-2026-708 A8 post hoc (not a scored case): compound K5's pipe alone in SWMM, to see where the A6 patch lets a
// shut gate pass water. 44 m, 0.6 m pipe, J0 (invert -0.30, rim 1.5) -> gated outfall O1 (invert -0.60), stage held at
// 1.5 m (above the crown and above J0's rim), inflow into J0 Q for 1 h then a hold. pressurise = the sandbox's setting.
//   node k5-pipe.mjs <swmm.mjs> <label> [Q m3/s] [rim m]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const url = pathToFileURL(path.resolve(process.argv[2])).href, tag = process.argv[3] ?? 'build', Q = +(process.argv[4] ?? 0.02), rim = +(process.argv[5] ?? 1.8);
for (const pressurise of [true, false]) {
  const net = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 44, D: 0.6, inOffset: 0, outOffset: 0 }],
    nodes: [{ name: 'J0', invert: -0.30, depth: rim + 0.30, p: [0, 0] }, { name: 'O1', invert: -0.60, outfall: true, toStream: true, gated: true, p: [44, 0] }] };
  const s = await loadSWMM(url); s.open(toINP(net, { x0: 0, y1: 0, dx: 1 }, { durationS: 3 * 3600, pressurise }));
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), lk = s.index('LINK', 'C0');
  let fwd = 0, back = 0, opens = 0, last = false, maxO = -9; const tr = [];
  for (let t = 1; t <= 3 * 3600; t++) { s.setOutfallStage(o1, 1.5); s.setLatFlow(j0, t <= 3600 ? Q : 0); s.stride(1);
    const f = s.link('FLOW', lk); if (f > 0) fwd += f; else back -= f; const open = f > 1e-6; if (open && !last) opens++; last = open;
    const hO = s.node('HEAD', o1); maxO = Math.max(maxO, hO);
    if (t % 600 === 0) tr.push([t / 60, +s.node('HEAD', j0).toFixed(3), +hO.toFixed(3), +f.toFixed(4)]); }
  const c = SWMM.continuity(s.finish());
  console.log(JSON.stringify({ tag, pressurise, Q, inM3: Q * 3600, fwdM3: +fwd.toFixed(2), backM3: +back.toFixed(3), opens, maxHeadO1: +maxO.toFixed(3), errorPct: c.errorPct, trace: tr }));
}
