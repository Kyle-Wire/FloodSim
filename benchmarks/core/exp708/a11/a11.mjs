// Core EXP-2026-708 A11: held-tide gated runs (A10 build) against a no-gate twin (COMPOUND_TWIN=1: O1 a dead-end
// junction), both read with the EXP-720 node-area term at the end heads. Run from a worktree whose vendor/swmm-wasm
// holds the A10 wasm. Inflow = the coupler's water to the network (m3; the report's 10^6 L has 3 decimals):
//   COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1 COMPOUND_GATEFLOW=1 [COMPOUND_TWIN=1] node a11.mjs W1,W5 stage,local -> JSON lines
import { CASES, runCase, score } from '../../../compound/run.mjs';
import { getW, getA } from '../../exp720/nodearea.mjs';
const rise = (t) => (t <= 1800 ? 1.3 : t >= 5400 ? 1.8 : 1.3 + 0.5 * (t - 1800) / 3600);
const fall2h = (t) => (t <= 7200 ? 1.5 : t >= 14400 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 7200);
const VARIANTS = {
  W1: ['K5', { tide: () => 1.6 }], W2: ['K5', { tide: () => 1.25 }], W3: ['K5', { tide: rise }], W4: ['K9', { tide: () => 1.5 }],
  W5: ['K5', { tide: () => 1.45 }], W6: ['K9', { tide: () => 1.7 }],   // A11 fresh
  V4: ['K14', { tide: fall2h, hours: 6 }],                              // A9/A10 regression case (reported, not scored)
};
// node-area reading for the sandbox pipe (J0 -0.30, end -0.60, 44 m x 0.6 m, MIN_SURFAREA 1.2): each node integrated
// as a level pool to its end head; 'junction' = SWMM's rule (max(halves, MIN_SURFAREA), unbooked node), 'flapEnd' =
// the A10 shut end (halves + MIN_SURFAREA booked below the crown, halves only above, column capped)
const L = 44, D = 0.6, MS = 1.2, INV = [-0.30, -0.60];
function reading(heads, endMode) {
  let S = 0, booked = 0; const n = 20000;
  for (const e of [0, 1]) {
    const zN = INV[e], zO = INV[1 - e], top = heads[e], mode = e === 1 ? endMode : 'junction';
    booked += L / 2 * getA(D, Math.max(0, top - zN));
    if (!(top > zN)) continue;
    for (let i = 0; i < n; i++) {
      const h = zN + (top - zN) * (i + 0.5) / n, ye = h - zN, yo = Math.max(0, h - zO), half = (getW(D, ye) + getW(D, (ye + yo) / 2)) * L / 4;
      S += (mode === 'junction' ? Math.max(half, MS) : half) * (top - zN) / n;
    }
  }
  return S - booked;
}
const ids = (process.argv[2] ?? 'W1,W2,W3,W4,W5,W6').split(','), rules = (process.argv[3] ?? 'stage,local').split(','), twin = !!process.env.COMPOUND_TWIN;
for (const v of ids) for (const rule of rules) {
  const [base, over] = VARIANTS[v], keep = CASES[base]; CASES[base] = { ...keep, ...over };
  try { const r = await runCase(base, rule), sc = score(r), V = r.totals.toNetwork + (r.swmm.initialStored ?? 0) * 1000, loss = r.swmm.errorPct / 100 * V;
    const nodeArea = reading(r.headsEnd, twin ? 'junction' : 'flapEnd');
    console.log(JSON.stringify({ variant: v, base, rule, twin, pass: sc.every(x => x.pass), failed: sc.filter(x => !x.pass).map(x => x.check),
      inflowM3: +V.toFixed(3), rawPct: r.swmm.errorPct, shaftPct: r.swmm.correctedPct, lossM3: +loss.toFixed(3), nodeAreaM3: +nodeArea.toFixed(3),
      residM3: +(loss - nodeArea).toFixed(3), heads: r.headsEnd.map(h => +h.toFixed(3)), outVol: +r.outVol.toFixed(2), rainV: r.rainV, rptInflowML: r.swmm.externalInflow, totals: r.totals }));
  } finally { CASES[base] = keep; }
}
