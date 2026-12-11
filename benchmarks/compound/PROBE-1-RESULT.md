# Compound baseline probe 1: Hamilton Beach, storm of 29 Sep 2023

Run 11 Dec 2026 on THE-COW (FloodSim 80c440b, worktree FloodSim-compound), FASTLOOP.md amendments A4 to A6. One box of
the three planned: each run took 27 to 68 minutes, not the 8 planned (a dated replay with a water level covers 48 h of
model time), so the probe was cut to Hamilton Beach and the GPU handed to the tidal and street-ponding runs. Beach 84 St
and City Island have not run. DEV storm; today's model, no candidate switch on.

**Pass rule (A5, written before the runs): not met.** Rain plus tide (C) must beat the better of rain only (R) and tide
only (T) by at least 1 in of median miss at the sensor, wet/dry no worse. C 4.62 in against R 3.78 in.

Peak depth at the sensor, inches:

| Sensor | Measured | R | T | C |
|---|---|---|---|---|
| 102nd St / 160th Ave | 0.0 (a) | 1.3 | 0.0 | 1.3 |
| 161st Ave / 99th St | 6.7 | 0.2 | 0.0 | 0.2 |
| 1st St / 104th St | 8.5 | 3.5 | 0.0 | 3.5 |
| Davenport Ct 1 | 15.4 | 17.3 | 0.0 | 17.3 |
| Russell St 1 | 8.1 | 0.5 | 3.7 | 3.7 |
| Russell St 2 | 0.0 (b) | 2.6 | 5.9 | 5.9 |

| Point score | Median miss | Median miss, wet sensors | Bias | Wet/dry right |
|---|---|---|---|---|
| R | 3.78 | 5.73 | −2.22 | 50 % |
| T | 6.30 | 7.58 | −4.84 | 33 % |
| C | 4.62 | 4.62 | −1.12 | 67 % |

(a) Flooded 2.7 in from 8:01 PM ET on the 28th; the scorer counts floods that start on the 29th. (b) No flood recorded
while Russell St 1, beside it, read 8.1 in; possibly offline, not confirmed. The scorer was not changed.

## What it shows

1. **Rain and tide do not add in today's model.** C equals the deeper of R and T at all six sensors, to within 0.04 in.
   A compound model should be deeper than both where the tide holds the rain back.
2. **The drains carry the tide away.** With no rain, the tide-only run sent 303,567 m³ into the street drains and out of
   the model; none came back. All 19 outfalls are free off-site outlets (lowest invert −7.49 m) that never feel the
   1.30 m tide. `verify.mjs --want outletsAboveTide` (added after this build) would fail all three runs. This is the gap
   the sea-level thread measured at LaPlace on the same night, and the likely reason for finding 1.
3. **The tide reaches only the two Russell St sensors**, and too little (3.7 in against 8.1 in measured). The edge tide
   is The Battery's, about 0.14 m (5.5 in) below Jamaica Bay gauges that day (tidal thread, baygauge.json).
4. Rain only is 5 to 6.5 in short at three of four flooded sensors and 2 in over at the fourth.

## Checks

Verify lines all ok (C rain, coast, drains; R rain, drains; T coast, drains). Same in all three runs: one build's
network (234 nodes, 19 outfalls), `downspout` 100, no river inflow, NLCD land cover fetched, local OpenStreetMap
extract. Rain 157 mm in C and R, 0 in T. Tide gauge 8518750, peak 1.30 m NAVD88, 1,658 edge cells, all open. R covers
27 h of model time, C and T 48 h.

## Limits and next

Six sensors at one place: a signal, not a verdict. Next, in order: (1) give off-site outlets below the edge level that
level (sandbox case first, then this box again from the same build); (2) rerun C with the bay gauge if the tidal
thread keeps `tideSite`; (3) only then Beach 84 St and City Island. Scores: THE-COW
`FloodSim-compound\benchmarks\compound\results\probe-hamilton-20261211T0900Z.json`, copies in
`sparc-scratch\compound-probe\`. Chart: project files `flood-compound/03-probe1-hamilton.png`.
