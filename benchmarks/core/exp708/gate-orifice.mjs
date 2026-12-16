// Core EXP-2026-708 post hoc candidate for A1: the gate as a flap-gated orifice from a junction at the pipe end to an ungated outfall
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const mk = () => ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
  'END_DATE 01/01/2000', 'END_TIME 02:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
  '[JUNCTIONS]', 'J0 0 3 0 30 0', 'J1 -0.2 3.2 0 30 0', '', '[OUTFALLS]', 'O1 -0.2 FREE NO', '',
  '[CONDUITS]', 'C0 J0 J1 200 0.013 0 0 0 0', '', '[ORIFICES]', 'G1 J1 O1 SIDE 0 0.65 YES 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', 'G1 RECT_CLOSED 1.5 1.5 0 0', '', '[COORDINATES]', 'J0 0 0', 'J1 200 0', 'O1 201 0', ''].join('\n');
for (const [stage, Q] of [[1.5, 0.05], [0.4, 0.05], [0.4, 0.3], [0, 0.05], [-0.2, 0.3]]) {
  const s = await loadSWMM(); s.open(mk()); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), g1 = s.index('LINK', 'G1');
  let out = 0, back = 0, line = [];
  for (let m = 0; m < 120; m++) { for (let k = 0; k < 60; k++) { s.setOutfallStage(o1, Math.max(-0.2, stage)); s.setLatFlow(j0, m < 40 ? Q : 0); s.stride(1); const f = s.link('FLOW', g1); if (f > 0) out += f; else back -= f; }
    if ([10, 40, 120].includes(m + 1)) line.push(`${m + 1}: J0 ${s.node('DEPTH', j0).toFixed(3)}`); }
  const c = SWMM.continuity(s.finish(), s.shaft); console.log(`gate-orifice stage ${stage} Q ${Q}: ${line.join('  ')}  out ${out.toFixed(1)} back ${back.toFixed(2)} of ${(Q * 2400).toFixed(0)} m3, SWMM ${c.errorPct} %`);
}
