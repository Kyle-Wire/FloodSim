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
