# EXP-2026-516: Beach 35 St: rain's added depth on 30 Oct 2025, clean books and pipe-size range  (short proposal, T2)

Model / component: SWMM network alone (edgemere CR network, connected part only), no 2D solver   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV

Follows EXP-515 (void: books > 1 %). Written after seeing 515's numbers, so this line can't lean on 515's depths. It only fixes the method faults 515 exposed.

1. **Question.** With clean books, does rain add ≥ 1 in over the sensor's pocket on 30 Oct 2025, and does the answer survive the stated pipe-size uncertainty?
2. **Prediction.** Central 1.3-2.5 in. Pipe ×2 brings it close to 1 in.
3. **Test.** CPU, THE-COW. Rules fixed before running: (i) Tide: Inwood 6-min, screened by dropping any reading > 0.3 m off the mean of its two neighbours and filling linearly, with every dropped point listed. (ii) Network: only the pipes and nodes hydraulically connected to the low-ground grates and their outfalls (graph from the grates to every reachable outfall), plus the catchment's runoff nodes. (iii) Rain: MRMS 15-min (or 2-min aggregated to 15), same catchment. (iv) Storage: two nodes, the sensor's own pocket (connected area below 1.55 m that holds the sensor cell) and the rest of the low ground, joined at their lidar sill as a weir. (v) Cases: pipes ×1 (central), ×0.8 and ×2, each with rain and without, build infiltration. Added depth = peak pocket level (rain) − (no rain), in inches. Logged depths are not read. A fresh verifier who has seen no Beach 35 depths checks the script against this text.
4. **Pass line (fixed now).** Void if any run has |SWMM continuity| > 1 %. Otherwise: if ×1 ≥ 1.0 in AND ×2 ≥ 0.7 in, rain is testable here, so write the T3 for 30 Oct 2025 (rain + tide with tidal's tide-only twin, CR settings, stageNet, PR 75 build, watch_points.json), carrying the ×0.8/×2 range as the stated uncertainty. If ×1 < 1.0 in, Beach 35 stays tide-only for H3. If ×1 ≥ 1.0 but ×2 < 0.7, the result is pipe-limited: no T3, and the next step is real pipe sizes (open source only).
5. **Cost.** CPU ~30-40 min, no GPU.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~18:35Z, THE-COW via RC, CPU; sparc-scratch\compound-probe\exp516\ exp516.json, verifier.md, CHOICES.md, exp516-chart.png; fresh verifier with no Beach 35 depths rebuilt all six runs)

**PASSES its line (×1 ≥ 1.0 and ×2 ≥ 0.7, all continuity within 1 %): rain is testable here in the model. By the line, the next step is the T3.** Prediction (1.3-2.5 in central) was low.

| Pipes | tide only | tide + rain | added | verifier | continuity tide / rain |
|---|---|---|---|---|---|
| ×1 | 1.526 m | 1.604 m | 3.08 in | 3.11 | −0.50 / −0.23 % |
| ×0.8 | 1.508 | 1.604 | 3.77 | 3.79 | −0.61 / −0.24 % |
| ×2 | 1.549 | 1.605 | 2.18 | 2.21 | −0.82 / −0.56 % |

Why above the prediction: 19.6 of 45 mm fell in the 15 min to 20:00Z, with the Inwood tide peak at 19:54Z.

Verifier stress tests (not part of the line): rain spread evenly over each hour 1.7 / 0.9 in (×1 / ×2); runoff 30 min late 1.7 / 0.6 (×2 fails); 35 min late 0.9 / 0.6 (both fail); tide 15 min later than Inwood 2.0 / 0.9; tide 30 min later 0.65 / 0.1 (both fail). Verifier: 95 % confident in the numbers, ~60 % that rain added ≥ 1 in on the real street; range ~0.6-3.8 in allowing for timing, runoff and pipes.

Cautions: pipes and shore outfalls are FloodSim's, not surveyed; the two main shore outfalls in the model have no tide gates, and with working gates the tide-only street stays dry (gates matter more than pipe size). Still disagrees with EXP-513's post-hoc ~0.4 in; any T3 states this up front.

Choices fixed before the first run (CHOICES.md): the tide screen dropped 12:12Z (bad) and 12:18Z (good neighbour), both filled. The pocket below 1.55 m is 14,498 m², including a piece joining only at 1.549 m; splitting just below that gives 2.91 in. All 71 low-ground grates were linked (515 used 56); with 56 it gives 3.12 in.

Before writing the T3: two open-data desk checks (EXP-2026-517), local high-tide lag vs Inwood and tide gates on the real outfalls, because either could overturn this.
