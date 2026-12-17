// Core EXP-2026-708 A16 (a), (b): a1-layouts' held and falling single pipes, Gated YES vs toINP's gateStub (vendored
// SWMM), books read with nodePct (EXP-721) and the A14 stubInp layout alongside as a cross-check of the option.
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
import { stubInp } from '../a14/stub.mjs';
const fine = { x0: 0, y1: 0, dx: 1 };
const nets = { held: { L: 200, D: 1.5, j: [0, 3], o: -0.2, Q: 0.05, dur: 7200, tide: () => 1.5 }, falling: { L: 44, D: 0.6, j: [-0.3, 1.5], o: -0.6, Q: 0.005, dur: 18000, tide: (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600) } };
for (const [cn, c] of Object.entries(nets)) for (const lay of ['off', 'a14', 'gateStub']) {
  const n = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: c.L, D: c.D, inOffset: 0, outOffset: 0 }], nodes: [{ name: 'J0', invert: c.j[0], depth: c.j[1], p: [0, 0] }, { name: 'O1', invert: c.o, outfall: true, toStream: true, gated: true, p: [c.L, 0] }] };
  let inp = toINP(n, fine, { durationS: c.dur, gateStub: lay === 'gateStub' }); if (lay === 'a14') inp = stubInp(inp);
  const s = await loadSWMM(); s.open(inp); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), lk = s.index('LINK', lay === 'off' ? 'C0' : 'O1_g');
  let out = 0, back = 0, inV = 0, j40 = null, peak = 0;
  for (let t = 0; t < c.dur; t++) { s.setOutfallStage(o1, Math.max(c.o, c.tide(t))); const q = t < 2400 ? c.Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q; const f = s.link('FLOW', lk); if (f > 0) out += f; else back -= f; if (t === 2399) j40 = s.node('DEPTH', j0); peak = Math.max(peak, s.node('DEPTH', j0)); }
  const k = SWMM.continuity(s.finish(), s.shaft);
  console.log(JSON.stringify({ case: cn, layout: lay, J0at40min: +j40.toFixed(4), J0peak: +peak.toFixed(3), inM3: +inV.toFixed(2), outM3: +out.toFixed(2), backM3: +back.toFixed(3), rawPct: k.errorPct, fullyCorrectedPct: k.fullyCorrectedPct, bookedPct: k.bookedPct, nodePct: k.nodePct, edgeHalfM3: k.edgeHalfM3 }));
}
