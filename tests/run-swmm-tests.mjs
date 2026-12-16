// SWMM WebAssembly engine tests (needs `npm run build:swmm` first).
//   node tests/run-swmm-tests.mjs
// Drives the synthetic Eastwick network through the same API the coupler uses: lateral inflow in, stride, heads,
// overflow and link flows out, then SWMM's own continuity report.
import { readFileSync } from 'node:fs';
import { loadSWMM, SWMM, nodeCrowns, xsectArea, slotArea, startJump, nodeArea, slotWidth } from '../src/swmm.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

const swmm = await loadSWMM();
check('engine loads', swmm.version >= 52000, `EPA SWMM ${swmm.version}`);

const inp = readFileSync(new URL('./fixtures/eastwick-synthetic.inp', import.meta.url), 'utf8');
swmm.open(inp);
const nNodes = swmm.count('NODE'), nLinks = swmm.count('LINK');
const section = (s) => inp.split(`[${s}]`)[1].split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.split(/\s+/)[0]);
const juncs = section('JUNCTIONS'), outs = section('OUTFALLS');
check('model opened', nNodes === juncs.length + outs.length && nLinks > 0, `${nNodes} nodes, ${nLinks} links`);

// 20 L/s into every junction for 30 min, then 30 min of draining
const ji = juncs.map(n => swmm.index('NODE', n)), oi = outs.map(n => swmm.index('NODE', n));
let vin = 0, maxHeadRise = 0, peakOut = 0, t = 0;
const inv = ji.map(i => swmm.node('HEAD', i));
while (t < 3600) {
  const q = t < 1800 ? 0.02 : 0;
  for (const i of ji) swmm.setLatFlow(i, q);
  t = swmm.stride(2); vin += q * ji.length * 2;
  ji.forEach((i, k) => { maxHeadRise = Math.max(maxHeadRise, swmm.node('HEAD', i) - inv[k]); });
  peakOut = Math.max(peakOut, oi.reduce((s, i) => s + swmm.node('INFLOW', i), 0));
}
check('strides reach the requested time', Math.abs(t - 3600) < 1e-6, `t = ${t.toFixed(1)} s`);
check('water routes to the outfalls', peakOut > 0.5 * 0.02 * ji.length, `peak outfall inflow ${peakOut.toFixed(2)} m³/s of ${(0.02 * ji.length).toFixed(2)} m³/s injected`);
check('pipes fill', maxHeadRise > 0.05, `max head rise ${maxHeadRise.toFixed(2)} m`);

// negative lateral inflow (water returned to the street) is accepted and mass-balanced
swmm.setLatFlow(ji[0], -0.001); swmm.stride(2); swmm.setLatFlow(ji[0], 0);
const mb = swmm.massBalance();
check('SWMM flow continuity', Math.abs(mb.flow) < 1, `${mb.flow.toFixed(3)} % (injected ${vin.toFixed(0)} m³)`);

// outfall stage (tidal backwater)
swmm.setOutfallStage(oi[0], 50); swmm.stride(2);
check('outfall stage accepted', Math.abs(swmm.node('HEAD', oi[0]) - 50) < 1e-6, `head ${swmm.node('HEAD', oi[0]).toFixed(2)} m`);

const rpt = swmm.finish();
const cont = rpt.match(/Continuity Error \(%\)\s*\.+\s*(-?[\d.]+)/g) || [];
check('report written', /Flow Routing Continuity/.test(rpt), cont.join(' | '));

