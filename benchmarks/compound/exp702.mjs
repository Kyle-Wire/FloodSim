// Core EXP-2026-702: SWMM's books for K-cases with and without the shaft-water and outfall-half corrections, printed
// for every case (also those under the scorer's 10 m³ floor). Settings come from the COMPOUND_* environment as run.mjs.
//   COMPOUND_SHAFT=1 [COMPOUND_STUB=2] node benchmarks/compound/exp702.mjs K1,K5,K9
import { runCase } from './run.mjs';
for (const id of (process.argv[2] ?? 'K1,K5,K9').split(',')) {
  const r = await runCase(id, 'local'), w = r.swmm;
  console.log(JSON.stringify({ case: id, stub: process.env.COMPOUND_STUB ?? '0', lengthen: !process.env.COMPOUND_NOLENGTHEN, inflowML: w.externalInflow, outflowML: w.externalOutflow,
    raw: w.errorPct, shaftM3: w.shaftEndM3 - w.shaftStartM3, shaft: w.correctedPct, edgeM3: w.edgeHalfM3, full: w.fullyCorrectedPct }));
}
