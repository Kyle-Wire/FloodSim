// Core EXP-2026-708 A15 post hoc (not part of the verdict): A14's held single pipe read with nodePct, three layouts:
// Gated YES (vendored), the stub gate, and a dead-end twin (O1 a junction, an unconnected FREE outfall SWMM requires).
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
import { stubInp } from '../a14/stub.mjs';
const fine = { x0: 0, y1: 0, dx: 1 }, c = { L: 200, D: 1.5, j: [0, 3], o: -0.2, Q: 0.05, dur: 7200, tide: 1.5 };
for (const lay of ['gated', 'stub', 'twin']) {
  const nodes = [{ name: 'J0', invert: c.j[0], depth: c.j[1], p: [0, 0] }, { name: 'O1', invert: c.o, outfall: true, toStream: true, gated: true, p: [c.L, 0] }];
  if (lay === 'twin') { Object.assign(nodes[1], { outfall: false, gated: false, toStream: false, depth: 3.5 }); nodes.push({ name: 'OX', invert: -9, depth: 0, outfall: true, outfallType: 'FREE', p: [c.L + 50, 0] }); }
  const n = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: c.L, D: c.D, inOffset: 0, outOffset: 0 }], nodes };
  let inp = toINP(n, fine, { durationS: c.dur }); if (lay === 'stub') inp = stubInp(inp);
  const s = await loadSWMM(); s.open(inp); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), oj = s.index('NODE', 'O1_j');
  let inV = 0;
  for (let t = 0; t < c.dur; t++) { if (lay !== 'twin') s.setOutfallStage(o1, c.tide); const q = t < 2400 ? c.Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q; }
  const hJ0 = s.node('HEAD', j0), hEnd = s.node('HEAD', lay === 'stub' ? oj : o1), r = SWMM.continuity(s.finish(), s.shaft);
  console.log(JSON.stringify({ layout: lay, inM3: +inV.toFixed(1), J0: +hJ0.toFixed(4), endHead: +hEnd.toFixed(4), rawPct: r.errorPct, nodePct: r.nodePct, residM3: +(r.nodePct / 100 * inV).toFixed(3), edgeHalfM3: r.edgeHalfM3, nodeAreaEndM3: r.nodeAreaEndM3, startJumpM3: r.startJumpM3 }));
}
