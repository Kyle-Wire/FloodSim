# EXP-2026-515: Beach 35 St: rain's added depth on 30 Oct 2025 from the drain network under the real tide  (short proposal, T2)

Model / component: SWMM network alone (saved edgemere CR network, stageNet book fields), no 2D solver   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV

Replaces EXP-514, which was invalid: it credited grate openings, not pipes under a tide tailwater.

1. **Question.** On 30 Oct 2025, how much does the 37.8 mm of rain in the 3 h before the 20:00Z high water raise water over the sensor's low ground, given the real pipes and the Inwood tide at the outfalls?
2. **Prediction.** Between 1 and 2.4 in. The outfalls have little head near high water, and the 2.1 ha low ground stores most of the rain until the tide falls.
3. **Test.** CPU, THE-COW: the saved SWMM .inp of the edgemere CR build (EXP-509). Inwood 01311850 6-min series as the stage at every tide-stage outfall, 30 Oct 2025 12:00Z to 31 Oct 00:00Z. One storage node stands for the 21,231 m² low ground joined to the sensor, using the lidar area-elevation curve. It takes the grates in the low ground, and its overflow above 1.651 m is lost (land spill). Catchment runoff is MRMS hourly × 115,912 m² routed to the catchment's grates, with no infiltration (upper) and with the build's table (central). Two runs per case: with rain and without. Added depth = peak storage level (rain) − peak storage level (no rain), in inches. Logged depths are not read. The script is checked by a fresh subagent that has not seen the logged peak.
4. **Pass line (fixed now).** Central added depth ≥ 1.0 in: write the T3 for 30 Oct 2025 (rain + tide plus tidal's tide-only twin), after EXP-2026-304 is scored. Upper added depth < 1.0 in: Beach 35 stays tide-only for H3 and the second compound box search moves on. Anything else is undecided and gets no T3. Also report SWMM continuity for both runs; if either has |continuity| > 1 %, the test is void.
5. **Cost.** CPU ~20-30 min, no GPU.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~18:20Z, THE-COW via RC, CPU; sparc-scratch\compound-probe\exp515\ exp515.json, verifier.md, CHOICES.md, exp515-chart.png; fresh verifier that saw no logged depths reran it)

**VOID by its own rule: |SWMM continuity| > 1 % in every main run.** No decision is taken from the depths.

| 30 Oct 2025 | tide only | rain, build infiltration (central) | rain, no infiltration (upper) |
|---|---|---|---|
| peak level in the low ground | 1.523 m | 1.568 m | 1.568 m |
| added depth | – | 1.76 in | 1.78 in |
| verifier's own rebuild | – | 1.79 in | 1.82 in |
| SWMM continuity | −2.18 % | −1.44 % | −1.40 % |

No overflow above 1.651 m in any run.

- Books: ~90 % of the error sits in drain lines not connected to this low ground (dropping them gives < 0.5 % and the same added depth; tried after seeing results, so it does not rescue the test). A bad Inwood reading was missed: −0.47 m at 12:12Z between 0.15 and 0.13; fixing it alone gives central −0.84 % but tide-only still −1.31 %.
- Verifier sensitivity (added depth): runoff 10-20 min later 2.4 in; grate opening halved 2.1; storage ±20 % 1.7-1.9; real 15-min rain timing 3.1 (lowest 15-min case 1.98; verifier.md says 2.15, a slip); pipe diameters ×0.8 to ×2: 2.6 down to 0.9 in. Verifier: 88 % that rain adds ≥ 1 in in this modelled network, ~70 % for the real street.
- Cautions: the pipes are FloodSim-generated (the grates are the city's), and pipe size is the most sensitive physical input. This disagrees with EXP-513's post-hoc hint (~0.4 in from the dry-flood line); one of them is missing something. The low ground is not one pool below ~1.55 m (overstates by ~0.3 in, verifier). Storage curve fixed after the first pass (had 9 ha beyond the land divide; 3.07 -> 1.76 in; verifier agrees).
- Separately: EXP-506's corrected SWMM figure rechecked with starting water: −0.14 to −0.39 % (−0.44 % upper shaft), inside its line; 506 (d) stands.

Next: EXP-2026-516, the same test with a screened tide, connected lines only, 15-min rain, the sensor pocket as its own storage, and the pipe-size range, with the line fixed first.
