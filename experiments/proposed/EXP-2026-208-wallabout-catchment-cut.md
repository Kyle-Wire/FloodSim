# EXP-2026-208: does the 600 m box cut off Wallabout's catchment? (H8)  (short proposal, T0-T3)

Model / component: FloodSim study area (box size) for street ponding   Owner (thread): Improve street ponding, cycle 2   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate: none (terrain analysis only)   Flood type: Street ponding

1. **Question.** EXP-206 dropped the datum explanation at Wallabout/Throop: read on FloodNet's own datum the model holds 6.7 in
   against 18.1 measured, and five neighbours 0.4-1.2 km away flooded 6-17 in the same evening, so the shortfall is water.
   EXP-201/203/204 found no local fix (drains off reaches only 15 in; pipes x0.5 only 5.5). A new hypothesis H8: the 600 m
   box cuts off part of the surface catchment that drains to the sensor (Wallabout St runs along the old Wallabout Creek
   valley), so runoff that really arrives never enters the model. Kills H8 at a site if the box holds nearly all of it.
2. **Prediction (written before any DEM is read).** On 3DEP 1/3 arc-second bare earth (~10 m) over a 4 km square, D8 flow
   from every cell, contributing area to the lowest cell within 15 m of the listed point: Wallabout total >= 3x the part
   inside the 600 m box (box share <= 0.33); Bell (now explained, control) box share >= 0.7; Linden (control) >= 0.7.
3. **Test.** T0, cloud CPU, DEV (no storm data; terrain only): USGS_13_n41w074 COG on prd-tnm.s3.amazonaws.com, window read,
   depressions filled (priority flood), D8, box from diag/exp206/boxes.json. Report total area, share inside the box, and
   the box edges it crosses. Caveat stated up front: bare earth at 10 m knows no buildings or kerbs, and the sewershed can
   differ from the surface catchment; this is a screen, not a run.
4. **Pass line (fixed now).** H8 earns a T3 bigger-box CPU replay proposal at Wallabout if its box share is <= 0.5 AND both
   controls are >= 0.7 (so the screen is not just cutting every box). H8 is dropped at Wallabout if its share is >= 0.8.
   Between: report, and the next step is the sewershed (DEP drainage areas) before any replay.
5. **Cost.** Minutes of cloud CPU, 0 GPU, one ~30-60 MB range read. Standing approval (rule 12).

## Result (append only, never edit the lines above)