{ // Core EXP-2026-701: water held above the crown of a surcharged junction is out of SWMM's books; shaftVolume puts it back
  const inp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
    'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', '',
    '[JUNCTIONS]', 'J0 0 3 0 30 0', 'J1 -0.2 3 0 30 0', '', '[OUTFALLS]', 'O1 5 FREE NO', '',
    '[CONDUITS]', 'C0 J0 J1 20 0.013 0 0 0 0', 'C1 J1 O1 20 0.013 0 0 0 0', '',
    '[XSECTIONS]', 'C0 CIRCULAR 0.3 0 0 0 1', 'C1 CIRCULAR 0.3 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'J1 20 0', 'O1 40 0', ''].join('\n');
  const { crowns, minSurfArea } = nodeCrowns(inp);
  check('nodeCrowns: highest conduit top at each junction, MIN_SURFAREA read', crowns.get('J0') === 0.3 && crowns.get('J1') === 0.3 && !crowns.has('O1') && minSurfArea === 1.2, JSON.stringify([...crowns]));
  const s = await loadSWMM(); s.open(inp); const j0 = s.index('NODE', 'J0');
  s.setLatFlow(j0, 0.01); s.stride(600); s.setLatFlow(j0, 0); s.stride(3000);
  const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft), plain = SWMM.continuity(rpt); s.dispose?.();
  check('shaft water: 6 m³ into a dead-end pipe (its outlet 5 m up) surcharges it; the books close once the shaft water is added',
    s.shaft.start === 0 && s.shaft.end > 0.5 && Math.abs(c.correctedPct) < Math.abs(c.errorPct) && Math.abs(c.correctedPct) <= 1 && plain.correctedPct === undefined,
    `SWMM ${c.errorPct} %, with ${c.shaftEndM3} m³ of shaft water ${c.correctedPct} %`);
}

{ // Core EXP-2026-702: a pipe filled only through a FIXED-stage outfall; the outfall half of the last pipe is out of the books
  check('xsectArea: circle half full, full, rectangle', Math.abs(xsectArea('CIRCULAR', 1, 0, 0.5) - Math.PI / 8) < 1e-12 && Math.abs(xsectArea('CIRCULAR', 1, 0, 2) - Math.PI / 4) < 1e-12 && xsectArea('RECT_CLOSED', 1, 2, 0.5) === 1);
  const inp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
    'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
    '[JUNCTIONS]', 'J0 0 3 0 30 0', '', '[OUTFALLS]', 'O1 -0.2 FREE NO', '',
    '[CONDUITS]', 'C0 J0 O1 200 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'O1 200 0', ''].join('\n');
  const { edges } = nodeCrowns(inp);
  check('nodeCrowns: the conduit touching the outfall', edges.length === 1 && edges[0].link === 'C0' && edges[0].L === 200 && edges[0].H === 1.5, JSON.stringify(edges));
  const s = await loadSWMM(); s.open(inp); const o1 = s.index('NODE', 'O1');
  for (let m = 0; m < 60; m++) { s.setOutfallStage(o1, 0.4); s.stride(60); } // the tide set each minute, as the coupler does
  const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft); s.dispose?.();
  // EXP-702 found the half-pipe term the right size but not exact (-42.5 % -> +5.4 % here; the pass line of 1 % was
  // not met, see the proposal's Result). This check pins what was measured: the term shrinks the miss at least fivefold.
  check('outfall half: the tide fills a pipe through its outlet; the half-pipe term shrinks the miss (not exact, EXP-702)',
    c.edgeHalfM3 > 1 && Math.abs(c.fullyCorrectedPct) < Math.abs(c.errorPct) / 5,
    `SWMM ${c.errorPct} %, outfall half ${c.edgeHalfM3} m³, corrected ${c.fullyCorrectedPct} %`);
}

