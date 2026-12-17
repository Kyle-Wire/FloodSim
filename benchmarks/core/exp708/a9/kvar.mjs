// Core EXP-2026-708 A9: unseen variants of compound sandbox cases, each scored by its base case's own rules
// (benchmarks/compound/run.mjs score()). The base entry in CASES is swapped for the run and put back after.
//   COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1 COMPOUND_GATEFLOW=1 node kvar.mjs [V1,V2,...] [stage,local]  -> JSON lines
import { CASES, runCase, score } from '../../../compound/run.mjs';
const fall2h = (t) => (t <= 7200 ? 1.5 : t >= 14400 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 7200);
const VARIANTS = {
  V1: ['K5', { tide: () => 1.3 }],            // K5, tide held at 1.3 m
  V2: ['K5', { tide: () => 2.0 }],            // K5, tide held at 2.0 m
  V3: ['K9', { river: 20 }],                  // K9, river 20 m3/s
  V4: ['K14', { tide: fall2h, hours: 6 }],    // K14, tide falls over 2 h
};
const ids = (process.argv[2] ?? Object.keys(VARIANTS).join(',')).split(','), rules = (process.argv[3] ?? 'stage,local').split(',');
for (const v of ids) for (const rule of rules) {
  const [base, over] = VARIANTS[v], keep = CASES[base]; CASES[base] = { ...keep, ...over };
  try { const r = await runCase(base, rule), sc = score(r);
    console.log(JSON.stringify({ variant: v, base, rule, pass: sc.every(x => x.pass), swmm: { raw: r.swmm.errorPct, shaft: r.swmm.correctedPct, full: r.swmm.fullyCorrectedPct }, outVol: +r.outVol.toFixed(2), rainV: r.rainV, score: sc }));
  } finally { CASES[base] = keep; }
}
