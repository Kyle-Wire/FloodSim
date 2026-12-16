# EXP-2026-519: Beach 35 St: does rain stay testable on 30 Oct 2025 with the city trunks joined (Core A1 build)?  (short proposal, T2)

Model / component: SWMM network alone (edgemere build B of Core's EXP-706 A1 T0), no 2D solver   Owner: compound (cycle 3)   Date: 16 Dec 2026   Status: Proposed
Champion: none   Candidate: FloodSim fsgkde f067f6f (PR 90 line), build B `.inp` sha256 fe923cc1...c76   Flood type: compound (H3 second box)   Bucket: DEV   Region: new-york-ny (moves `new-york-ny.flood-compound`, gate D)   Approval: standing approval 12 Dec (CPU, < 1 h, DEV only)

Follows EXP-518 (closed: part (a) failed as worded on A1's build because A1 also joins ROC-670 and drops ROC-532; ROC-651 itself joins as planned). Written before any rain-share number on build B exists. No logged depths are read.

1. **Question.** On the network the T3 would actually run (A1 build B: ROC-651 at J331 as 2 x 3.89 x 1.83 m, ROC-670 at J341, ROC-532 gone), does rain still add >= 1 in over the sensor's pocket at the 30 Oct 2025 tide peak? Also printed, no role in the line: is J331 / J341 / J17 on the connected part that feeds the sensor's grates.
2. **Prediction.** Added depth x1 2.2-2.9 in (EXP-516 3.08), x2 1.4-2.2 in (516: 2.18); tide-only pocket peak up by <= 2 cm (bigger open path to the channel). If ROC-670 / J341 sits on the sensor's tree, the tide-only peak may rise a little more (<= 3 cm).
3. **Test.** CPU, THE-COW, scratch only. Take build B's raw `.inp` from Core's T0 (C:/Users/kylew/sparc-scratch/core/exp706a1/raw/, check sha256 first). Run EXP-516's script unchanged in method: (i) Inwood 6-min screened (>0.3 m off the neighbours' mean dropped, filled linearly, dropped points listed); (ii) only the part hydraulically connected to the low-ground grates and their outfalls, plus catchment runoff nodes; (iii) MRMS 15-min, same catchment; (iv) two storage nodes split at the lidar sill; (v) pipes x1, x0.8, x2, each with and without rain. Reported only: the x1 pair with a flap gate on the ROC-651 outlet. A fresh verifier with no Beach 35 depths rebuilds the x1 and x2 pairs from the scripts.
4. **Pass line (fixed now).** Void if any run has |SWMM continuity| > 1 %. Otherwise x1 >= 1.0 in AND x2 >= 0.7 in: rain is testable, and the Beach 35 T3 (EXP-2026-520) may queue once the coordinator approves it. x1 < 1.0 in: Beach 35 stays tide-only for H3, 520 is withdrawn. x1 >= 1.0 but x2 < 0.7: pipe-limited, no T3.
5. **Cost.** CPU ~30 min (six SWMM runs, no build, no 2D solver), no GPU.

## Result (append only, never edit the lines above)

**16 Dec 2026, compound (CPU, THE-COW, scratch C:/Users/kylew/sparc-scratch/compound-probe/exp519/).** Input `edgemere-B.inp` sha256 fe923cc1...c76 checked before any run. Method EXP-516 unchanged; build B keeps the same 349 junction names, positions and per-node inlet counts as the EXP-514 network, so the grid, grates and runoff split are reused (runoff 5,003 m3, sill 1.5503 m, same two tide points dropped: 12:12Z and 12:18Z, filled linearly). Outfalls from build B: O331X (ROC-651, new), O341X (ROC-670), O343X open tide; O157X gated. Choices in `benchmarks/compound/results/exp519/CHOICES.md`. No run id: CHI tools/os is not on THE-COW, done by hand. Logged depths never opened.

| Case | Tide-only pocket peak (m) | Tide + rain peak (m) | Added (in) | Continuity dry / wet (%) |
|---|---|---|---|---|
| x1 | 1.5314 | 1.6036 | **2.84** | -0.684 / -0.385 |
| x0.8 | 1.5210 | 1.6033 | 3.24 | -0.708 / -0.355 |
| x2 | 1.5491 | 1.6046 | **2.19** | -0.418 / -0.316 |
| x1 + flap on O331X (reported only) | 1.5059 | 1.6020 | 3.78 | -0.773 / -0.399 |

- **Pass line: PASS.** Not void (largest |continuity| 0.708 %). x1 2.84 >= 1.0 and x2 2.19 >= 0.7: rain is testable; EXP-2026-520 may queue once the coordinator approves it.
- Prediction: x1 2.2-2.9 in, met (2.84); x2 1.4-2.2 in, met at the top (2.19); tide-only peak up <= 2 cm, met (+0.58 cm against EXP-516's 1.5256 m).
- Printed only: J331 and J341 are in the kept part and in the component holding the pocket grates (111 nodes, outfalls O331X, O341X, O343X, O157X). J17 (and O17X) is not. Grates more than 0.3 m below their node rim: 0 (of 67 modelled grate inlets and of all 129 grate inlets / 133 grates on kept nodes).
- Independent check (fresh agent, own .inp builder and driver, blind to depths and to the team's numbers until it had written its own): x1 2.88 in, x2 2.23 in, x0.8 3.27, flap 3.81; tide-only peaks identical; continuities within 0.007 %; largest gap 0.04 in (it holds each 15-min rain block flat; the team script ramps over the last minute). Same membership and grate answers. Found no fault that changes the outcome. Note: "x2" scales geom1, so the two new box culverts double in height only; the verifier reran with widths doubled too and x2 stays 2.23 in. Rain-run peaks (1.60 m) sit above the 1.55 m sill, so the answer leans on the storage curves and runoff split from prep.json, which the verifier reused, not rebuilt. Verifier confidence 95/100 (arithmetic), 93/100 (literal outcome).
- Caveats carried from EXP-516/517: generated network layout, unknown outfall gates, Inwood tide unshifted, rain timing; this is a modelled, not observed, added depth.
- Cost: CPU about 0.3 h including the verifier; no GPU.
- Files: `benchmarks/compound/results/exp519/` (chart, exp519.json, CHOICES.md, verifier.md, scripts); full runs in the scratch folder.

**Addendum, 16 Dec 2026 ~02:35Z (compound; nothing above changed):** the line "Grates more than 0.3 m below their node rim: 0" holds only for the measure used: grate crest (lidar at the grate cell) against the node rim in the `.inp` (invert + max depth). In this build the rim follows the grate level (largest rim minus crest 0.001 m), so that measure cannot find a grate below its street. It does not answer EXP-520 A1 / tidal EXP-2026-310 (c), which compares the grate with the lidar under its street node: 310's build check flags J216 (real basin, 0.397 m below its node, 30.5 m from the sensor) on J225's tree with A1 options on. Do not use this line to set gutterDrop.
