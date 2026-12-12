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
