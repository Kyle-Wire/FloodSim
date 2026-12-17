// Core EXP-2026-708 A17: held pipe -> shut stub gate (toINP gateStub) vs a dead-end twin, SWMM alone (vendored),
// read with nodePct and nodeOutPct (outfall-ended conduits at the outfall's own depth). seen = A17's 9 post hoc cases.
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const fine = { x0: 0, y1: 0, dx: 1 };
const seen = [1.6, 0.9, 0.3].flatMap(tide => [2, 4, 8].map(Ls => ({ set: 'seen', L: 44, D: 0.6, tide, Ls })));
const unseen = [0.45, 0.9].flatMap(D => [44, 80].flatMap(L => [1.2, 0.6].map(tide => ({ set: 'unseen', L, D, tide, Ls: 2 }))));
for (const c of [...seen, ...unseen]) {
  const res = {};
  for (const lay of ['twin', 'stub']) {
    const o = lay === 'twin' ? { name: 'O1', invert: -0.6, depth: 30, p: [c.L, 0] } : { name: 'O1', invert: -0.6, outfall: true, toStream: true, gated: true, p: [c.L, 0] };
    const n = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: c.L, D: c.D, inOffset: 0, outOffset: 0 }], nodes: [{ name: 'J0', invert: -0.3, depth: 1.5, p: [0, 0] }, o] };
    if (lay === 'twin') n.nodes.push({ name: 'OX', invert: -9, outfall: true, p: [c.L + 20, 0] });
    const inp = toINP(n, fine, { durationS: 7200, gateStub: true, pressurise: true }).replace(/(O1_g\s+O1_j\s+O1\s+)2\.000/, `$1${c.Ls.toFixed(3)}`);
    const s = await loadSWMM(); s.open(inp, lay === 'stub' ? { outfallStages: [['O1', c.tide]] } : {});
    const j0 = s.index('NODE', 'J0'), oi = s.index('NODE', 'O1'); let inV = 0; const Q = 15 / 3000;
    for (let t = 0; t < 7200; t++) { if (lay === 'stub') s.setOutfallStage(oi, c.tide); const q = t < 3000 ? Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q; }
    const hJ0 = s.node('HEAD', j0), k = SWMM.continuity(s.finish(), s.shaft);
    res[lay] = { J0: +hJ0.toFixed(3), nodePct: k.nodePct, nodeOutPct: k.nodeOutPct, lossNode: k.nodePct * inV / 100, lossOut: k.nodeOutPct * inV / 100 };
  }
  console.log(JSON.stringify({ ...c, twin: res.twin, stub: res.stub, E_node: +(res.stub.lossNode - res.twin.lossNode).toFixed(3), E_out: +(res.stub.lossOut - res.twin.lossOut).toFixed(3), twinSame: res.twin.nodePct === res.twin.nodeOutPct }));
}
