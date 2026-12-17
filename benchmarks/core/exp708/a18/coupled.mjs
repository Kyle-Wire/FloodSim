// Core EXP-2026-708 A18 (A16 d, e): W1-W6 (+ V4) coupled in the compound sandbox, vendored SWMM, books read with nodePct.
//   COMPOUND_STARTSTAGE=1 COMPOUND_SHAFT=1 (COMPOUND_GATESTUB=1 | COMPOUND_TWIN=1) node a16/coupled.mjs W1,W2 stage,local
import { CASES, runCase, score } from '../../../compound/run.mjs';
const rise = (t) => (t <= 1800 ? 1.3 : t >= 5400 ? 1.8 : 1.3 + 0.5 * (t - 1800) / 3600);
const fall2h = (t) => (t <= 7200 ? 1.5 : t >= 14400 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 7200);
const VARIANTS = { W1: ['K5', { tide: () => 1.6 }], W2: ['K5', { tide: () => 1.25 }], W3: ['K5', { tide: rise }], W4: ['K9', { tide: () => 1.5 }],
  W5: ['K5', { tide: () => 1.45 }], W6: ['K9', { tide: () => 1.7 }], V4: ['K14', { tide: fall2h, hours: 6 }], K7: ['K7', {}], K14: ['K14', {}] };
const ids = (process.argv[2] ?? 'W1,W2,W3,W4,W5,W6').split(','), rules = (process.argv[3] ?? 'stage,local').split(',');
const build = process.env.COMPOUND_TWIN ? 'twin' : process.env.COMPOUND_GATESTUB ? 'gateStub' : 'gatedYES';
for (const v of ids) for (const rule of rules) {
  const [base, over] = VARIANTS[v], keep = CASES[base]; CASES[base] = { ...keep, ...over };
  try { const r = await runCase(base, rule), sc = score(r), V = r.totals.toNetwork + (r.swmm.initialStored ?? 0) * 1000;
    console.log(JSON.stringify({ variant: v, base, rule, build, failed: sc.filter(x => !x.pass).map(x => x.check), inflowM3: +V.toFixed(3),
      rawPct: r.swmm.errorPct, bookedPct: r.swmm.bookedPct, nodePct: r.swmm.nodePct, nodeLossM3: +(r.swmm.nodePct / 100 * V).toFixed(3), nodeOutPct: r.swmm.nodeOutPct, outLossM3: +(r.swmm.nodeOutPct / 100 * V).toFixed(3), heads: r.headsEnd.map(h => +h.toFixed(3)), outVol: +r.outVol.toFixed(2), totals: r.totals }));
  } finally { CASES[base] = keep; }
}
