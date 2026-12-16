# EXP-2026-615: Does the 10 m tide-reach screen hold for all of Philadelphia and Camden County on 1 m lidar?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding for Northeast reports" (cycle 5)   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `philadelphia-pa`, `camden-nj`. Capability moved: `<region>.flood-slr` Gate B (data) and C (science plan).   Champion: none (no engine run)   Flood type: sea-level rise

Background. EXP-610 found the 10 m spill levels of four Philadelphia / Camden hollows within 0.12 m of 1 m lidar, so the
proposed report rule lets the 10 m DEM pick places there. Four spot checks are not the whole region. EXP-613 built an
exact whole-mosaic 1 m connected fill (priority flood, `pflood.cpp`) and ran it on NYC in ~3 min; the same tool can do the
whole Philadelphia / Camden low band, which would give every northeast-1 address one 1 m path (one rule, no 10 m clause).

1. **Question.** Same method as EXP-613 (domain = 1 m cells under 10 m cells with z or spill ≤ 4.0 m, dilated; walls at
   4.5 m; seeds = 10 m tidal water plus 1 m cells at or below today's MHHW in it; gauge 8545240 Philadelphia), on 3DEP
   1 m read windowed from S3: `PA_17County_D24` first, `DE_DelawareValley_HD_2015` where it has no cell (Camden and the
   NJ side; south Philadelphia), as in 610's check. How much land is reached, behind a spill and bathtub-only per region
   at today 2026, 2050 Intermediate, 2100 Intermediate and 2100 High, against the 10 m screen? Script: `nyc1m.py`
   generalized to `reach1m.py --box nyc|phl-camden` (EXP-613 numbers must come out unchanged).
2. **Prediction (written before any run).** At 2100 Intermediate, 1 m reach is within ±25 % of 10 m in each region
   (Philadelphia 6.75 km² → 5.1-8.4; Camden County 5.24 → 3.9-6.6), smaller rather than larger (bulkheads and levees the
   10 m DEM smooths). Eastwick / Tinicum spill 2.08 m reproduced within 0.03 m. Behind-spill share of reached land within
   ±15 points of 10 m (41 % Philadelphia, 16 % Camden).
3. **Test.** T0, cloud CPU, estimate 10-30 min (windowed S3 reads of the low band only). Planted checks as 613 (they test
   the same flood code). Bucket: DEV (terrain and tidal datums only).
4. **Pass line.** PASS if the 1 m map covers ≥ 98 % of the 10 m reached land at High-2100 with 1 m data, and both regions'
   2100 Intermediate reach is within ±25 % of 10 m: then the 10 m clause stands (it can pick places) and the 1 m map is the
   reach layer for addresses. If a region misses ±25 %, the 10 m clause is withdrawn for it (1 m only, as NYC).
   The NYC rerun must reproduce EXP-613 exactly (else the generalization is wrong and nothing is read).
5. **Cost.** < 1 h cloud CPU, 0 GPU. Standing approval (rule 9). No run id (cloud container; the catalog is on THE-COW).

## Result (append only, never edit the lines above)
