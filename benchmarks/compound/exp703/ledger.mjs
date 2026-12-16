// EXP-2026-703: per-minute ledger of a pipe filled only through a tide outfall. Pipe volume from node depths
// (L·(a_up + a_out)/2) against the water booked through the outlet (−q·dt, sampled each second).
import { loadSWMM, SWMM, xsectArea } from '../../../src/swmm.js';
import { writeFileSync } from 'node:fs';
const out = {};
const L = 200, D = 1.5;
const inp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
  'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
  '[JUNCTIONS]', 'J0 0 3 0 30 0', '', '[OUTFALLS]', 'O1 -0.2 FREE NO', '',
  '[CONDUITS]', 'C0 J0 O1 200 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'O1 200 0', ''].join('\n');
for (const mode of (process.argv[2] ? [process.argv[2]] : ['step', 'ramp', 'updown'])) {
  const s = await loadSWMM(); s.open(inp);
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), c0 = s.index('LINK', 'C0');
  let booked = 0; const rows = [];
  for (let m = 0; m < 60; m++) {
    const z = mode === 'step' ? 0.4 : mode === 'ramp' ? 0.4 * Math.min(1, (m + 1) / 30) : 0.4 * (1 - Math.abs((m + 1) - 30) / 30);
    s.setOutfallStage(o1, z);
    for (let k = 0; k < 60; k++) { s.stride(1); booked += -s.link('FLOW', c0) * 1; }
    const yu = s.node('DEPTH', j0), yo = s.node('DEPTH', o1);
    const V = L * (xsectArea('CIRCULAR', D, 0, Math.min(yu, D)) + xsectArea('CIRCULAR', D, 0, Math.min(yo, D))) / 2;
    rows.push({ min: m + 1, z, yu: +yu.toFixed(4), yo: +yo.toFixed(4), V: +V.toFixed(3), booked: +booked.toFixed(3), gap: +(V - booked).toFixed(3) });
  }
  const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft); s.dispose?.();
  console.log(`\n== ${mode}: SWMM ${c.errorPct} %, half ${c.edgeHalfM3} m3, corrected ${c.fullyCorrectedPct} %`);
  out[mode] = { errorPct: c.errorPct, edgeHalfM3: c.edgeHalfM3, fullyCorrectedPct: c.fullyCorrectedPct, rows };
  for (const r of rows) if ([1, 2, 3, 5, 10, 15, 20, 30, 45, 60].includes(r.min)) console.log(JSON.stringify(r));
}
writeFileSync(new URL('./ledger.json', import.meta.url), JSON.stringify(out, null, 1));
