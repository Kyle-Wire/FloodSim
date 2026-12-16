// Core EXP-2026-708 post hoc (after the ledger result): the same pipe ending at a junction with no outlet, so J0 shows the true level of 120 m3 in the pipe
import { loadSWMM, xsectArea } from '../../../src/swmm.js';
const inp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
  'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
  '[JUNCTIONS]', 'J0 0 3 0 30 0', 'O1 -0.2 3 0 30 0', '', '[OUTFALLS]', 'OX -5 FREE NO', '',
  '[CONDUITS]', 'C0 J0 O1 200 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'O1 200 0', 'OX 300 0', ''].join('\n');
const s = await loadSWMM(); s.open(inp); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1');
for (let m = 0; m < 60; m++) { for (let k = 0; k < 60; k++) { s.setLatFlow(j0, m < 40 ? 0.05 : 0); s.stride(1); } if ([10, 40, 60].includes(m + 1)) { const yu = s.node('DEPTH', j0), yo = s.node('DEPTH', o1); console.log(m + 1, 'J0', yu.toFixed(3), 'O1', yo.toFixed(3), 'level', (yu).toFixed(3), (yo - 0.2).toFixed(3)); } }
const rpt = s.finish(); console.log(rpt.match(/Continuity Error \(%\)[ .]+(-?[\d.]+)/g));
