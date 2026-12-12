# EXP-2026-406: Michael 2018 location-only TEST/SEALED split and box pick  (short proposal, T0)

Model / component: surge benchmark design (no model change)   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-f9f6rh   Flood type (FloodSim only): storm surge

1. **Question.** Can Michael 2018 give surge an independent second storm: enough TEST boxes, chosen from locations
   only, with a sensor and a gauge close enough for both edges, while half the storm stays SEALED? Kills the Michael
   plan as written if fewer than 3 eligible TEST boxes come out (then: Isaac 2012 backup, STORM2-PLAN.md).
2. **Prediction.** From the counts (storm2-coverage.json: 41 boxes with 3+ marks, 13 with a sensor within 5 km):
   about half the cells go TEST; 4 to 8 eligible TEST boxes after the 3 km2 cap; at least one bay/sound box, river
   and open-coast slots may come up empty. No elevation is read at any step.
3. **Test.** T0. `split-michael.py` on THE-COW (USGS is blocked from the cloud): marks cut to location fields as
   parsed, split by select.py box cell, sha256("31|row|col") first byte even = TEST (unit = cell, so near-copies of
   a mark never straddle the split; EXP-2026-401 found most mark pairs at one site). Then `select-michael.py` in the
   cloud: rule in its docstring (TEST only, sensor with data within 5 km, CO-OPS gauge within 100 km, box <= 3 km2,
   seeded draw 2 bay/sound + 1 river + 1 open coast, empty slots to bay/sound).
4. **Pass line.** >= 3 eligible TEST boxes and the location file holds no elevation field (asserted in both
   scripts). Fewer than 3: Michael is dropped for the model step (the CPU data check on the TEST half still runs).
5. **Cost.** CPU minutes; one STN call (the same route storm2-coverage.py used) and one NOAA station list. No GPU.

## Result (append only, never edit the lines above)
