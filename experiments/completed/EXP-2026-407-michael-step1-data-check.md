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
12 Dec 2026. Fetch on THE-COW (bda2d19, TEST marks only; SEALED cut to ids while parsing), gauges from the cloud,
`data-check-michael.py` run once (two mechanical fixes before it produced numbers, both in PIN-MICHAEL.md: the
STN datum field name, and stages sent as text). Results: results/michael-step1.json, residuals/michael-step1.csv
(+ sidecar, bucket TEST), chart results/15-surge-michael-step1.png.

- 195 TEST marks with elevations; 81 scorable (75 indoors or below Fair, 39 with no complete gauge within 60 km).
  21 sensor peaks, all NAVD88 and UTC, none flagged. Sensors used sit a median 9-11 km from the marks.
- Non-wave (bay/harbor/river, 11 marks, 5 cells): gauge 0.411 m (16 in) median miss, lean -0.411; sensor 0.613 m
  (24 in), lean -0.613. Gain -0.20 m. **Verdict: DOES NOT HOLD** (also too thin to count on its own: 5 cells, 7 of
  the 11 marks in two neighbouring cells).
- Wave-flagged open coast (70 marks, 26 cells): gauge 19 in, sensor 21 in, both lean low ~18-19 in.
- Prediction: gauge 12-24 in leaning low HELD (16 in, low). Sensor 5-10 in MISSED badly (24 in). Open coast 6-12 in
  low MISSED (19 in low). Forecast gain >= 4 in MISSED (-8 in).

**Learned.** On Sandy the sensor edge worked because 250 sensors sat near the marks; Michael has 21, about 10 km
away, often on other water. A sensor is only a better edge when it is close and on the same water; distance, not the
sensor itself, carries the gain (post-hoc, not a lead: marks within 5 km of a sensor, n = 9, gauge 12 in vs sensor
15 in, still no gain). Both edges read 16-19 in LOW everywhere: the gauge network missed Michael's peak surge, which
is what a report built on the gauge edge would show. **Decision:** per the pass line, no GPU model step on Michael;
the 3 picked boxes are not run. The open problem goes back to Stage 2: how to get the local peak sea level where no
gauge or sensor stood (a hydrodynamic or reanalysis edge, e.g. CORA, tested on Sandy as S3 and not yet on Michael).
SEALED half stays unread.
