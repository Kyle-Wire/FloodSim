// Core EXP-2026-708 (FLD-E5b): per-minute books of one pipe into a gated tide outfall. Booked = inflow at J0 minus the
// pipe-end flow (sampled each second); held = pipe volume from node depths (L·(a_up + a_end)/2, as EXP-703), from the
// link's own depth (L·a(y_link)), plus the shaft above the crown at J0 (MIN_SURFAREA, EXP-701). Cases from argv or all.
//   node benchmarks/core/exp708/ledger.mjs [gated15|free15|gated04|gated00]
import { loadSWMM, SWMM, xsectArea } from '../../../src/swmm.js';
import { writeFileSync } from 'node:fs';
const L = 200, D = 1.5, AMIN = 1.2, Q = 0.05;
const CASES = { gated15: { stage: 1.5, gate: 'YES' }, free15: { stage: 1.5, gate: 'NO' }, gated04: { stage: 0.4, gate: 'YES' }, gated00: { stage: 0, gate: 'YES' } };
const inp = (gate) => ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
  'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', `MIN_SURFAREA ${AMIN}`, 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
  '[JUNCTIONS]', 'J0 0 3 0 30 0', '', '[OUTFALLS]', `O1 -0.2 FREE ${gate}`, '',
  '[CONDUITS]', 'C0 J0 O1 200 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'O1 200 0', ''].join('\n');
const a = (y) => xsectArea('CIRCULAR', D, 0, Math.max(0, Math.min(y, D)));
const out = {};
for (const id of (process.argv[2] ? [process.argv[2]] : Object.keys(CASES))) {
  const { stage, gate } = CASES[id], s = await loadSWMM(); s.open(inp(gate));
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), c0 = s.index('LINK', 'C0');
  let booked = 0, inflow = 0, toggles = 0, open = null, outVol = 0, backVol = 0; const rows = [];
  for (let m = 0; m < 60; m++) {
    const q = m < 40 ? Q : 0;
    for (let k = 0; k < 60; k++) {
      s.setOutfallStage(o1, stage); s.setLatFlow(j0, q); s.stride(1);
      const f = s.link('FLOW', c0); booked += q - f; inflow += q; if (f > 0) outVol += f; else backVol -= f;
      const op = Math.abs(f) > 1e-6; if (open !== null && op !== open) toggles++; open = op;
    }
    const yu = s.node('DEPTH', j0), yo = s.node('DEPTH', o1), yl = s.link('DEPTH', c0), shaft = AMIN * Math.max(0, yu - D);
    const Vn = L * (a(yu) + a(yo)) / 2 + shaft, Vl = L * a(yl) + shaft;
    rows.push({ min: m + 1, q, yu: +yu.toFixed(4), yo: +yo.toFixed(4), yl: +yl.toFixed(4), booked: +booked.toFixed(3), Vnodes: +Vn.toFixed(3), Vlink: +Vl.toFixed(3),
      gapNodes: +(Vn - booked).toFixed(3), gapLink: +(Vl - booked).toFixed(3), open, toggles });
  }
  const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft); s.dispose?.();
  const end = rows.at(-1), half = L / 2 * (a(end.yo) - a(Math.min(end.yu, D)));
  out[id] = { stage, gate, inflowM3: +inflow.toFixed(2), outM3: +outVol.toFixed(3), backM3: +backVol.toFixed(3), toggles, swmm: c, endHalfTermM3: +half.toFixed(3), rows };
  console.log(`\n== ${id} (stage ${stage} m, gate ${gate}): inflow ${inflow.toFixed(1)} m3, out ${outVol.toFixed(2)}, back ${backVol.toFixed(2)}, toggles ${toggles}; SWMM ${c.errorPct} % corrected ${c.correctedPct} % fully ${c.fullyCorrectedPct} %; end gap nodes ${end.gapNodes} m3 (${(100 * end.gapNodes / inflow).toFixed(2)} % of inflow), link ${end.gapLink} m3; L/2·(a(y_end)-a(y_up)) ${half.toFixed(2)} m3`);
  for (const r of rows) if ([1, 5, 10, 20, 30, 40, 41, 45, 50, 60].includes(r.min)) console.log(JSON.stringify(r));
}
writeFileSync(new URL('./ledger.json', import.meta.url), JSON.stringify(out, null, 1));
