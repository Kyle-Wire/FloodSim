// Core EXP-2026-708 A1 post hoc (after the A1 FAIL, not a result): other gate layouts on the two single-pipe tests.
//   held: 200 m 1.5 m pipe, stage 1.5 over the crown for 2 h, 0.05 m3/s for 40 min; J0 at 40 min vs dead end 0.454 m
//   falling: K7's pipe (44 m, 0.6 m), stage 1.5 -> -0.8 m from 2 h to 3 h, 0.005 m3/s for 40 min; out vs in, SWMM error
// Layouts: off (outfall Gated YES); orifice (A1 build); condflap (outfall ungated, the last conduit's [LOSSES] FlapGate YES);
// orificeSlot (A1's orifice 0.05 m tall, same area); orificeStub (A1's orifice into a junction, then a 2 m conduit to the ungated outfall)
import { toINP } from '../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const fine = { x0: 0, y1: 0, dx: 1 };
const nets = { held: { L: 200, D: 1.5, j: [0, 3], o: -0.2, Q: 0.05, dur: 7200, tide: () => 1.5 }, falling: { L: 44, D: 0.6, j: [-0.3, 1.5], o: -0.6, Q: 0.005, dur: 18000, tide: (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600) } };
const inpFor = (c, lay) => {
  const n = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: c.L, D: c.D, inOffset: 0, outOffset: 0 }], nodes: [{ name: 'J0', invert: c.j[0], depth: c.j[1], p: [0, 0] }, { name: 'O1', invert: c.o, outfall: true, toStream: true, gated: true, p: [c.L, 0] }] };
  let inp = toINP(n, fine, { durationS: c.dur, gateOrifice: lay.startsWith('orifice') });
  if (lay === 'condflap') inp = inp.replace(/(O1\s+\S+\s+FREE\s+)YES/, '$1NO').replace('[XSECTIONS]', '[LOSSES]\nC0 0 0 0 YES\n\n[XSECTIONS]');
  if (lay === 'orificeSlot') { // A1's orifice, same Cd x area, but 0.05 m tall: full (head-difference flow) above 5 cm instead of a weir
    inp = inp.replace(/^(O1_G\s+RECT_CLOSED\s+)(\S+)(\s+)(\S+)/m, (m, a, r, b, w) => `${a}0.05${b}${(+r * +w / 0.05).toFixed(3)}`);
  }
  if (lay === 'orificeStub') { // the orifice into a junction O1_h, then a 2 m conduit (the pipe's section) to the ungated outfall
    inp = inp.replace(/^(O1_G\s+O1_g\s+)O1(\s)/m, '$1O1_h$2').replace(/(\[JUNCTIONS\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1O1_h ${c.o} ${(c.j[0] + c.j[1] - c.o).toFixed(3)} 0 0 0\n`)
      .replace(/(\[CONDUITS\][^\n]*\n(?:;;[^\n]*\n)?)/, '$1C0_h O1_h O1 2 0.013 0 0 0 0\n').replace(/(\[XSECTIONS\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1C0_h CIRCULAR ${c.D} 0 0 0 1\n`)
      .replace(/(\[COORDINATES\][^\n]*\n(?:;;[^\n]*\n)?)/, `$1O1_h ${c.L} 1\n`);
  }
  return inp;
};
for (const [cn, c] of Object.entries(nets)) for (const lay of ['off', 'orifice', 'condflap', 'orificeStub', 'orificeSlot']) {
  const s = await loadSWMM(); s.open(inpFor(c, lay)); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), lk = s.index('LINK', lay.startsWith('orifice') ? 'O1_G' : 'C0');
  let out = 0, back = 0, inV = 0, j40 = null, oIn = 0, stubBack = 0; const sh = lay === 'orificeStub' ? s.index('LINK', 'C0_h') : -1;
  for (let t = 0; t < c.dur; t++) { s.setOutfallStage(o1, Math.max(c.o, c.tide(t))); const q = t < 2400 ? c.Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q; const f = s.link('FLOW', lk); if (f > 0) out += f; else back -= f; if (t === 2399) j40 = s.node('DEPTH', j0); oIn += s.node('INFLOW', o1); if (sh >= 0) stubBack += Math.max(0, -s.link('FLOW', sh)); }
  const e = SWMM.continuity(s.finish(), s.shaft).errorPct;
  console.log(`${cn.padEnd(8)} ${lay.padEnd(9)} J0@40min ${j40.toFixed(3)}  in ${inV.toFixed(1)} out ${out.toFixed(2)} back ${back.toFixed(3)} m3, outfall INFLOW ${oIn.toFixed(2)}${sh >= 0 ? `, stub backflow ${stubBack.toFixed(2)}` : ''} m3  SWMM ${e} %`);
}
