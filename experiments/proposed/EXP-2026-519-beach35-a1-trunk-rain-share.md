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
