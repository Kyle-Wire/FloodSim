# EXP-2026-312: EXP-305 A3 books re-read with Core's startStage and the app's tide-gate rule  (short proposal, T2)

Model / component: FloodSim SWMM tide outfalls (src/swmm.js `open(inp, { outfallStages })`, src/coupler.js held rule)   Owner: tidal cycle 4 ("Improve tidal flooding with the fixed drain books")   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 226a38b (PRs 95, 102, 103 merged)   Candidate: same, options startStage (Core EXP-713) and the coupler's held rule   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (19 Apr 2026 tide, edgemere build B)

1. **Question.** EXP-305 A3 failed (SWMM alone on build B, Inwood tide on the 36 tide outfalls: raw -40.93 %, shaft-corrected
   -40.98 %, with edge half -11.36 %). Core EXP-713 puts 1,070 of its 1,155 m3 gap in start-up booking, and 713 A2 puts
   TB520's leftover in gated outlets held at invert. Do the books on build B close once both are applied the way the app
   applies them? If they do, 305-r2 (approved, 0.84 GPU h left) can run with the app's `startStage` box ticked and be read
   by fullyCorrectedPct. If not, "start-up booking explains A3" is killed and 305 stays held.
2. **Prediction (before running).** Three runs on the saved A3 .inp (sha 7f5b7fb9), same 12 h Inwood series, 60 s stage updates:
   R (as A3) reproduces raw -40.93 % to the printed digit. S (outfallStages = max(z0, invert) on all 36 tide outfalls,
   startStages() as the app does): raw -0.5 to -3 % (best guess -1.2 %: initial storage +~1.07e3 m3, final unchanged),
   fullyCorrectedPct within +-1 %. H (S plus the app's rule for the 32 tide-gated off-site outlets: invert while the node
   upstream holds < 0.01 m, else the tide): within 0.5 % of S, since the heads follow the tide through the 4 free outfalls.
   Heads at J225/J216/J303 at high water move < 1 cm between R, S and H.
3. **Test.** T2, CPU in the cloud, `node benchmarks/tidal/c4/exp312/run312.mjs` (no browser: the committed .inp and Inwood
   cache in benchmarks/tidal/c3/exp305/a3/). DEV only.
4. **Pass line (fixed now).** PASS if R reproduces -40.93 % and in S and H the fullyCorrectedPct is within +-1 % and |raw| <= 3 %.
   Then 305-r2 may run with startStage (amendment A4 to 305, coordinator told). FAIL if S or H fullyCorrectedPct is
   outside +-1 %: back to Core with the per-outfall split, 305 stays held.
5. **Cost.** ~1 min CPU in the cloud, 0 GPU h. Cheaper test: none (this is the SWMM-alone floor already).

## Result (append only, never edit the lines above)
16 Dec 2026 ~16:55Z, cloud CPU (22 s), branch claude/project-thread-gx33xv after 8b6c295 (main 226a38b + PR 97), .inp sha
7f5b7fb9 unchanged. Files: benchmarks/tidal/c4/exp312/ (run312.mjs, exp312.json, s-run.rpt).

| run | raw % | shaft-corrected % | fully corrected % | initial / final stored (10^6 L) | in / out | edge half m3 |
|---|---|---|---|---|---|---|
| R (as A3) | -40.93 | -40.98 | -11.36 | 0.908 / 2.063 | 1.818 / 1.779 | +807 |
| S startStage | -2.12 | -2.15 | **-1.51** | 1.938 / 2.063 | 1.493 / 1.441 | +22 |
| H S + held rule (32 gated) | +12.15 | +12.11 | **-1.27** | 1.938 / 1.573 | 1.493 / 1.441 | -459 |

- R reproduces A3 to the printed digit. Heads at high water move <= 1 mm between R, S and H (J225 1.527-1.528, J216 1.548).
- startStage closes 97 % of the gap (-40.9 -> -2.1 % raw): Core's start-up booking reading holds. In H the held rule puts
  32 gated outlets at their invert on 99.9 % of steps (their upstream nodes stay dry: the tide reaches the network
  only through the 4 free outfalls), deleting outlet-half sea water (-459 m3, Core 713 A2's mechanism), so raw reads
  +12 % and only the fully corrected line means anything.
- **Verdict against line 4: FAIL** by 0.27-0.51 points: fully corrected -1.51 % (S) and -1.27 % (H) are outside +-1 %;
  raw <= 3 % holds in S, not in H. 305-r2 stays held as written; no A4.
- Post hoc (A1, labelled, not part of the verdict): fixed 1 s steps -1.51 / -1.28 %; 0.5 s fixed -1.37 / -1.16 %. The
  leftover (~50 m3 of a ~3,430 m3 base) shrinks only a little with the step, so it is mostly not routing step error.
  SWMM's worst node errors are the same nodes as in A3 (J115 3.3 %, J169 3.0 %, J202 2.6 %, J201 1.9 %, J171 1.9 %).
- Learned: start-up booking is the big term; a ~1.3-1.5 % residual stays on build B with the tide alone. Next: to Core
  with the node list (J115/J169/J202 region) as a third case; a 305-r2 with startStage would need a new line written
  with that residual in view (e.g. the residual's share of the sensor pocket volume), as its own proposal.
