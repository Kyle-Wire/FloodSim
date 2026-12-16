// Core EXP-2026-721: the node-area reading (SWMM.continuity nodePct) on the compound sandbox K cases, vendored wasm.
//   COMPOUND_SHAFT=1 node benchmarks/core/exp721/k721.mjs [K1,K2,...] [stage,local] -> JSON lines
import { CASES, runCase } from '../../compound/run.mjs';
const ids = (process.argv[2] ?? Object.keys(CASES).join(',')).split(','), rules = (process.argv[3] ?? 'stage,local').split(',');
for (const id of ids) for (const rule of rules) {
  const r = await runCase(id, rule), w = r.swmm;
  console.log(JSON.stringify({ case: id, rule, rawPct: w.errorPct, correctedPct: w.correctedPct, fullyCorrectedPct: w.fullyCorrectedPct, bookedPct: w.bookedPct ?? null,
    nodePct: w.nodePct ?? null, nodeAreaStartM3: w.nodeAreaStartM3, nodeAreaEndM3: w.nodeAreaEndM3, nodeSkipped: w.nodeSkipped, startJumpM3: w.startJumpM3, edgeHalfM3: w.edgeHalfM3,
    shaftEndM3: w.shaftEndM3, inflowML: w.externalInflow, toNetworkM3: +r.totals.toNetwork.toFixed(3), headsEnd: r.headsEnd.map(h => +h.toFixed(3)) }));
}
