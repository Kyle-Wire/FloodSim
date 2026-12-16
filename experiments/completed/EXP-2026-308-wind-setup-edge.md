# EXP-2026-308: does a wind set-up term on the Rockaway Inlet edge level cut the open-street miss at Hamilton?  (short proposal, T0-T3)

Model / component: FloodSim tidal edge level   Owner (thread): "Improve tidal flooding, cycle 2"   Date: 16 Dec 2026   Status: Done (16 Dec 2026)
Champion commit: main ea6fae7 (no model change)   Candidate branch/commit: none yet (bathtub score of a candidate edge), claude/project-thread-727kyj
Flood type (FloodSim only): Tidal
Approval: CPU only, minutes, DEV only, proposal pushed first: standing approval 12 Dec.

Seen before writing: EXP-306/307 gate on the open-street rows calls along-bay wind (Sandy Hook 8531680, from 205 deg
positive, 3 h mean before high water) a LEAD with a forecast gain of 0.14 in (interval 0.05-0.30) against a bar of 0.10 in,
rank corr -0.51, with or without the Rockaway step removed. The raw slope is about -0.17 in per m/s. A back-of-envelope
wind set-up over the ~9 km from the inlet to Hamilton in ~4 m of water gives the same order (~0.002 m per m/s at 5 m/s).

1. **Question.** Does edge = Rockaway Inlet high water + k x along-bay wind, with k fitted on other years, beat the
   recorded Rockaway Inlet edge on held-out years at the open streets? Kills the wind term (as a FloodSim tidal-edge
   switch) if the cross-validated gain is below the bar.
2. **Prediction.** Leave-one-year-out k between +0.002 and +0.006 m per m/s in every fold. Open-street (161st, 102nd,
   Russell St 1) wet median |miss| 1.29 in now (EXP-301 rows: 161st 1.32, 102nd 1.87, Russell 0.85 pooled) falls by
   0.14 in (0.05-0.30). False-wet share at those sensors rises by under 0.3 points. Davenport Ct 1/2 and 1st St/104th get
   no better (their misses are bowl and position, not edge). Unchanged: the gauge pick (Rockaway Inlet stays ahead).
3. **Test.** T1 desk: `benchmarks/tidal/edge/wind_edge.py` makes Rockaway Inlet hw files shifted by k x wind on a k grid
   (-0.004..+0.010 m per m/s, step 0.001), runs EXP-301's `gauge/gaugechoice.py` unchanged on all 3,928 DEV tides
   (--table), then picks k per held-out year on the other years (minimum open-street wet median |miss|) and scores the
   held-out year. Tide-cluster bootstrap (2,000) on the pooled held-out difference. Secondary, not for the verdict: the
   same with the EXP-307 step removed (earlier period as reference).
4. **Pass line.** KEEP as a candidate edge term (a FloodSim switch to build, off by default, then a T4 check at a second
   box) if the pooled held-out open-street wet median |miss| falls by >= 0.10 in with the 90 % interval of the difference
   below 0 AND the held-out false-wet share at those sensors rises by no more than 0.5 points. Else drop it and carry the
   leftover as the stated band.
5. **Cost.** Cloud CPU, ~15 gaugechoice runs of ~1 min. Cheaper test: none.

## Result (append only, never edit the lines above)
16 Dec 2026 ~02:20Z (`benchmarks/tidal/edge/wind_edge.py`, `wind_edge.json`; gaugechoice.py unchanged, 3,928 DEV tides,
reproduces EXP-301's Rockaway Inlet 1.638 in exactly). Leave-one-year-out k (m per m/s): 2021 0.003, 2022 0.004, 2023
0.004, 2024 0.007, 2025 0.004, 2026 0.004 (predicted 0.002-0.006: right except 2024). Open-street base wet median miss is
1.00 in, not the 1.29 in written in line 2 (that pooled per-sensor medians wrongly).
- As recorded (the verdict): held-out wet median 1.00 -> 0.91 in, gain 0.08 in (90 % -0.06 to +0.29); false wet
  +0.06 points. Pass line: gain below 0.10 and interval spans 0: **DROP** as a switch now.
- Secondary (EXP-307 step removed, earlier period as reference; not for the verdict): k 0.005-0.006 in every fold;
  1.01 -> 0.83 in, gain 0.17 in (90 % +0.07 to +0.34); false wet -0.08 points. Apart sensors unchanged or worse
  (Davenport 1 8.3 -> 8.5, Davenport 2 11.9 -> 12.6, 1st St 6.8 -> 6.8).
- Against the forecast (gate: 0.14 in, 0.05-0.30): as recorded 0.08 (low end, interval through 0); step removed 0.17
  (inside). The wind term only pays once the Rockaway Inlet record is made consistent, which says the step and the wind
  were fighting in the as-recorded fit (2024, the year after the step, wants the largest k).
- Next: settle the Rockaway Inlet step from the USGS site record first (THE-COW). Only then re-propose the wind term,
  noting these DEV tides were already used here (a new test needs new tides or a second box).
