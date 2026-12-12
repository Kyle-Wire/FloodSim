# EXP-2026-704: outfall backflow counted twice under tailwater 'stage' (F30 at shore outfalls)  (short proposal, T2)

Model / component: FloodSim / coupler (src/coupler.js), shared   Owner: Core   Date: 12 Dec 2026   Status: Proposed
Champion commit: main (after PR 77)   Candidate branch: claude/core-stage-backflow-*   Flood type: Core (tidal, compound, SLR use it)

1. **Question.** Compound's EXP-2026-506 verifier found the Hamilton CR combined balance at −0.42 % (~10,000 to 20,000
   m³ created) while SWMM's own books close (−0.23 %). Under 'stage' the coupler puts every outfall's INFLOW back on its
   cell, and SWMM reports backflow as positive INFLOW (F30), so tide water running up shore-outfall pipes is given to
   SWMM by the imposed stage AND put on the canal cell. Is that the whole −0.42 %?
2. **Fix tested (off by default).** Coupler `stageReturns: 'net'` (app checkbox `stageNet`): read the pipes at each
   returning outfall signed (as 'local' does); only net outflow goes on the cell; net backflow is booked as
   `totals.stageBackflow`, an inflow from outside in the combined books. Off = byte-identical to main.
3. **Prediction.** Sandbox (benchmarks/compound/run.mjs, rule stage): the 'no water from nowhere' check, which fails
   under stage gross where backflow occurs (K3: F30), passes within 10 % with net on K3, K6, K8, K10, K11, K12; no other
   stage check changes pass/fail; levels move < 0.01 m where the outfall cell is edge-held. Hamilton CR (not rerun here):
   combined balance would move by +2 × backflow ≈ from −0.42 % to within ±0.05 %.
4. **Pass line.** All six cases pass the no-water-from-nowhere check under net; no stage check that passed under gross
   fails under net; npm test passes. Fail: keep off, report.
5. **Cost.** CPU only, ~15 min in the cloud, 0 GPU. Standing approval 11 Dec (coordinator).

## Result (append only, never edit the lines above)
