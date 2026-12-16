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
