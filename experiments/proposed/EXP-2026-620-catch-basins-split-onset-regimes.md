# EXP-2026-620: Do mapped catch basins tell drain-path streets from land-path streets?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), report rule clause 1   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `nyc-ny`.   Champion: none   Flood type: sea-level rise

Background. EXP-616 split cleanly by neighbourhood: at 6 Hamilton Beach sensors the 1 m land spill level sets the tide
onset within 0.08 m; at 6 Rockaway bay-side sensors (Beach Channel Dr, Beach 35-84 St, Church Rd) the street floods
0.29-0.58 m below its land spill, as water would that comes up the storm drains. The gate could not call it a lead
(6 neighbourhoods, planted power 0.33). A mechanism test needs no p-value if the mapped drains line up with it.

1. **Question.** NYC DEP catch basins (NYC Open Data 8rjn-kpsh, the layer Kyle approved for reports on 11 Dec): count
   within 50 m of each of the 14 primary sensors' low points. Does "≥ 1 basin within 50 m" separate the two regimes?
2. **Prediction.** Rockaway bay side: every sensor has ≥ 2 basins within 50 m. Hamilton Beach: 0 or 1 at most sensors
   (a bulkheaded grid with few storm drains). Ditmars and Brookville (creek-side) are shown, not scored.
3. **Test.** T0, cloud CPU, Socrata within_circle queries (14 sensors). Bucket: DEV.
4. **Pass line.** PASS if a single basin-count threshold puts at least 11 of the 12 Hamilton Beach + Rockaway sensors in
   the right regime (y > 0.15 m = drain path; |y| ≤ 0.15 m = land path). Then the drain-path class is proposed as:
   "low ground the land path does not reach, with storm drains within 50 m: may flood through the drains from about its
   own ground level" (bathtub at the ground, the 616 baseline). FAIL: the class is not definable from open data; clause 1
   gets a plain caveat instead.
5. **Cost.** Minutes. Standing approval (rule 9).

## Result (append only, never edit the lines above)
16 Dec 2026 ~18:35Z, cloud CPU, `benchmarks/slr/northeast/exp620_basins.py` -> `results/exp620-result.json`. Data
note: the proposal named 8rjn-kpsh as the catch basins; that id is DEP's Citywide Outfalls. Basins are NYCDEP Citywide
Catch Basins 2w2g-fk3i (the layer FloodSim's `src/utilities.js` reads for NYC inlets). Both were counted: basins within
50 m and 100 m of each sensor, outfalls within 500 m.

**FAIL.** Best single threshold (≥ 5 basins within 50 m) puts 9 of 12 in the right kind (need 11). The prediction was
wrong: Hamilton Beach is not undrained. Its land-path sensors have 0-6 basins within 50 m and 21-66 outfalls within
500 m (the most of any group), while two of the drain-path-looking Rockaway sensors (Beach 84 St, both) have no basin
within 50 m and 0-5 within 100 m. So "the drains" is not what separates the kinds, as far as DEP's maps show.
What the Rockaway six share: deep hollows (0.49-0.91 m below the spill), all on the bay side of a barrier island of
sand, flooding when the tide is 0.1-0.2 m above their own ground (bathtub-like). Candidate paths, untested: gaps or
seepage through bulkheads narrower than the 1 m lidar cell, the barrier island's water table rising with the tide, or
lidar from 2013-14 not matching today's shore. Next cheapest step: find each Rockaway hollow's 1 m spill cell and what
it is (a bulkhead line one or two cells wide vs a broad rise), EXP-2026-621.
