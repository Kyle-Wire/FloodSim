# EXP-2026-407: Michael 2018 TEST half: does a local sensor beat the gauge as the edge level?  (short proposal, T1)

Model / component: surge edge level (no model run)   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-f9f6rh (pin, PIN-MICHAEL.md)   Flood type (FloodSim only): storm surge

1. **Question.** On a second, unseen storm, is the edge sea level still the dominant error, and does the nearest
   USGS storm sensor fix it as it did on Sandy (gauge 10.7 -> sensor 6.6 in)? Kills "sensor edge" as surge's main
   lever (S4/S5) if it does not beat the gauge by 2 in on Michael's non-wave TEST marks.
2. **Prediction.** Written before reading. Gauge edge: median |miss| 12-24 in, leaning LOW (the peak surge sat
   west of Apalachicola, 40-90 km from many marks, and the bays east of it funnel; my expectation, no source opened). Sensor edge:
   5-10 in. Forecast gain >= 4 in, so the line holds. Wave-flagged open-coast marks: sensor edge reads 6-12 in LOW
   (waves and run-up on top of still water, as Sandy's open coast +9 in).
3. **Test.** T1, CPU: fetch-michael-test.py (THE-COW), fetch-michael-gauges.py (cloud), data-check-michael.py once.
   TEST bucket only. Residual table residuals/michael-step1.csv + sidecar, groups = split cell.
4. **Pass line.** HOLDS if sensor median |miss| over non-wave scorable TEST marks <= gauge median |miss| - 0.0508 m.
   Also reported: n marks and n cells behind it (a line resting on < 3 cells is reported as "too thin to count").
   DOES NOT HOLD -> no GPU model step on Michael; surge's lead goes back to Stage 2.
5. **Cost.** CPU minutes; STN and CO-OPS calls only. No GPU.

## Result (append only, never edit the lines above)
