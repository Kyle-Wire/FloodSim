# EXP-2026-619: Give each cell the tide of the water that reaches it, not of the nearest gauge  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), tide-level input   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `nyc-ny`.   Champion: none   Flood type: sea-level rise

Background. EXP-616's two false alarms (Brookville Blvd/149th Ave, 147th St/235th St) were both scored on Kings Point's
high water. The tide-reach screen (`screen.py`, `reach1m.py`) gives every cell the level W of the straight-line nearest
gauge. Eastern Jamaica Bay (Rosedale, Brookville, Hamilton Beach, Howard Beach) is nearer Kings Point (Long Island Sound,
MHHW 1.095 m NAVD88) than Sandy Hook (0.735 m), but its water comes from the Atlantic through Rockaway Inlet. NOAA's
North Channel datum station in Jamaica Bay (8517201, epoch 1983-2001) has MHHW 0.83 m NAVD88 (mdapi, read 16 Dec 2026).
So W there is ~0.27 m too high at every scenario: an input fault, fixed before any physics (input-before-physics rule).

1. **Question.** Assign each cell the gauge whose open-water point is nearest along a path through tidal water and low
   ground (geodesic distance on the 10 m grid over cells ≤ 4 m or nodata; land above is a wall), and add North Channel
   8517201 as a fourth NYC gauge (its own MHHW; Sandy Hook's 2022 Interagency rise, the nearest gauge with a projection,
   stated). How much does NYC land reached at today / 2050 Int / 2100 Int / 2100 High change, and do 616's alarms clear?
2. **Prediction.** Reached land at 2100 Intermediate falls 5-15 % (26.8 → 22.8-25.5 km²), all of it around Jamaica Bay;
   the Harbor, Staten Island and Bronx/Sound shores barely move (< 0.5 km²). Both 616 alarms clear (Brookville S 1.83 m
   vs a Jamaica Bay high-water max ~1.9 m: may stay, stated as the risk). 616's primary scores do not change (S does not
   depend on the gauge; only seeds could move a few cells).
3. **Test.** T0, cloud CPU: `screen.py --box nyc --gauge-by water` (new option, default straight-line so EXP-610/613 stay
   reproducible) and `reach1m.py --box nyc` reading the dump's gauge map; then `exp616_floodnet.py` with the same map.
   Bucket: DEV.
4. **Pass line.** PASS if the default run reproduces EXP-613 exactly, the water-path run changes nothing outside Jamaica
   Bay by more than 0.5 km², and 616's never-wet alarms fall to 0 or 1. If Jamaica Bay reach changes by more than 10 %,
   the water-path gauge map becomes the screen's default (REPORT-RULE clause 1 data line).
5. **Cost.** < 30 min cloud CPU, 0 GPU. Standing approval (rule 9).

## Result (append only, never edit the lines above)
