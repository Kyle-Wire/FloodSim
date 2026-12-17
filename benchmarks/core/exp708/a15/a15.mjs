// Core EXP-2026-708 A15: the A14 stub gate (COMPOUND_GATESTUB=1, vendored SWMM) in the coupled scene against the no-gate
// twin (COMPOUND_TWIN=1), both read with SWMM.continuity nodePct (EXP-721, as in src). Residual m3 = nodePct/100 x V.
//   COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1 (COMPOUND_GATESTUB=1 | COMPOUND_TWIN=1) node a15.mjs W1,W5 stage,local -> JSON lines
import { CASES, runCase, score } from '../../../compound/run.mjs';
const rise = (t) => (t <= 1800 ? 1.3 : t >= 5400 ? 1.8 : 1.3 + 0.5 * (t - 1800) / 3600);
const fall2h = (t) => (t <= 7200 ? 1.5 : t >= 14400 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 7200);
const VARIANTS = { W1: ['K5', { tide: () => 1.6 }], W2: ['K5', { tide: () => 1.25 }], W3: ['K5', { tide: rise }], W4: ['K9', { tide: () => 1.5 }],
  W5: ['K5', { tide: () => 1.45 }], W6: ['K9', { tide: () => 1.7 }], V4: ['K14', { tide: fall2h, hours: 6 }], K7: ['K7', {}], K14: ['K14', {}] };
const ids = process.argv[2].split(','), rules = (process.argv[3] ?? 'stage,local').split(',');
const build = process.env.COMPOUND_GATESTUB ? 'stub' : process.env.COMPOUND_TWIN ? 'twin' : 'vendored';
for (const v of ids) for (const rule of rules) {
  const [base, over] = VARIANTS[v], keep = CASES[base]; CASES[base] = { ...keep, ...over };
  try { const r = await runCase(base, rule), sc = score(r), V = r.totals.toNetwork + (r.swmm.initialStored ?? 0) * 1000;
    console.log(JSON.stringify({ variant: v, base, rule, build, pass: sc.every(x => x.pass), failed: sc.filter(x => !x.pass).map(x => x.check),
      V: +V.toFixed(3), rawPct: r.swmm.errorPct, nodePct: r.swmm.nodePct, residM3: +(r.swmm.nodePct / 100 * V).toFixed(3), edgeHalfM3: r.swmm.edgeHalfM3, startJumpM3: r.swmm.startJumpM3,
      J0: +r.headsEnd[0].toFixed(3), peakHead: +r.peakHead.toFixed(3), outVol: +r.outVol.toFixed(3), rainV: r.rainV, riverIn: r.riverIn, toNetwork: r.totals.toNetwork, wall: r.wallSeconds }));
  } catch (e) { console.log(JSON.stringify({ variant: v, base, rule, build, error: String(e).slice(0, 300) })); } finally { CASES[base] = keep; }
}
