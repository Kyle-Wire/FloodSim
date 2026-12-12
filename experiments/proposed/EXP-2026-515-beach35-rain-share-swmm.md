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
