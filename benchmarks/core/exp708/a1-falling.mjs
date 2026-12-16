// Core EXP-2026-708 A1 post hoc diagnosis (after the A1 FAIL): K7's falling tide on the single pipe. 0.05 m3/s into J0 for
// 40 min; stage 1.5 m to 2 h, falling to -0.8 m by 3 h, held to 5 h. Gated outfall (option off) vs gateOrifice; per-step
// books: inflow, orifice/conduit outflow, backflow, the pipe's own volume from its link volume, SWMM continuity.
//   node benchmarks/core/exp708/a1-falling.mjs [routing JSON]
import { toINP } from '../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const fine = { x0: 0, y1: 0, dx: 1 }, routing = JSON.parse(process.argv[2] ?? '{}');
const net = () => ({ opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 44, D: 0.6, inOffset: 0, outOffset: 0 }],
  nodes: [{ name: 'J0', invert: -0.3, depth: 1.5, p: [0, 0] }, { name: 'O1', invert: -0.6, outfall: true, toStream: true, gated: true, p: [44, 0] }] });
const tide = (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600), Q = 0.005;
for (const o of [{}, { gateOrifice: true }]) {
  const s = await loadSWMM(); s.open(toINP(net(), fine, { durationS: 18000, routing, ...o }));
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), lk = s.index('LINK', o.gateOrifice ? 'O1_G' : 'C0'), c0 = s.index('LINK', 'C0'), jg = o.gateOrifice ? s.index('NODE', 'O1_g') : -1;
  let out = 0, back = 0, inV = 0; const rows = [];
  for (let t = 0; t < 18000; t++) { s.setOutfallStage(o1, Math.max(-0.6, tide(t))); const q = t < 2400 ? Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q;
    const f = s.link('FLOW', lk); if (f > 0) out += f; else back -= f;
    if ((t + 1) % 1800 === 0) rows.push(`${((t + 1) / 3600).toFixed(1)} h J0 ${s.node('DEPTH', j0).toFixed(3)}${jg >= 0 ? ` Jg ${s.node('DEPTH', jg).toFixed(3)}` : ''} C0 ${s.link('FLOW', c0).toFixed(4)} out ${out.toFixed(2)}`); }
  const c = SWMM.continuity(s.finish(), s.shaft);
  console.log(o.gateOrifice ? 'gateOrifice' : 'option off', `in ${inV.toFixed(1)} out ${out.toFixed(2)} back ${back.toFixed(3)} m3, SWMM ${c.errorPct} %, corrected ${c.fullyCorrectedPct} %`); for (const r of rows) console.log('  ', r);
}
