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
16 Dec 2026 ~19:05Z, cloud CPU. `screen.py` / `reach1m.py` with `GAUGE_BY=water` (geodesic nearest gauge on 200 m blocks
whose lowest ground is ≤ 4 m; North Channel 8517201 added, MHHW 0.83 m NAVD88 from NOAA mdapi, Sandy Hook's 2022
Interagency rise). Default (unset) rerun reproduces EXP-610 and EXP-613 exactly. Files `results/exp619-nyc-1m-waterpath.json`,
`results/exp619-alarms.json`, readouts `exp619_alarms.py`, `exp619_jamaica_bay.py`.

**PASS by the line**, with the prediction's sign wrong. The straight-line map gave most of Jamaica Bay and the Rockaways
the **Battery** (MHHW 0.695 m, the lowest of the three) and its east end Kings Point (1.095 m); the water-path map gives
all of it North Channel (0.83 m), as the tidal thread's best-fit gauge (Sandy Hook-like) also implies for its sensors.
NYC land reached at 2100 Intermediate: 26.76 → **28.08 km² (+4.9 %)**; today 3.10 → 3.42; 2050 Int 7.54 → 7.30 (more
low ground counts as below today's high tide); 2100 High 70.9 → 71.8. In the North Channel cells: 11.5 → 13.1 km²
(**+13.8 %**, over the 10 % line). Outside them: gross change 0.41 km² (under 0.5). EXP-616's never-wet alarms 2 → 1
(Brookville Blvd / 149th Ave stays: S 1.83 m vs a North Channel high-water proxy of 1.90 m = Sandy Hook's DEV maximum +
0.095 m, stated; North Channel has no recent water levels). 616's primary residuals do not change (S does not use the gauge).
Limits: the geodesic rule also hands the Rockaways' ocean shore to North Channel (through the inlet) though its tide is
the open Atlantic's; that shore is dune and boardwalk, little reach either way. The bay's tide is not uniform (NOAA's
Jamaica Bay stations range more than this); one datum station is a first step.
Consequence by the line: the water-path gauge map should become the screen's default for NYC (a REPORT-RULE data line,
proposed, waiting with the rest of the rule for Kyle). Not flipped in code here so earlier results stay reproducible.
