# EXP-2026-401: How close can any surge model get to Sandy's marks? (mark-noise floor)  (short proposal, T0-T3)

Model / component: FloodSim, storm surge scoring   Owner (thread): "Improve storm surge flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (data only)   Flood type (FloodSim only): Storm surge

1. **Question.** Stage 2 (`benchmarks/surge/decompose.py`, chart `results/11-surge-error-split.png`) splits each wet
   Sandy mark's miss into edge error and FloodSim's own transfer: gauge edge 9.7 in vs 0.8 in typical; sensor edge 5.6 in
   vs 2.9 in. Is the 5.6 in left with the sensor edge physics, or is it the marks themselves? Two marks at one place
   should read the same still-water level; their disagreement is a floor no model can beat. Kills H-physics-at-Sandy
   (more GPU on Sandy transfer) if the floor is about as large as what is left.
2. **Prediction (written before running).** For pairs of non-wave Sandy marks (water body does not match
   `atlantic|ocean|gulf`) within 100 m of each other on the same named water body, the typical single-mark noise
   (median |difference| / sqrt 2) is 3 to 5 in (0.08 to 0.12 m). Open-ocean pairs: more than 6 in. Marks rated
   Excellent/Good disagree less than Fair/Poor. Nothing in the model or scorer changes.
3. **Test.** T0/T1, CPU, `python3 benchmarks/surge/mark_noise.py` on `data/sandy-hwms.json` (Sandy is DEV as a whole;
   every elevation was already read for the baseline). Group = the pair's site area; report the count of pairs and of
   distinct places, and a bootstrap over places (not over pairs) for the median.
4. **Pass line (fixed now).** If the non-wave noise floor is 4 in or more, the sensor-edge residual (5.6 in) is mostly
   the marks: no more GPU on Sandy transfer physics, surge work moves to the edge source and the Michael exam, and the
   Michael pass line is restated as "within 1.5 x the floor". If it is under 3 in, there is transfer signal left and the
   next step is the Westport held-edge (stageHead) GPU check. Between 3 and 4 in: report, no change of course.
5. **Cost.** CPU, under a minute, cloud container. No GPU. Cheaper test: none (this is already data only).

## Result (append only, never edit the lines above)
