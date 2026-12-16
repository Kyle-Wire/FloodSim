# EXP-2026-512: Beach 35 St / Beach Channel Dr: real drains, rain + tide (CR settings, second H3 box)  (short proposal, T3)

Model / component: FloodSim coupled 2D + SWMM (real NYC drains, shoreOutfalls, shoreLow -0.5, shore grate guard, stageNet=true)   Owner: compound   Date: 12 Dec 2026   Status: Proposed (NOT to queue until tidal's EXP-2026-304 at Hamilton is scored)
Champion: bathtub at Inwood (tidal's baseline)   Candidate: CR settings on the edgemere box   Flood type: compound (H3 second box)   Bucket: DEV   Tide-only twin: tidal's EXP-2026-305 (same build and settings, tidal owns it)

Why this test and not a lighter one: the build checks (EXP-509, EXP-511) are done, and the only open question is the coupled answer at a second box. No CPU test can give that. The run is ~45 min GPU (cap 1 GPU h), well under the 2 GPU h line, and it is not a final exam.

1. **Question.** H3: with real drains, a tide-feeling outfall gives the tide a pipe path to sensors that flood before any land path opens. At Hamilton the CR run (EXP-506) failed only on the median miss (b). Does the same build rule get a second, independent sensor right, where the land path (1.651 m) is far above the logged flood?
2. **Event and inputs (tidal, 17:32Z).** 19 Apr 2026 high tide (replay 2026-04-18, edgemere box), Inwood 01311850 as the edge (peak 1.542 m at 01:54Z). Rockaway Inlet is printed beside it but not used for the verdict. Sensor: onset 00:47Z, 8.35 in peak, 81 min to peak. Onset level 1.297 m (Inwood scale), point lidar 1.212 m, position +0.099 (not flagged). Bathtub at peak ≈ 13.0 in. Secondary pair only if needed: 15 Nov 2024 (Inwood 1.561 at 12:18Z, 9.21 in from 10:45Z; spent data, labelled as such).
   **Step 0 (CPU, before any GPU):** gauge-corrected rain (MRMS, JFK) for 6 h either side of each peak. If neither event has ≥ 5 mm in that window, rain and tide can't interact there. Then this run is NOT made, the box is scored on tidal's tide-only twin alone, and this proposal closes as "no compound event at Beach 35".
3. **Prediction.** The sensor floods through J225 -> O341X before the land path. Peak 6-10 in (drains and pipe throttle the bathtub's 13.0). Onset within 20 min of 00:47Z. Rain adds little at the sensor (I = C − T ≥ 0 but < 1 in), because the window is a tide event.
4. **Pass line (H3 kept at this box if all hold).** (a) The sensor is wet (> 5 cm) before the land path is wet at it, and onset is within ±20 min of 00:47Z. (b) |peak miss| ≤ 2.3 in (half of bathtub's 4.65 in miss). (c) Drain loss through off-site free outlets is < 5 % of the box's tide inflow. (d) Combined balance |raw| ≤ 0.1 % with stageNet, and stageBackflow is reported. (e) I = C − T at the sensor is ≥ −0.2 in (no negative interaction beyond noise). Fail on (a) or (b) = H3 not supported at a second box. Fail only on (c), (d) or (e) = books/drain fault: report it and hand it to Core, with no verdict on H3. Caveats printed with the result: O341X is app-placed (nearest city outfall 42 m, unused); 1 sensor only.
5. **Cost, gate, verification.** ~45 min GPU, cap 1 GPU h, coordinator approval via exp.py, SPARC_EXP + Live log (Flood--compound-b35.log). Run detached with 45-min check-ins. An independent fresh-subagent verifier scores it from the saved run before any verdict. Queue only after EXP-2026-304 is scored and tidal agrees, and after step 0.

## A1 (12 Dec 2026 17:35Z, before any run; tidal review, wording only, lines unchanged)
- Read for (a) and (b) is tidal's A5 read: median wet water surface on open cells within 5 m of the sensor, minus point lidar 1.212 m, floored at 0. "Wet" (the "> 5 cm" in (a)) means A5 read ≥ 2 in; model onset is the first minute the A5 read is ≥ 2 in. Peak miss in (b) uses the same read, as do the bathtub's 13.0 in and its 4.65 in miss.
- Step 0 also reports rain for tidal's A5.2 screen window (12 h before to 6 h after high water). The ±6 h window decides whether 512 runs; the A5.2 window decides whether tidal's tide-only EXP-2026-305 vs the logged 8.35 in is clean (rain there labels 305 rain-contaminated, not scored as tide-only).
- (d) prints stageBackflowGrossM3, stageNettedM3 and multiPipeReturns beside the balance, as in EXP-2026-304.
- If step 0 closes 512, tidal's EXP-2026-305 still runs after 304 on its own approval.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~17:50Z, step 0 only, THE-COW via RC, CPU; sparc-scratch\compound-probe\exp512\rain-step0.json)

**CLOSED by step 0: "no compound event at Beach 35". No run made, no GPU used.**

| Rain (mm) | 19 Apr 2026 (HW 01:54Z) | 15 Nov 2024 (HW 12:18Z) |
|---|---|---|
| ±6 h, MRMS gauge-corrected at the sensor | 0 | 0 |
| ±6 h, MRMS edgemere box mean | 0 | 0 |
| ±6 h, JFK ASOS | 0.25 | 0 |
| A5.2 window (−12/+6 h), MRMS at the sensor | 0 | 0 |
| A5.2 window, JFK | 0.25 | 0 |

The only rain is one 0.25 mm JFK tip at 07-08Z 19 Apr (a trace, ≥ 5 h after high water, ~5 km north). MRMS came from NOAA open data on AWS, 38/38 hourly files. Reading check: 29 Sep 2023 one hour gives 16.2 mm at JFK from both this copy and the Hamilton file. JFK 1-min record is missing 2-3 of 1,080 minutes per event. MRMS clock hours slightly over-cover the windows.

Per A1, tidal's EXP-2026-305 (tide-only) runs on its own approval after 304 and is clean on rain for both windows. Next (new proposal): a CPU search of Beach 35th's logged floods for one with ≥ 5 mm near high water.
