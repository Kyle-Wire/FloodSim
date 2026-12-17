# EXP-2026-724: held-consistent start for held gated outlets in src (tidal EXP-317's G), and whether to turn it on  (short proposal, T2)

Model / component: src/coupler.js startStages (start state only)   Owner (thread): "Fix shared FloodSim solver faults, cycle 13" (Core)   Date: 17 Dec 2026   Status: Proposed
Champion commit: 0f256cf (Core 47ol78 + tidal 9xce57)   Flood type: Core (asked by tidal)   Region: new-york-city-ny (tidal build B), sandbox   Bucket: DEV
Seen before writing: tidal EXP-317 result (G PASS on 13 windows, script-only), A8 (gatedDry on every gated outfall books worse with vendored SWMM).

1. **Question.** startStage (off by default) gives every tide outfall the starting stage; the coupler's held rule then
   drops a held gated outlet (tideGate, or any gated one with gateHold) to its invert at the next exchange whenever the
   node upstream holds < 0.01 m, and SWMM deletes the start fill (tidal H: 393-546 m3). Can src start those outlets at
   their invert exactly when held() would hold them (G), with no other change, and should startStage do it by default?
2. **Build.** `startStages(net, stage, { heldStart, gateHold, startDepth })`: heldStart puts an outfall at its invert
   when the coupler would hold it (tideGate, or gated with gateHold) and its upstream node's start depth < 0.01 m
   (startDepth(i), default 0 = toINP's dry start; hotStage runs pass the init depth). `gatedDry` (A8, every gated
   outfall) unchanged. Harness: `COMPOUND_STARTSTAGE=held`. App: startStage checkbox passes heldStart with the coupler's
   own gateHold. Unit tests in tests/run-coupler-tests.mjs.
3. **Prediction.** (a) On tidal build B (A3 + 12 Battery tides, run316's inp and hotStage rewrite) the src vector equals
   run316 mode G's start vector outfall for outfall on all 13 windows, and SWMM alone with it reproduces tidal's G
   numbers (edgeHalfM3 0.0-4.5, bookedPct -0.81..+0.24). (b) Compound sandbox, startStage on, held vs plain: runs whose
   start vectors are identical are bit-identical by construction (asserted, not run); K14 (shore tideGate) and K5, K7,
   K9 with gateHold, both rules: case-check verdicts identical, J0 end head within 1 cm, |nodePct| not worse by more
   than 0.10 pt, edgeHalf start-fill gone.
4. **Pass line.** (a) and (b) as written, npm test unchanged (65 suites + the new unit tests). PASS = heldStart becomes
   startStage's default (startStage itself stays off by default; runs without startStage unchanged); owners who name
   startStage in a pinned amendment say so in their next one. FAIL on (b) = keep it an option and report to tidal.
5. **Cost.** Cloud CPU about 30 min. No GPU. Standing approval 12 Dec (T2, DEV, CPU, < 1 h).

## Result (append only; 17 Dec 2026 ~03:45Z, cloud CPU about 2 min; `benchmarks/core/exp724/`: run724.mjs = tidal run316 + mode C, results/)
**(a) PASS, (b) NOT RUN (Kyle's pause, 17 Dec 03:04Z). No verdict on the default: heldStart stays an option, off.**
- Built: `startStages(net, stage, { heldStart, gateHold, startDepth })` in src/coupler.js (off by default; existing
  calls unchanged), `inpInitDepths(inp)` in src/swmm.js, 3 new unit tests in tests/run-coupler-tests.mjs (pass).
- (a) Tidal build B, A3 + 12 Battery tides: the src vector equals run316's G outfall for outfall on 13/13 windows; SWMM
  alone with it gives traces and books identical to G, and G reproduces tidal's saved EXP-317 G results exactly (trace and
  books equal). nodePct with it -0.43 to +0.07 % on all 13 (bookedPct -0.81 to +0.24 %, as tidal reported).
- (b) Compound sandbox (K14, and K5/K7/K9 with gateHold, both rules) not run. Before any default flip: run (b) as
  written; the app call would then pass heldStart with the coupler's gateHold and inpInitDepths(run.inp).
- Not wired in the app or harness (no COMPOUND_STARTSTAGE=held yet): nothing that runs today changes.
