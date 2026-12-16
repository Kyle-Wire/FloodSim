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
16 Dec 2026 ~18:05Z, cloud CPU. Windowed S3 reads stalled (a hung /vsicurl read, no data for minutes), so the 26 tiles
of the two projects over the box were downloaded (10.3 GB, sizes checked against the listing) and read locally; the
method is unchanged. 105 blocks, 0.42 G domain cells, 73 s. Generalization check first: `reach1m.py --box nyc` with only
the first project reproduced EXP-613 run 1 exactly. Results `benchmarks/slr/northeast/results/exp615-phl-camden-1m.json`,
charts `results/exp613-615-tide-reach-1m.png`, `results/exp615-eastwick-spill.png`.

Land reached (km²; 10 m EXP-610 in brackets):

| region | today 2026 | 2050 Int | 2100 Int (behind / bathtub-only) | 2100 High |
|---|---|---|---|---|
| philadelphia-pa | 0.11 (0.13) | 0.35 (0.42) | **5.26 (6.75): −22 %** (2.26 / 3.83) | 20.23 (20.45) |
| camden-nj | 0.45 (0.51) | 1.15 (1.25) | **4.96 (5.24): −5 %** (0.87 / 2.09) | 12.95 (13.24) |

| check | line | result |
|---|---|---|
| 1 m data on 10 m reached land at High-2100 | ≥ 98 % | 100 % both: pass |
| 2100 Int reach within ±25 % of 10 m | each region | −22 %, −5 %: pass |
| NYC rerun = EXP-613 | exact | exact: pass |

**PASS by the line.** Against the rest of the prediction: smaller rather than larger, yes in both; behind-spill share
Philadelphia 43 % (10 m 41 %), Camden 17 % (16 %), both within ±15 points ✓; Eastwick spill 2.08 m reproduced within
0.03 m: **no** (below).

**Eastwick / Tinicum moves by +0.25 m.** On the whole 1 m mosaic the hollow's spill level is **2.33 m**, not 2.08: the
lowest way in from tidal water is one cell at about 39.8945 N, 75.2239 W, where a low channel from the Schuylkill (blue
on the chart) ends against higher ground. At 2100 Intermediate (W 2.28 m) the tide does not reach the hollow over the
land surface; at 2100 High it does (3.5 km², ~4.9 M m³ to W). EXP-610's 1 m check had reported 2.083 = 2.083 because
its crop edges were held at the 10 m spill level, so a rim outside the crop was invisible: that check echoed the 10 m
answer back whenever the true rim lay outside its 400 m margin. The other three 610 places hold on the whole mosaic
(−0.004, −0.003, +0.005 m against the crop).

What it means: the 10 m clause of the report rule stands by the letter in PA/NJ but rests on a flawed check at its
largest place, and the 1 m map is now as cheap as the screen (≤ 4 min a box). **Recommendation: withdraw the 10 m clause
everywhere; every northeast-1 address is classed from the 1 m map.** A channel ending against a road or levee in bare-earth
lidar is exactly where a culvert, tide gate or pump may carry or stop the tide; at Eastwick (and any place whose spill
cell sits at a channel end) the report must say the class depends on a structure the lidar cannot see.
