# EXP-2026-600: Does a tide-gated off-site outlet hold an overland tide at still water, where a free one drains it?  (short proposal, T2)

Model / component: FloodSim, tide edge + SWMM off-site outlets   Owner (thread): "Improve sea-level rise flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed (see Result: done, FAIL)
Champion commit: `main` c605000 (all switches default)   Candidate: champion + existing `shoreOutfalls` tide gate on off-site outlets (no new engine code)   Flood type: sea-level rise

Background (Stages 1-4, short): A7 on the LaPlace box failed because the 16 free off-site outlets, sitting below the tide,
drained 0.84 and 1.12 million m³ in 12 h (finding FLD-E1); the L1 site stayed dry where still water stands 0.31 m deep.
Competing explanations for "the tide-on-land run does not reach still water": H1 free outlets are a sink (strong: volumes);
H2 overland advance is too slow over flat ground (weak: L2 reached the site in 4 min and settled level with the lake);
H3 the spill level 1.76 m or unmapped culverts into the ring are wrong (input, untested); H4 start-up wave (6 mm, minor).
Since A7, main has a way to hold off-site outlets at the tide: `shoreOutfalls` makes every off-site outlet a gated outlet
whose tailwater is the edge stage (drainage.js addOutlets, coupler.js streamOutfalls; compound K14). It was built and
scored for a shoreline network, never for tide arriving overland at an inland outlet. Separately, the surface books miss
(2e-6 to 2e-4 on 35 GPU tide-edge runs) is not seen on the CPU reference (40 compound sandbox tide runs: 8e-16 to 3e-12),
so it points at the GPU path, not the stage-edge method; that is a Core question (700s) and is handed to Core, not tested here.

1. **Question.** Does the existing tide gate on off-site outlets let an overland tide settle at still water, so the A7
   rerun can use `shoreOutfalls` instead of switching drains off? Kills "the gate is enough" (H1 fix path) if it fails.
2. **Prediction.** CPU sandbox, one sloping plain rising inland from a stage edge, a sag ("site") below the tide, one
   manhole at the sag piped to an off-site outlet below the tide, tide held 3 h, no rain. (a) free off-site outlet: the
   sag settles more than 0.05 m below the tide (the sandbox can see FLD-E1); (b) tide-gated off-site outlet: the sag
   settles within 0.03 m of the tide and the outlet passes less than 1 % of the water that came in over the edge;
   (c) drains off: within 0.03 m (control). Unchanged: surface books at 1e-6 or better on CPU in all three.
   Secondary effect watched: SWMM continuity under the gate (K14 shows −1.16 %, over the 1 % mark).
3. **Test.** T2, `node benchmarks/slr/sandbox.mjs` (new, reuses CpuSim, Coupler, toINP; reference from the terrain
   array only: still-water level = the tide). Data bucket: SANDBOX (no observations).
4. **Pass line.** Pass = (a) shows the sink AND (b) and (c) settle within 0.03 m with books ≤ 1e-6. If (b) fails while
   (c) passes, the A7 rerun uses a drains-off twin and the gate is reported to the tidal/compound owners as not fit for
   overland tide. If (a) does not show the sink, the sandbox cannot see FLD-E1 and the result says nothing: drop it.
5. **Cost.** About 10-15 min of cloud CPU, 0 GPU. Cheaper option considered: reading K14 alone, but its tide never
   crosses land (berm at 3.0 m above a 1.5 m tide), so it cannot answer this.

## Result (append only, never edit the lines above)
11 Dec 2026, ~4:40 PM ET. Approved by the coordinator (21:34Z) as written. Sandbox `benchmarks/slr/sandbox/run.mjs`
committed (commit dcba59d) before the run; CPUSolver fp64 + SWMM, node 22, ~2 min per case.
Results `benchmarks/slr/sandbox/results/2026-12-11T21-35-31-22{7,8,9}Z.json`; chart `benchmarks/slr/sandbox/chart.py`.
Reference (terrain only): the sag is connected below 1.50 m, still water 1.50 m, 1,200 cells, 2,171 m³.

| case | sag level at 3 h | out through the outlet | surface books | SWMM continuity |
|---|---|---|---|---|
| free (A7 setup) | 1.386 m, 0.114 low: (a) sink visible, PASS | 10,682 m³ and rising | -4.6e-13 | -0.07 % |
| gated (`shoreOutfalls` form) | 1.500 m: level PASS | 77 m³ = 3.43 % of inflow: FAIL (< 1 %) | 3.6e-14 | -15.8 % (watched) |
| off (control) | 1.500 m: PASS | none | -8.4e-15 | n/a |

**Verdict against line 4: FAIL** on (b)'s leak line. The gate holds the site at still water and cuts the outlet
sink about 140-fold, but 77 m³ leaves through the shut gate in the first 30 minutes (all of it by ~1 h, then none),
while SWMM books -15.8 %: SWMM takes 83 m³ in at the grate, stores 19 and reports 77 out, so ~13 m³ more leaves than
came in. That looks like the pipe water-balance fault the tidal and compound threads already carry (TSH3 -4 to -13 %,
K7/K14 -1.2 %), seen here on first fill of a pipe whose gate is shut from the start. Cause not proven.

Decision, as fixed in line 4: the L1/L2 rerun uses a **drains-off twin**, and the gate is reported to the tidal and
compound owners as not yet fit for overland tide (the start-up leak and its SWMM books). Learned: the sandbox does see
FLD-E1 (a free outlet below the tide settles the site low), so it is a cheap regression case for any outlet fix.
Next most informative step: the L1/L2 rerun on THE-COW with drains off, `stageRamp`-free, rule "settled site depth
within 0.05 m of still water" (T4, ~1.5 GPU h, full proposal and an independent verifier first).
