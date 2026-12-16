# EXP-2026-214: does Wallabout's water fall with the rain or with the harbor? (short proposal, T1, measured data only)

Model / component: downstream sewer state (H4-offbox, tide-gated outfall)   Owner (thread): Explain the Wallabout street flooding   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 226a38b   Candidate: none   Flood type: Street ponding (touches compound)   Region: new-york-city-ny

1. **Question.** EXP-213 A1 found the harbor at a minor coastal flood peak (1.49 m NAVD88, 19:06Z) the minute Wallabout's
   sensor wet (19:05Z). Onset cannot tell rain from tide (they coincide). The recession can: rain ends ~19:28Z, the harbor
   falls slowly (1.43 m 19:30Z, 1.29 m 20:00Z, 1.09 m 21:00Z). Kills "tide-gated outfall holds the dip" if the sensor
   drains while the harbor is still high.
2. **Prediction (before the profile is read).** Rain-controlled (55 %): depth falls below 4 in by 20:00Z and to 0 by 20:30Z.
   Tide-controlled (45 %): depth stays above 4 in until the harbor falls below ~1.2 m (after ~20:15Z) and the drain lasts
   > 60 min after the peak. Rain timing from the same IEM/MRMS series EXP-211 used (not re-read here).
3. **Test.** T1, cloud. FloodNet 1-min profile for Wallabout (aq7i-eu5q flood_profile, DEV storm 30 Oct 2025); Battery
   series as in EXP-213 A1. Also, as a check that this is not a one-site story: the onset and drain times of the other
   wet DEV sensors that night (no model read).
4. **Pass line.** "Tide lead kept" = Wallabout > 4 in at 20:15Z AND drain end after 20:30Z. "Dropped" = < 4 in by 20:00Z.
   Between = no verdict. If kept, the next step is a coupled replay with the measured harbor on the trunk outlet
   (T2, needs approval, Linden control on its own receiving water); if dropped, the remaining cause is local (a choke or
   the sensor's own surface), not the harbor.
5. **Cost.** Minutes, 0 GPU. Standing approval (T1, CPU, DEV).

## Result (append only, never edit the lines above)
### Result (16 Dec 2026 ~17:30Z, cloud, observed data only; chart figures/18-exp213-214-harbor-recession.png)
Wallabout St/Throop (FloodNet 1-min profile): start 19:04Z, peak 18.1 in at 19:27Z, 17.2 in 19:45, 14.4 in 20:00, **11.4 in
at 20:15**, last > 4 in at 20:27, end **20:34Z** (drain 64 min). Pass line as written: > 4 in at 20:15 AND end after 20:30
-> **"tide lead kept" (narrowly, by 4 min)**. Prediction (55 % rain-controlled) failed.
Neighbours, read after the pass line was applied (post hoc, so they weigh as a power check, not a second test):

| sensor | ground, m NAVD88 (3DEP 10 m) | km to NCB-014 | peak in | last > 4 in |
|---|---|---|---|---|
| Wythe/Wallabout | 3.85 | 1.13 | 6.3 | 19:24 |
| Kent/Wallabout | 4.17 | 1.04 | 8.2 | 19:53 |
| Marcy/Hopkins | 3.72 | 1.80 | 7.2 | 19:44 |
| Wallabout/Throop (DEV) | 3.96 | 1.92 | 18.1 | 20:27 |
| Walton/Marcy | 3.66 | 1.62 | 12.4 | 20:38 |
| Lee/Middleton | 3.66 | 1.36 | 16.2 | 20:43 |
| Halsey/Throop (hill) | 14.62 | 3.50 | 16.6 | 20:18 |

**What was learned.** (1) The test had no power: Halsey/Throop sits 14.6 m up, beyond any harbor reach, and drains on the
same clock as Wallabout (16.6 in, last > 4 in at 20:18). A one-hour drain after a ~17 in pond is what these streets do
with or without a harbor. (2) The sensors nearest the waterfront (Wythe 3.85 m, Kent 4.17 m, ~1 km from the Kent Ave
outfall) drained first, 35-60 min before Wallabout/Throop at 3.96 m. A harbor-set grade line would be highest near the
outfall, so it would hold Wythe at least as long. It did the reverse. **Tide lead downgraded to unlikely** (not dropped
by the pre-fixed rule, but the neighbour pattern is against it, and the onset timing matches the rain front sweeping
Brooklyn 18:50-19:10Z then Queens 19:40-20:05Z). (3) The deep, slow ponds (Wallabout, Lee, Walton) sit on the low
Wallabout valley floor 1.4-1.9 km inland, which points at a local capacity limit along the valley (inlets or the branch
sewer under it), not at the harbor end.
**Next most informative step.** The model gets Wallabout to 0 in with real basins; the valley neighbours Lee/Middleton
(16.2 in) and Walton/Marcy (12.4 in) say the same street-level flood covered ~1 km of valley. A model box covering all
three (T0: does one box with real basins also read ~0 at Lee and Walton?) would show whether this is a valley-wide drain
over-capacity in the model, and is cheaper than any trunk run. Not run in this cycle.
