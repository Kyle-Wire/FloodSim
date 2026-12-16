// Core EXP-2026-708 A10: fresh held-tide variants W1-W4 of compound sandbox cases (premises in the ledger's A10), each
// scored by its base case's own rules (benchmarks/compound/run.mjs score()); V1/V2/V4 of A9 for comparison.
//   COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1 COMPOUND_GATEFLOW=1 node kvar10.mjs [W1,W2,...] [stage,local]  -> JSON lines
import { CASES, runCase, score } from '../../../compound/run.mjs';
const rise = (t) => (t <= 1800 ? 1.3 : t >= 5400 ? 1.8 : 1.3 + 0.5 * (t - 1800) / 3600);
const fall2h = (t) => (t <= 7200 ? 1.5 : t >= 14400 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 7200);
const VARIANTS = {
  W1: ['K5', { tide: () => 1.6 }],            // K5, tide held at 1.6 m
  W2: ['K5', { tide: () => 1.25 }],           // K5, tide held at 1.25 m
  W3: ['K5', { tide: rise }],                 // K5, tide rising 1.3 -> 1.8 m between 0.5 h and 1.5 h
  W4: ['K9', { tide: () => 1.5 }],            // K9 (river 30 m3/s), tide 1.5 m
  V1: ['K5', { tide: () => 1.3 }], V2: ['K5', { tide: () => 2.0 }], V4: ['K14', { tide: fall2h, hours: 6 }], // A9's (seen)
};
const ids = (process.argv[2] ?? 'W1,W2,W3,W4').split(','), rules = (process.argv[3] ?? 'stage,local').split(',');
for (const v of ids) for (const rule of rules) {
  const [base, over] = VARIANTS[v], keep = CASES[base]; CASES[base] = { ...keep, ...over };
  try { const r = await runCase(base, rule), sc = score(r);
    console.log(JSON.stringify({ variant: v, base, rule, pass: sc.every(x => x.pass), swmm: { raw: r.swmm.errorPct, shaft: r.swmm.correctedPct, full: r.swmm.fullyCorrectedPct, inflowML: r.swmm.externalInflow, shaftEndM3: r.swmm.shaftEndM3 }, outVol: +r.outVol.toFixed(2), rainV: r.rainV, peakHead: r.peakHead, score: sc }));
  } finally { CASES[base] = keep; }
}