{ // Core EXP-2026-713: a pipe standing full at the tide from the start; the outfall stage must be set before SWMM starts
  const inp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
    'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', '',
    '[JUNCTIONS]', 'J0 0 3 0.4 30 0', '', '[OUTFALLS]', 'O1 -0.2 FREE NO', '', // J0 starts at the tide (hotStage), the outfall below it
    '[CONDUITS]', 'C0 J0 O1 200 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'O1 200 0', ''].join('\n');
  const run = async (o) => { const s = await loadSWMM(); s.open(inp, o); const i = s.index('NODE', 'O1'); for (let m = 0; m < 60; m++) { s.setOutfallStage(i, 0.4); s.stride(60); } const c = SWMM.continuity(s.finish(), s.shaft); s.dispose?.(); return c; };
  const late = await run(), plain = await run({}), early = await run({ outfallStages: [['O1', 0.4]] }), byIndex = await run({ outfallStages: new Map([[1, 0.4]]) });
  check('start stage: off is the plain open (identical books)', JSON.stringify(late) === JSON.stringify(plain), `${late.errorPct} vs ${plain.errorPct}`);
  check('start stage: a standing tide set only after start books a fill that never came in; set before start, the books close (EXP-713)',
    Math.abs(late.errorPct) > 5 && Math.abs(early.errorPct) < 1 && early.initialStored > late.initialStored,
    `after start ${late.errorPct} % (initial ${late.initialStored}), before start ${early.errorPct} % (initial ${early.initialStored}) (10^6 L)`);
  check('start stage: a node index works like a name', JSON.stringify(byIndex) === JSON.stringify(early), `${byIndex.errorPct} vs ${early.errorPct}`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
{ // Core EXP-2026-717: SWMM's start state (average end depth capped at full, no slot) is not what the first step stores
  const opts = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'START_DATE 01/01/2000', 'START_TIME 00:00:00',
    'END_DATE 01/01/2000', 'END_TIME 01:00:00', 'REPORT_STEP 00:05:00', 'ROUTING_STEP 1', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT', 'LENGTHENING_STEP 0', ''];
  // by hand: a 1 m circular pipe, 100 m, ends at 2.0 m (surcharged) and 0.3 m
  const two = [...opts, '[JUNCTIONS]', 'A 0 3 2 30 0', 'B 0 3 0.3 30 0', '', '[CONDUITS]', 'P A B 100 0.013 0 0 0 0', '', '[XSECTIONS]', 'P CIRCULAR 1 0 0 0 1', ''].join('\n');
  const d = { A: 2, B: 0.3 }, w = 0.01 * 1, // y / yFull = 2 > 1.78: slot width 1 % of the width (getSlotWidth)
    byHand = 100 * (0.5 * (Math.PI / 4 + 1 * w + xsectArea('CIRCULAR', 1, 0, 0.3)) - xsectArea('CIRCULAR', 1, 0, 0.65));
  const sj = startJump(two, n => d[n]), ex = startJump(two.replace('SURCHARGE_METHOD SLOT', 'SURCHARGE_METHOD EXTRAN'), n => d[n]);
  check('start jump: slot area above the crown and average area vs area of average depth, by hand',
    Math.abs(sj.m3 - byHand) < 1e-9 && sj.skipped === 0 && Math.abs(slotArea('CIRCULAR', 1, 0, 2) - (Math.PI / 4 + w)) < 1e-12 && Math.abs(sj.m3 - ex.m3 - 100 * w / 2) < 1e-9,
    `${sj.m3.toFixed(3)} m³ (by hand ${byHand.toFixed(3)}), EXTRAN ${ex.m3.toFixed(3)} m³`);
  // still water standing 0.4 m over a 1.5 m pipe's crown at both ends: nothing moves, yet SWMM books an error
  const pool = [...opts, '[JUNCTIONS]', 'J0 0 3 1.9 30 0', 'J1 0 3 1.9 30 0', '', '[OUTFALLS]', 'O1 2.5 FREE NO', '',
    '[CONDUITS]', 'C0 J0 J1 200 0.013 0 0 0 0', 'C1 J1 O1 10 0.013 2.5 0 0 0', '', // the outlet stands 0.6 m above the water
    '[XSECTIONS]', 'C0 CIRCULAR 1.5 0 0 0 2', 'C1 CIRCULAR 0.3 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'J1 200 0', 'O1 210 0', ''].join('\n');
  const s = await loadSWMM(); s.open(pool); s.stride(3600); const c = SWMM.continuity(s.finish(), s.shaft); s.dispose?.();
  check('start jump: a still surcharged pool books an error that the start term closes (2 barrels)',
    c.startJumpM3 > 1 && Math.abs(c.errorPct) > 0.5 && Math.abs(c.bookedPct) < Math.abs(c.errorPct) / 5,
    `SWMM ${c.errorPct} %, fully corrected ${c.fullyCorrectedPct} %, start jump ${c.startJumpM3} m³, booked ${c.bookedPct} %`);
}

// Core EXP-2026-720/721: a still pool filled into a sloped dead-end pipe. SWMM's own continuity error is its node-area
// storage minus its booked conduit storage (k = 1); surcharged here, where the shaft reading over-reads.
{
  const fillInp = ['[OPTIONS]', 'FLOW_UNITS CMS', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'ALLOW_PONDING NO', 'START_DATE 01/01/2000',
    'START_TIME 00:00:00', 'END_DATE 01/01/2000', 'END_TIME 02:00:00', 'ROUTING_STEP 1', 'VARIABLE_STEP 0.75', 'MIN_SURFAREA 1.2', 'SURCHARGE_METHOD SLOT',
    'MIN_SLOPE 0', 'HEAD_TOLERANCE 0.0015', '', '[JUNCTIONS]', 'J0 0 30 0 0 0', 'J1 -0.4 30 0 0 0', '', '[OUTFALLS]', 'OX -9 FREE NO', '',
    '[CONDUITS]', 'C0 J0 J1 50 0.013 0 0 0 0', '', '[XSECTIONS]', 'C0 CIRCULAR 0.6 0 0 0 1', '', '[COORDINATES]', 'J0 0 0', 'J1 50 0', 'OX 60 0', ''].join('\n');
  const V = 1.25 * 50 * Math.PI * 0.36 / 4, Q = 0.02, tFill = V / Q;
  const s = await loadSWMM(); s.open(fillInp); const j0 = s.index('NODE', 'J0'); let t = 0;
  while (t < tFill + 1800) { s.setLatFlow(j0, t < tFill ? Math.min(Q, (tFill - t) * Q) : 0); t += 1; s.stepTo(t); }
  const c = SWMM.continuity(s.finish(), s.shaft), loss = c.errorPct / 100 * V, term = c.nodeAreaEndM3 - c.nodeAreaStartM3;
  check('node area: a still surcharged pool books the node-area term (k = 1), closer than the shaft reading',
    loss > 0.5 && Math.abs(loss - term) < 0.1 && Math.abs(c.nodePct) < Math.abs(c.correctedPct),
    `loss ${loss.toFixed(3)} m³, node-area ${term.toFixed(3)} m³, raw ${c.errorPct} %, shaft ${c.correctedPct} %, node ${c.nodePct} %`);
  check('node area: slot width is SWMM getWidth (Sjoberg above 0.985 of full, 1 % above 1.78)',
    Math.abs(slotWidth('CIRCULAR', 1, 0, 1.0) - 0.5423 * Math.exp(-1)) < 1e-9 && slotWidth('CIRCULAR', 1, 0, 2) === 0.01 && slotWidth('RECT_CLOSED', 1, 2, 0.5) === 2 && slotWidth('CIRCULAR', 1, 0, 0.5, true) === 1,
    `w(1.0) ${slotWidth('CIRCULAR', 1, 0, 1.0).toFixed(4)}, w(2) ${slotWidth('CIRCULAR', 1, 0, 2)}`);
  const empty = nodeArea(fillInp, () => 0);
  check('node area: an empty network reads zero', empty.m3 === 0 && empty.skipped === 0, `${empty.m3} m³, ${empty.skipped} skipped`);
}

process.exit(fails ? 1 : 0);
