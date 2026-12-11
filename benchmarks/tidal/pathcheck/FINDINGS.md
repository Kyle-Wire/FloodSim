# Tidal path check (TO runs, 15 Nov 2024): findings

*10 Dec 2026. CPU only, no solver step. Scripts: `dump.mjs` (writes the built project's 1 m layers: ground, buildings,
roads, NLCD) and `pathcheck.py` (solver grid as `coarsen()` makes it, minimax spill level from the tide sources, path
crest, how far the run's water got). Output: `pathcheck.json`, one map per box (`TIDE-*.png`).*

Tide sources: the cells the run started wet ("Tidal water at 1.18 m": 218,712 cells at Hamilton, 191,037 at Beach 84)
plus grid-edge cells over NLCD open water (1,585 and 1,117; the run used 1,668 and 1,238, which also counts cells near
mapped tidal waterways). Peak tide 1.463 m NAVD88 (The Battery) in both.

| Sensor | ground at sensor / lowest within 5 m (m) | spill level 2 m grid (1 m, 4-conn / 8-conn) | connected at 1.46? | crest is | run's water stopped short by | run max depth within 5 m |
|---|---|---|---|---|---|---|
| Hamilton 102nd St/160th Ave | 1.30 / 1.20 | 1.23 (1.22 / 1.22) | yes, 0.23 m of head | road, -73.83193 40.65856 | 34 m (path 410 m) | 0.12 m |
| Hamilton 161st Ave/99th St | 1.37 / 1.16 | 1.30 (1.28 / 1.27) | yes | road, -73.83347 40.65663 | reached | 0.31 m |
| Hamilton Russell St 1 | 1.22 / 1.12 | 1.19 (1.21 / 1.19) | yes | open ground by the canal | reached | 0.39 m |
| Hamilton 1st St/104th St | 1.35 / 0.99 | 1.41 (1.40 / 1.39) | yes, only 0.05 m of head | yard edge next to a building, -73.82981 40.65521 | 200 m on the minimax path | 0.24 m |
| Hamilton Davenport Ct 1 | 1.06 / 0.93 | 1.29 (1.33 / 1.31) | yes | open ground, -73.83114 40.65333 | 78 m on the minimax path | 0.34 m |
| Beach 84 St | 1.01 / 0.99 | **1.72 (1.70 / 1.70)** | **no** | raised strip 1.63-1.80 m at the street end, -73.80988 40.59210 (not road, no building: the bulkhead/shore edge) | 104 m | 0.00 m |

(Davenport Ct 2 and Beach 84 St (2) were not installed on 15 Nov 2024; they are in the json, not in this table.)

## What it says

1. **Beach 84 St is cut off from the bay on the surface.** The street end is a low pocket (ground 0.92-1.01 m) behind
   a strip at 1.63-1.80 m along the shore (map: red X). The tide (1.46 m) cannot reach it overland in any grid (1 m or
   2 m, 4- or 8-connected). The sensor read 21.6 in on 15 Nov and 5.9 in on 1 Mar 2025 (a 1.11 m tide), so the water
   gets in another way: almost certainly up through the storm drain whose outfall is in the bay at the street end.
2. **The model's drains cannot carry the tide.** In both runs every outfall of the synthetic network is "offsite"
   (19 at Hamilton, 13 at Beach 84; SWMM type NORMAL, inverts -0.2 to -7.5 m, no flap gate setting, no time series).
   Outfalls only get the tide when the network marks them `toStream` (src/coupler.js line 130); none is. So the drains
   only take water away: at Hamilton 141,208 m3 went from the street into the pipes and out of the model
   (`exchange.toNetwork`), and nothing came back (`backflow` 0, `outfallReturned` 0). With no rain, that is tide water
   the real system does not remove. TO-S (drains off) tests the size of that loss.
3. **At Hamilton every sensor is connected at the peak, and the solver grid makes no block.** The 2 m spill levels are
   within 0.04 m of the 1 m ones (coarsening even lowers Davenport's crest by 0.04 m). The crests sit 0.05 to 0.27 m
   below the peak tide, so the water has to cross them with little head during a peak that lasts a short time: for
   1st St (0.05 m of head) and 102nd St, the tide is just too short or too low to fill the pocket. The water was still
   advancing when the tide turned (last wet cell on the path wet at 12.1 to 12.6 h; peak at 12.6 h).
4. **Part of the Hamilton miss is where the model is read, not the physics.** The score reads the model at the
   sensor's point. Within 5 m the same run has 0.12 to 0.39 m of water at every Hamilton sensor: at 102nd St and 1st St,
   which scored 0.0 in, it has 4.8 and 9.3 in. Read at the deepest cell within 5 m (the first pass rule's "lowest cell
   within 5 m"), TO's wet misses on these six readings become 4.4, 4.7, 2.7, 3.6, 5.5 and 21.6 in (median 4.6 in instead
   of 8.9 in). FloodNet sensors hang over the street and their mapped points are a few metres off, so I think the
   amended rule's point reading is too strict. That is a scoring choice for the thread, not a change I made: the
   numbers above are not a new score.

## Not checked
The real drain layout (NYC DEP outfalls, tide gates) is not in the model; the synthetic network is the only one.
The path and crest are the minimax path; water can arrive by other routes (Davenport's 5 m reading is wet although the
minimax path's water stopped 78 m away).

## TSH (shore outfalls) checks, 10 Dec 2026 (`tshcheck.py`, `tshcheck.json`; runs on b3178b5 + result commits)

- Shore outfalls: Hamilton 3 (19 off-site kept), Beach 84 4 (12 off-site). Every one's head peaks at 1.463 m at 12.6 h,
  so the coupler sets the tide stage on them through the replay. Return cells wet tidal water at the start: Hamilton 1 of 3
  (O61X; O182X has water within 2 cells; O213X sits at 1.89 m), Beach 84 1 of 4 (O49X; O105X, O25X, O73X sit at 1.78
  to 2.18 m on dry ground).
- Nearest shore outfall to Beach 84 St: O49X, 150 m west. None is at the Beach 84 St street end.
- Beach 84 St is wet with the switch on: 11.85 in at the point, 14.46 in within 5 m (0 and 0 with it off), first wet at
  11.45 h on the rising tide. The water comes up through inlets: J91 (rim 1.21 m, at the street end next to the bulkhead
  crest, surcharged 11,288 s) and J87 (rim 0.54 m, head 1.47 m at 12.60 h).
- Books, switch on vs off: into the pipes 82,355 vs 141,208 m3 (Hamilton), 646 vs 1,206 (Beach 84); off-site outflow
  80,155 vs 140,731 and 0 vs 1,206; backflow up inlets 2,032 vs 0 and 1,302 vs 0; returned at shore outfalls 8,941 and
  4,153. SWMM continuity -0.05 % (Hamilton) and -1.39 % (Beach 84; 0.00 % off). Wall time about as before (1,190 s,
  792 s of replay).
- Start-up shock: in the first 2 to 3 minutes the empty pipes behind the shore outfalls jump to heads far over the
  tide (up to 11.6 m at Hamilton, 3.0 m at Beach 84; 51 Hamilton nodes over their rims, all before 0.05 h). Part of the
  backflow total is that shock, not the tide; the books keep backflow only as a total, so it cannot be split. Pipes
  should start at the outfall's stage (or the stage should ramp in).
- Per-inlet backflow is not booked (coupler record() keeps intake only), so whether the grate or the pipe caps a return
  cannot be told per inlet. After the first 10 minutes only J65, J87 and O49X (Beach 84) and J154, J178, J255 (Hamilton)
  go over their rims; J87 stands 0.93 m over its rim at the peak.

## TSH3 (10 Dec 2026): shore outfalls with lone-outfall inlets and tide gates. NOT KEPT under A3.1

Runs: Hamilton Beach and Beach 84 St, 15 Nov 2024 and 1 Mar 2025, FloodSim 267b544 (model code = d6091c6), `TAG=SH3 SET=shoreOutfalls=true`.
Score: `results/20261210T2210Z-SH3.json`. Drain checks: `tshcheck-SH3-2024-11-15.json`, `tshcheck-SH3-2025-03-01.json`.
score.py scores 12 site-tides for these boxes, not the 10 in the brief and A3.1; 7 are wet, as A3.1 says.

| A3.1 condition | TO (same 12) | TSH3 | result |
|---|---|---|---|
| wet median miss, 5 m, falls at least 1 in | 5.87 in | 5.87 in | no |
| or wet misses over 6 in fall by at least 2 | 3 | 2 | no |
| sensors dry on 1 Mar 2025 stay dry | 5 of 5 | 5 of 5 | yes |
| no node over its rim in the first 15 min | Hamilton 1 (both dates) | Hamilton 12 and 10, Beach 84 0 | no |
| SWMM continuity within 1 %: Hamilton 15 Nov, 1 Mar | -0.02, -0.02 | -4.11, -5.30 | no |
| same: Beach 84 15 Nov, 1 Mar | 0, 0 | -6.49, -12.89 | no |

At the sensor point the wet median goes 8.55 to 5.87 in and misses over 6 in go 4 to 3. B1 is 2.44 in (5 m) and 2.37 in
(point), so TSH3 does not beat B1 either. The one fewer 5 m miss is a threshold crossing, not a gain: Davenport Ct 1 went
from 6.03 to 5.95 in. Real changes are two: 102nd St/160th Ave (5 m 4.76 to 13.55 in, observed 9.21; point 0 to 8.27) and
Beach 84 St (5 m 0 to 14.41, observed 21.65; point 0 to 11.77). Beach 84 St on 1 Mar was observed at 5.87 in and stays dry.

What the fixes did: every off-site outlet is gated and reaches the tide (19 of 19, 12 of 12). Off-site outflow at Hamilton,
15 Nov, 140,731 to 3,314 m3. All 4 Hamilton return cells are wet tidal water; at Beach 84 3 of 5 are, O25X and O73X still
return to dry ground. Beach 84 St still has no outfall at its end: the nearest, O49X, is 160 m from the sensor, and J91
reaches it through six pipes (the outlet pipe included). Backflow at Beach 84 is 1,302 m3, the same as the first TSH shape; 814 m3 of it is at J91.

### The two faults, from the saved files (`sh3faults.py`, `sh3faults.json`)

**Balance error: phantom storage in the gated outlet pipes.** A shut outlet holds the tide stage at its end, and SWMM books
the pipe as partly full (length x mean end area) though no water entered. Estimate with a dry upstream end, at the end of the run:

| run | gap m3 | all gated outlets | only outlets whose upstream node was never wet |
|---|---|---|---|
| Hamilton 15 Nov | -543 | 591 | 414, 14 of 19 |
| Hamilton 1 Mar | -497 | 533 | 374, 15 of 19 |
| Beach 84 15 Nov | -223 | 222 | 222, 12 of 12 |
| Beach 84 1 Mar | -218 | 216 | 216, 12 of 12 |

At Beach 84 no gated outlet's upstream node was ever wet, so that water is not real and it accounts for the whole gap. At
Hamilton some upstream nodes took water; final node heads are not saved, so the share there is bounded by the last two columns.

**Early over-rim nodes: an overshoot, not the previous high tide.** On 15 Nov the tide is 1.15 to 1.18 m in the first 15 min
and all 12 rims are above it (1.24 to 1.71 m). The 12 heads stand 0.37 to 0.96 m over the tide of the moment; on 1 Mar the 10
nodes stand 0.60 to 1.21 m over a 0.75 m tide. SWMM's own node table gives the same times (13 to 14 min). Only each node's max
is saved, so heads at 30 and 60 min are not known. The network starts empty and fills under the 900 s stage ramp; that is
the likely cause, not shown yet.

### Why Beach 84 St stays shallow (`shoredist.mjs`, `shoredist.json`)

CPU only: the network is rebuilt from the saved layers and cached OSM and Atlas 14, no solver. At 30 m it matches the SH3
runs' networks exactly in name, place and invert (127 of 127 nodes at Beach 84, 238 of 238 at Hamilton).

**J91 gets no outfall because the water mask is 42 m away and `shoreDist` is 30 m.** No mask cell lies within 30 m of it, and
no building is involved. Ground below 0 m starts 28 m away; the mask starts later. The line to the water crosses a 1.86 m
crest 11 m out. J87 is 58 m from the mask (59 m to mask below 0 m, crest 2.22 m).

| shoreDist, m | Beach 84 shore outfalls | return ground over 0 m | J91 own outfall (pipe) | J87 own | Hamilton shore outfalls | return ground over 0 m |
|---|---|---|---|---|---|---|
| 30 | 5 | 2 | no | no | 4 | 0 |
| 45 | 8 | 2 | yes (43 m) | no | 15 | 3 |
| 60 | 10 | 1 | yes (43 m) | yes (59 m) | 20 | 1 |
| 90 | 20 | 1 | yes (43 m) | yes (87 m) | 28 | 4 |
| 120 | 26 | 1 | yes (43 m) | yes (87 m) | 34 | 6 |

At Hamilton no setting puts a shore outfall within 100 m of Davenport Ct 1 (nearest 179 m) or 1st St/104th St (397 m).

**The grate limits the inflow at J91 more than the pipes.** J91 is the only inlet in the pocket, with one grate; its path is
6 pipes, 409 m, 0.9 m or wider. With both losses going with flow squared, the grate takes 82 % of the head, the pipes 18 %.
The pipe head at J91 reaches 1.444 m against a 1.463 m tide. No grate rate over time is saved: the orifice law gives
0.19 m3/s at the model's peak street level and 0.26 m3/s onto a dry street. Pocket: 829 m3 at the model's peak (4,143 m2; 814 m3
came up J91), 1,497 m3 at the tide, 2,085 m3 at the observed depth (5,579 m2).

Hand fill of the pocket by the orifice law (no outflow, so on the high side; the run itself gave 11.8 in at the sensor):

| grates at J91 | run's path, in at sensor | direct 45 m outlet, in |
|---|---|---|
| 1 | 14.1 | 14.5 |
| 2 | 16.0 | 16.7 |
| 4 | 16.6 | 17.2 |

**With the Battery tide, no drain change can reach the observed depth** (with the bay level it can: see the next section). Observed 21.65 in is a level of 1.573 m, 0.11 m over the Battery peak used as
the tide; on 1 Mar it is 1.172 m, 0.06 m over a 1.112 m peak that is also below J91's 1.21 m rim. So the most drains can give is
17.3 in on 15 Nov, and nothing on 1 Mar. All 7 wet B1 point misses are low, which fits local water higher than at the
Battery; sensor ground height (lidar) could also be part of it. Not settled here.

At Hamilton the nearest inlets of 102nd St, 161st Ave, 1st St and Russell St drain to gated off-site outlets, so no tide can
come up their own path. Only the two Davenport Ct sensors' inlet (144 m away) drains to a shore outfall.

### The tide input: Jamaica Bay stands higher than the Battery (`baygauge.py`, `baygauge.json`)

DEV dates only; no sensor reading beyond those already scored; nothing from 26 Sep 2026 on was fetched. NOAA levels are
6-min NAVD88. The USGS gauges are 6-min, parameter 62620 (estuary elevation over NAVD88, ft): 01311850 Inwood, 01311875
Rockaway Inlet, 01311145 Atlantic Beach, 01311143 Hog Island Channel (the last two are outside Jamaica Bay). No other
active USGS tidal gauge with this parameter turned up in the search box (-74.05 to -73.60, 40.50 to 40.75).

Peak, m NAVD88, with (difference from the Battery, m; lag, min):

| DEV date (peak UTC at the Battery) | Battery | Sandy Hook | Inwood | Rockaway Inlet | Atlantic Beach |
|---|---|---|---|---|---|
| 15 Nov 2024 (12:36) | 1.463 | 1.485 (+0.02, -30) | 1.561 (+0.10, -24) | 1.585 (+0.12, -30) | 1.359 (-0.10, -36) |
| 1 Mar 2025 (14:06) | 1.112 | 1.162 (+0.05, -36) | 1.292 (+0.18, -18) | 1.262 (+0.15, -30) | 1.018 (-0.09, -18) |
| 19 Aug 2024 (20 Aug 00:54) | 1.280 | 1.375 (+0.10, -42) | 1.487 (+0.21, -24) | 1.457 (+0.18, -18) | 1.204 (-0.08, -18) |
| 18 Apr 2026 (19 Apr 02:06) | 1.323 | 1.420 (+0.10, -30) | 1.542 (+0.22, -12) | 1.509 (+0.19, -42) | 1.237 (-0.09, -42) |
| 24 Sep 2026 (25 Sep 12:06) | 1.166 | 1.270 (+0.10, -12) | 1.274 (+0.11, -18) | 1.317 (+0.15, -24) | 1.146 (-0.02, -24) |

**The offset is steady.** Over the 30 days around each date (the 30 days before, for Sep 2026) the daily higher high water
is above the Battery by 0.12 to 0.17 m at Inwood (daily sd 0.05 to 0.07) and 0.12 to 0.16 m at Rockaway Inlet (sd 0.02 to
0.04). So it is the bay, not one day's wind, though single days run from +0.01 to +0.31 m at Inwood.

**B1 with the nearest bay gauge (Inwood for both boxes, fixed before scoring) is not better overall.** City Island keeps its own
gauge.

| set, read | gauge | wet median miss, in | wet misses over 6 in | bias, in | wet/dry right |
|---|---|---|---|---|---|
| 13 probe, point | as run / Inwood | 2.34 / 2.17 | 1 / 1 | -1.46 / +1.76 | 12 / 11 |
| 13 probe, 5 m | as run / Inwood | 2.74 / 6.82 | 1 / 5 | +2.52 / +7.38 | 11 / 8 |
| 12 TSH3, point | Battery / Inwood | 2.37 / 2.80 | 1 / 1 | -1.53 / +1.96 | 11 / 10 |
| 12 TSH3, 5 m | Battery / Inwood | 2.44 / 7.36 | 1 / 5 | +2.48 / +7.74 | 10 / 7 |

On 15 Nov five of the six observed water levels (sensor ground + reading) are 1.465 to 1.573 m, between the Battery (1.463)
and Inwood (1.561) or within 0.02 m of them; 1st St/104th St is 1.724 m, over every gauge, so its ground height or reading
is suspect. On 1 Mar the bay level floods three Hamilton sensors in B1 that read dry. B1 lets water go anywhere below the
level at once, so a true, higher tide makes it overshoot; the Battery's low tide was hiding part of that. The tide should
be chosen on the gauges, not on B1's score.

**Beach 84 St ceiling with the bay level** (this replaces "no drain change can reach the observed depth" above, which holds only
for the Battery): 15 Nov 21.2 in (Battery 17.3, observed 21.65); 1 Mar 10.6 in (Battery 3.5, observed 5.87). On 1 Mar Inwood
is 0.08 m over J91's 1.21 m rim for 1.5 h; the Battery never reaches it.

**App.** `nearestTideGauge` (src/history.js) takes the nearest CO-OPS station within 60 km; `histLoad` (app/map.js) puts its
`fetchWaterLevel` series on the edges. A USGS gauge needs a saved project input with the site number and a branch there that
calls the existing `levelGauge` + `levelSeries` (src/waterlevels.js, already reads 62620 in NAVD88) and returns { t, v, name,
station, datum }; compound design tides and the nowcast would stay on CO-OPS. Not built.

### Variant TI: the Inwood tide on the edges (`ticompare.py`, `ticompare.json`, `ticompare.png`): NOT KEPT

FASTLOOP A4, 11 Dec 2026. Code 83c64b6, 4 runs, drains as in TO. All 4 summaries name the edge station USGS 01311850 (peak
1.561 m on 15 Nov 2024, 1.292 m on 1 Mar 2025; the Battery: 1.463 and 1.112). Same 12 site-tides, 7 wet. "Over" = wet
misses over 6 in.

| | 5 m read (the rule): wet median miss / over / bias / wet-dry right | at the point: the same |
|---|---|---|
| TO (Battery) | 5.87 in / 3 / -3.33 / 10 of 12 | 8.55 in / 4 / -5.29 / 8 of 12 |
| **TI (Inwood)** | **6.26 in / 4 / +1.16 / 9 of 12** | 3.74 in / 2 / -2.02 / 9 of 12 |
| B1, Battery | 2.44 in / 1 / +2.48 / 10 of 12 | 2.37 in / 1 / -1.53 / 11 of 12 |
| B1, Inwood | 7.37 in / 5 / +7.74 / 7 of 12 | 2.78 in / 1 / +1.95 / 10 of 12 |

- The rule needs the 5 m wet median to fall by 1 in; it rose by 0.39. Not kept, and the rule is not changed after the fact.
  (A4 quotes TO as 11 of 12 wet/dry; the committed TO rows give 10 of 12, 11 is TSH3's. The verdict is the same.)
- Dry control, 1 Mar: 4 of the 5 dry sensors stayed dry. Russell St 1 got wet: 3.2 in at the point, 6.5 in within 5 m.
- Beach 84 St stayed dry on both dates (observed 21.7 and 5.9 in): a higher tide alone does not reach it.
- SWMM continuity 0 to -0.022 % (gaps 0 to 28 m3). Wall 813 to 1,248 s a run.
- The model still does not beat the better B1 at either read.

Post hoc, for the next read rule, not for this verdict: the two reads disagree about the same runs. On 15 Nov observed depth
plus ground at the point gives a water level of 1.465 to 1.573 m at 5 of 6 sensors (Inwood 1.561); with the lowest ground
within 5 m it gives 1.301 to 1.506 m at all 6, below Inwood by 0.06 to 0.26 m. So the 5 m read looks biased toward too much
water (its ground is 0.06 to 0.42 m lower), and the Battery's low tide was partly cancelling that. Six sensors, one tide.

### Sensor read check (`readcheck.py`, `readcheck_dem.mjs`, `readcheck.json`, `readcheck.png`), 11 Dec 2026

CPU only, no run, scoring rule unchanged. Post hoc: every candidate read below was computed on rows already scored. Levels in
m NAVD88. Depth source: the DEV rows already in the results files. `onset.csv` drops TEST, SEALED and 26-27 Sep 2026 days.
The FloodNet table gives a position and "sensor ground height above local low point"; no mount or pole-offset field.

**Ground.** The model's ground equals the raw 3DEP lidar at all six points (Hamilton: NY_CMPG_2013). The model has no curbs
(curb = 0). "Onset" = the tide at which the sensor starts to flood (Sandy Hook fit, moved to the Inwood scale by +0.085 m,
the mean 30-day difference): a check on the ground that does not use lidar.

| sensor | cell (m to street / building) | ground at point | within 2 m, min / med / max | within 5 m | within 10 m | onset | onset - ground |
|---|---|---|---|---|---|---|---|
| 102nd St/160th Ave | off street (2.2 / 9.0) | 1.256 | 1.12 / 1.28 / 1.35 | 1.12 / 1.28 / 1.75 | 1.07 / 1.29 / 1.88 | 1.342 | +0.09 |
| 161st Ave/99th St | off street (1.6 / 7.5) | 1.329 | 1.19 / 1.33 / 1.41 | 1.15 / 1.33 / 1.91 | 1.12 / 1.32 / 2.22 | 1.368 | +0.04 |
| Russell St 1 | street (0 / 4.9) | 1.214 | 1.17 / 1.22 / 1.45 | 1.13 / 1.22 / 1.66 | 1.05 / 1.24 / 1.66 | 1.286 | +0.07 |
| 1st St/104th St | off street (3.1 / 9.3) | 1.397 | 1.24 / 1.38 / 1.45 | 0.97 / 1.37 / 1.68 | 0.89 / 1.31 / 1.84 | 1.390 | -0.01 |
| Davenport Ct 1 | off street (0.8 / 11.0) | 0.982 | 0.92 / 0.95 / 1.14 | 0.92 / 1.02 / 1.40 | 0.90 / 1.10 / 1.57 | 1.427 | +0.44 |
| Beach 84 St | street (0 / 9.6) | 1.023 | 0.98 / 1.02 / 1.05 | 0.96 / 1.02 / 1.09 | 0.88 / 1.02 / 1.79 | 1.121 | +0.10 |

At five of six the onset is -0.01 to +0.10 m from the point's ground, so the point's ground is right to about 0.1 m. Against the
lowest ground within 5 m it would be 0.16 to 0.42 m off. No point sits in a building.

**Level miss or ground miss? 15 Nov 2024** (Inwood 1.561, Rockaway Inlet 1.585). The model's surface is flat within 5 m (range
0.004 m or less), so a point read and a level read are the same thing.

| sensor | observed level, point ground | same reading, lowest ground in 5 m | TO level | TI level | TI - observed | reading |
|---|---|---|---|---|---|---|
| 102nd St/160th Ave | 1.490 | 1.356 | 1.243 (below the sensor's ground) | 1.501 | +0.01 | right |
| 161st Ave/99th St | 1.522 | 1.341 | 1.461 | 1.559 | +0.04 | right |
| Russell St 1 | 1.540 | 1.456 | 1.464 | 1.561 | +0.02 | right |
| 1st St/104th St | 1.724 | 1.301 | 1.124 (below the sensor's ground) | 1.559 | -0.17 | the observed level is over every gauge |
| Davenport Ct 1 | 1.466 | 1.401 | 1.248 | 1.560 | +0.09 | level miss: the model fills it to the tide, the street did not |
| Beach 84 St | 1.573 | 1.506 | dry | dry | no water | level miss: no path |

So the 5 m read hid TO's misses: it credited TO with 4.8 and 5.9 in at 102nd St and 1st St from water standing lower than the
sensor's own ground (16 to 17 % of the cells within 5 m wet), and it charges TI 3.3 to 7.1 in extra at the three sensors whose level is right.

**Russell St 1, 1 Mar 2025: an outage is unlikely.** It recorded floods starting 27 Feb and 6 Mar (dates only). Inwood peaked
0.078 m over its ground but 0.006 m over its onset: a coin-flip tide, so a true dry reading is plausible. TI's 3.2 in is the tide
(1.296) minus the ground.
**1st St/104th St: the ground is plausible, the reading is not settled.** Its onset (1.390) agrees with 1.397. But ground falls to
1.235 within 2 m, and at that height the reading would be 1.562, the Inwood peak. A position error of 2 m or a bad reading
would both do it; this data cannot tell. Keep it flagged.
**Davenport Ct 1** floods only from a tide of about 1.43, 0.44 m over its ground. Something holds water out that the lidar ground
does not show the model (a low wall, a berm or a drain flap: not checked). TO's lower level came from the lower tide.

| read | TO: wet median miss / over 6 in / wet-dry right | TI |
|---|---|---|
| point | 8.57 in / 4 / 8 | 3.72 in / 2 / 9 |
| water level within 5 m, against the sensor's own ground | 8.57 / 4 / 8 | 3.72 / 2 / 9 |
| median within 2 m | 7.39 / 4 / 8 | 4.89 / 1 / 9 |
| deepest within 5 m (the rule now) | 5.87 / 3 / 10 | 6.26 / 4 / 9 |

**Recommended, for future scores only:** compare water levels. Model level = median max water surface of the open wet cells within
5 m; model depth = that level minus the ground at the sensor point, never below 0; wet = 2 in or more. It is the point read,
but still works if the sensor's own cell is a bump. B1 is read at the point. The TI verdict under A4 stands.

### Davenport Ct 1: why it floods so late (`davenport.py`, `davenport_fetch.mjs`, `davenport.json`, `davenport.png`)

*11 Dec 2026, CPU only, no score, no code change. Sensor timing read for 15 Nov 2024 only; the TI2 dates were not read.*

**It is a bowl behind a low shore rim.** The sensor's ground (0.982 m) is inside a pocket of 8,014 m2 (lowest 0.77 m). In raw 1 m lidar
the lowest overland way from Hawtree Basin crosses the shore edge 49 m west of the sensor at **1.314 m** (-73.83114, 40.65333; not road,
no building). With that gap closed the next ways in are 1.37, 1.41 and 1.43 m. So the number to compare with the onset tide (1.427 m)
is the rim, not the sensor's ground: the gap falls from 0.44 to **0.11 m**.

**The sensor saw it happen.** On 15 Nov it started to flood at 11:14 UTC with Inwood at **1.442 m**, 26 min after the tide passed 1.31 m.
The street peaked at 1.466 m, 42 min after the tide's 1.561 m, as a bowl filled over a rim would.

**The street drains do not let the tide in.** NYC DEP lists 3 catch basins within 26 m (ground 0.82 to 0.99 m) and a 24 in MS4 outfall
(JAM-657) 139 m west, in Hawtree Basin. The tide stood over those grates for more than an hour before the sensor flooded. So a
check valve or tide gate probably holds, or these basins drain elsewhere: inferred. The DEP data has no tide-gate field and no
pipes, and OSM maps no gate, wall or flood barrier here (its nearest fences and gates are at the boat club, over 150 m away).

**The model has the rim.** Model ground 1.314 m, solver grid 1.288 m (2 m averaging lowers it 0.03 m). On 1 Mar (1.292 m) TI kept it dry, as
observed. The Battery run first put 5 cm on the sensor when its tide was at 1.425 m.

**But TI on 15 Nov started with the bowl already full.** The replay began at 00:00 with Inwood at 1.369 m, over the rim, and the start
water fills every low cell joined to the sea. So TI's 1.560 m there is not a test of how the bowl fills, and some of its
0.09 m excess may come from that. The Battery run started at 1.181 m, under the rim. TI2 is clear of this: both gauges stand
at or below 0.32 m when its replays start. No scored number changes.

**Not settled:** the last 0.11 m. A thin wall, curb or fence that bare-earth lidar misses, or the time a low gap takes to fill
the bowl, would each do it. A street photo or a survey of the shore edge would tell.

### Are the inputs right? Second lidar, gauge offset, onset from the map (`inputs.py`, `inputs_png.py`, `inputs.json`, `inputs.png`), 11 Dec 2026

CPU only. No model run, score or event depth was read: observed onsets are the T-0 fits in `triage/onset.csv` (held-out days were dropped
before fitting), on the Inwood scale for Jamaica Bay and Kings Point for City Island. Second ground: NYC's 2017 topobathymetric lidar
(NOAA Digital Coast 9307, NOAA's public S3 bucket, already used by the ponding thread).

**a. Ground at the sensors.** The model's ground is 3DEP `NY_CMPG_2013` at every sensor but four: the three on Snake Rd and Deerfield Rd use
`NY_LongIsland_A24` (2024). The A24 and 2014 Long Island tiles overlap the other boxes but hold no data at their sensors.
14 of 30 sensors differ by more than 2 in, 3 of them scored (102nd St, Ditmars St 2, Church Rd).

| Box | Sensor | Model ground, m | City 2017, m | City minus model, in | Over 2 in |
|---|---|---|---|---|---|
| hamilton | Q - 161st Ave/99th St | 1.329 | 1.370 | +1.6 |  |
| hamilton | Q - 102nd St/160th Ave | 1.256 | 1.319 | +2.5 | **yes** |
| hamilton | Q - 1st St/104th St | 1.397 | 1.356 | -1.6 |  |
| hamilton | Q - Davenport Ct 1 | 0.982 | 1.026 | +1.7 |  |
| hamilton | Q - Davenport Ct 2 | 0.982 | 1.026 | +1.7 |  |
| hamilton | Q - Russell St 1 | 1.214 | 1.229 | +0.6 |  |
| hamilton | Q - Russell St 2 (info) | 1.158 | 1.228 | +2.8 | **yes** |
| hamilton | Q - 164th Dr/104th St (info) | 1.498 | 1.313 | -7.3 | **yes** |
| beach84 | Q - Beach 84 St | 1.023 | 1.041 | +0.7 |  |
| beach84 | Q - Beach 84 St (2) | 0.955 | 0.935 | -0.8 |  |
| beach84 | Q - Beach 90th St/ Rockaway Fwy (info) | 1.294 | 1.328 | +1.3 |  |
| cityisland | BX - Ditmars St/Hunter Ave 2 | 1.377 | 1.431 | +2.1 | **yes** |
| cityisland | BX - Ditmars St/Hunter Ave 1 (info) | 1.535 | 1.673 | +5.4 | **yes** |
| cityisland | BX - Tier St/William Ave (info) | 3.083 | 3.286 | +8.0 | **yes** |
| cityisland | BX - Cross St/Minnieford Ave (info) | 3.844 | 3.921 | +3.0 | **yes** |
| cityisland | BX - Centre St/City Island Ave (info) | 3.840 | 3.936 | +3.8 | **yes** |
| edgemere | Q - Beach 35 St/Beach Channel Dr | 1.212 | 1.234 | +0.9 |  |
| edgemere | Q - Beach Channel Dr/Beach 38th St | 1.411 | 1.438 | +1.1 |  |
| edgemere | Q - Beach 42nd St/Beach Channel Dr (info) | 1.454 | 1.539 | +3.3 | **yes** |
| edgemere | Q - Beach 43rd St (info) | 1.498 | 1.327 | -6.7 | **yes** |
| edgemere | Q - Deerfield Rd/Beach 28th St (info) | 1.823 | 1.894 | +2.8 | **yes** |
| broadchannel | Q - Church Rd/E 6th Rd | 0.859 | 1.009 | +5.9 | **yes** |
| broadchannel | Q - Church Rd/E 7th Rd (info) | 1.204 | 1.375 | +6.7 | **yes** |
| broadchannel | Q - W 16th Rd/Cross Bay Blvd (info) | 1.842 | 1.880 | +1.5 |  |
| broadchannel | Q - W16th Rd/Cross Bay Blvd (info) | 1.458 | 1.502 | +1.7 |  |
| snakerd | Q - Brookville Blvd/ Snake Rd 1 | 0.902 | 0.913 | +0.4 |  |
| snakerd | Q - Brookville Blvd/ Snake Rd 2 (info) | 0.939 | 0.991 | +2.0 |  |
| snakerd | Q - Brookville Blvd/ Snake Rd 3 (info) | 1.000 | 0.913 | -3.4 | **yes** |
| arverne | Q - Beach Chn Dr/ Beach 59th St | 1.193 | 1.206 | +0.5 |  |
| arverne | Q - Beach 66th St/Thursby Ave (info) | 1.294 | 1.329 | +1.4 |  |

The difference is mostly area-wide, not single points: on the streets the city's survey is higher in all 7 boxes.

| Box | City 2017 minus model on the streets, median (middle half), in |
|---|---|
| broadchannel | +3.4 (+2.1 to +4.7) |
| cityisland | +2.9 (+1.6 to +4.2) |
| snakerd | +2.1 (+1.1 to +2.9) |
| edgemere | +1.7 (+0.4 to +3.0) |
| hamilton | +1.3 (+0.2 to +2.4) |
| beach84 | +0.7 (-0.5 to +1.8) |
| arverne | +0.6 (-0.7 to +1.8) |

This does not say which survey is right. Street rebuilding between 2013 and 2017 would also show up here.

**b. One offset per gauge: not supported.** Inwood has 12 usable sensors (Davenport Ct 2 left out: same point as Ct 1). Kings Point has 1, so
nothing can be tested there. With seed 31 the held-out half gets worse. Over all 924 ways to halve the sensors an offset on the ground helps
in 70 % (model lidar) or 50 % (city lidar), a coin toss on the better-fitting ground. Twelve sensors is few, but the
misses are not one shared shift: they run from -1 to +19 in, and the large ones have local causes (rims, part c).

| Inwood offset fitted on | Offset, in | Held-out miss before, in | After, in | Splits it helps, of 924 |
|---|---|---|---|---|
| Ground at the sensor, model lidar | +7.2 | 1.5 | 5.7 | 70% |
| Ground at the sensor, city 2017 | +6.6 | 1.2 | 5.7 | 50% |
| Map onset, model lidar | -2.8 | 7.0 | 7.0 | 7% |

**c. Onset from the map.** The lowest tide at which the sea reaches the sensor over lidar ground, buildings as walls, nothing fitted.

| Sensor | Onset seen, m | Model ground, m | Map onset, m | Seen minus map, in | Same, city 2017, in |
|---|---|---|---|---|---|
| Q - 161st Ave/99th St | 1.368 | 1.329 | 1.329 | +1.5 | -0.1 |
| Q - 102nd St/160th Ave | 1.342 | 1.256 | 1.256 | +3.4 | +0.9 |
| Q - 1st St/104th St | 1.390 | 1.397 | 1.397 | -0.3 | +0.8 |
| Q - Davenport Ct 1 | 1.427 | 0.982 | 1.314 | +4.4 | +3.1 |
| Q - Davenport Ct 2 | 1.411 | 0.982 | 1.314 | +3.8 | +2.5 |
| Q - Russell St 1 | 1.286 | 1.214 | 1.214 | +2.8 | +1.2 |
| Q - Beach 84 St | 1.121 | 1.023 | 1.700 | -22.8 | -15.0 |
| Q - Beach 84 St (2) | 1.077 | 0.955 | 1.700 | -24.5 | -16.7 |
| BX - Ditmars St/Hunter Ave 2 | 1.336 | 1.377 | 1.377 | -1.6 | -6.2 |
| Q - Beach 35 St/Beach Channel Dr | 1.297 | 1.212 | 1.651 | -13.9 | -11.7 |
| Q - Beach Channel Dr/Beach 38th St | 1.379 | 1.411 | 1.651 | -10.7 | -8.5 |
| Q - Church Rd/E 6th Rd | 1.332 | 0.859 | 1.545 | -8.4 | -14.5 |
| Q - Brookville Blvd/ Snake Rd 1 | 1.169 | 0.902 | 0.951 | +8.6 | +9.3 |
| Q - Beach Chn Dr/ Beach 59th St | 1.231 | 1.193 | 1.701 | -18.5 | -17.4 |

- **6 of 13 sensors flood 8 to 25 in before any land path opens** (Ct 2 not counted): both at Beach 84, Beach 35, Beach 38, Beach 59 and
  Church Rd. Both surveys agree. So water gets there some other way. Storm drains are the likely one, not shown here; a gap or culvert
  that lidar misses would do it too.
- At the five Rockaway ones the onset is close to the street itself: -1 to +5 in from the sensor's ground. That is what backing up through
  a drain at the sensor would look like.
- The other 7 flood when the land path opens or later (-2 to +9 in). Snake Rd 1 is the outlier at +9 in, unexplained.
- On the four open Hamilton streets (161st, 102nd, 1st, Russell 1) the median miss is 2.2 in on the model's lidar and 0.9 in on the city's.
  These four were picked after seeing the result, so it is a lead, not a test.
- City Island goes the other way: Ditmars St 2 is 2 in off on the model's lidar and 6 in off on the city's.

Overall the map's median miss is 8.39 in, worse than simply using the sensor's ground (3.35 in), because of those six.

**Window check.** Counting every window edge as open water at its own ground level changed only Church Rd (and Snake Rd 1 by 2 in). Broad Channel
was rerun on a window reaching 1 to 2 km further and its land path stayed at 1.545 m.

**What it means for TI2.** No datum shift is justified. Two input fixes are worth testing before it restarts: the city's 2017 ground at Hamilton, and a drain path
at Beach 84, where a better tide alone cannot flood the street at the right time.

### A6 step 1: can the tide come up the drains? (`drainpath_net.mjs`, `drainpath.py`, `drainpath_png.py`, `drainpath.json`, `drainpath.png`), 11 Dec 2026

CPU only: no model run, score or event depth. Networks are what the app's own builder makes on 5c8d835 with `shoreOutfalls` on, twice: with
estimated inlets (the product today) and with the city's catch basins and outfalls (`?utilities=all`, research). The Beach 84 rebuild matches
the saved project's ground in every cell. **The city publishes no pipes, so every pipe here is FloodSim's estimate. This tests the
model's path, not the real one.** Peaks at Inwood: 1.530 m (14 Nov 2024) and 1.542 m (19 Apr 2026, UTC).

What the city's records say:

| Sensor | Street at sensor, m | Onset seen, m | Nearest city catch basin (id, distance, rim m) | Nearest live city storm outfall |
|---|---|---|---|---|
| Beach 84 St | 1.02 | 1.12 | CB405791, 88 m, 1.70 | ROC-657, 11' X 4' 6", 104 m |
| Beach 84 St (2) | 0.95 | 1.08 | CB405780, 114 m, 1.29 | ROC-657, 11' X 4' 6", 67 m |
| Beach Chn Dr/ Beach 59th St | 1.19 | 1.23 | CB492479, 4 m, 1.17 | ROC-636, DBL 7' X 4', 128 m |
| Beach 35 St/Beach Channel Dr | 1.21 | 1.30 | CB486399, 6 m, 1.14 | ROC-651, DBL 12' 9" X 6', 153 m |
| Beach Channel Dr/Beach 38th St | 1.41 | 1.38 | CB486533, 2 m, 1.18 | ROC-638, 54" DIA, 288 m |
| Church Rd/E 6th Rd | 0.86 | 1.33 | CB407807, 4 m, 0.66 | ROC-705, 15" DIA, 199 m |

What the model builds. The opening tide is the lowest, over all grates on an open tidal outfall, of the highest point on the way: pipe, grate rim,
street. Nothing is fitted. Hand fill is an orifice-law bucket with grate and pipe losses and a level pool, so on the high side.

| Sensor | Drains | Nearest grate (node, distance, rim m) | Its pipes: length, lowest, highest invert m | Ends in | Tide that opens the drain path, m | Seen minus that, in | Ceiling at sensor, 14 Nov / 19 Apr, in | Hand fill, in |
|---|---|---|---|---|---|---|---|---|
| Beach 84 St | estimated | J91, 73 m, 1.21 | 409 m, -2.99, -0.89 | tidal, open, end cell -0.64 m | 1.22 | -3.9 | 20.0 / 20.4 | 16.5 / 15.8 |
| Beach 84 St | city | J119, 88 m, 1.70 | 257 m, -2.46, -0.07 | tidal, open, end cell -1.62 m | 1.62 | -19.7 | 20.0 / 20.4 | 0.0 / 0.0 |
| Beach 84 St (2) | estimated | J91, 36 m, 1.21 | 409 m, -2.99, -0.89 | tidal, open, end cell -0.64 m | 1.22 | -5.7 | 22.6 / 23.1 | 19.2 / 18.4 |
| Beach 84 St (2) | city | J93, 115 m, 1.29 | 257 m, -2.00, -0.44 | tidal, open, end cell -0.64 m | 1.62 | -21.4 | 22.6 / 23.1 | 0.0 / 0.0 |
| Beach Chn Dr/ Beach 59th St | estimated | J148, 3 m, 1.37 | 565 m, -3.43, -0.58 | gated, leaves the area | 1.70 | -18.5 | 13.3 / 13.8 | 0.0 / 0.0 |
| Beach Chn Dr/ Beach 59th St | city | J171, 4 m, 1.17 | 565 m, -3.98, -0.78 | gated, leaves the area | 1.79 | -21.9 | 13.3 / 13.8 | 0.0 / 0.0 |
| Beach 35 St/Beach Channel Dr | estimated | J176, 11 m, 1.24 | 354 m, -2.68, -0.91 | tidal, open, end cell 0.09 m | 1.24 | +2.1 | 12.5 / 13.0 | 12.0 / 12.5 |
| Beach 35 St/Beach Channel Dr | city | J225, 7 m, 1.14 | 354 m, -3.26, -1.16 | tidal, open, end cell 0.09 m | 1.24 | +2.1 | 12.5 / 13.0 | 12.5 / 12.7 |
| Beach Channel Dr/Beach 38th St | estimated | J106, 35 m, 1.50 | 296 m, -2.68, -0.62 | tidal, open, end cell 0.09 m | 1.50 | -4.7 | 4.7 / 5.2 | 4.3 / 4.2 |
| Beach Channel Dr/Beach 38th St | city | J119, 3 m, 1.18 | 323 m, -3.26, -0.39 | tidal, open, end cell 0.09 m | 1.41 | -1.3 | 4.7 / 5.2 | 4.7 / 4.9 |
| Church Rd/E 6th Rd | estimated | J40, 4 m, 0.66 | 353 m, -3.82, -1.14 | tidal, open, end cell -0.37 m | 0.86 | +18.6 | 26.4 / 26.9 | 12.4 / 12.3 |
| Church Rd/E 6th Rd | city | J38, 4 m, 0.79 | 195 m, -3.49, -0.74 | tidal, open, end cell -1.62 m | 0.86 | +18.6 | 26.4 / 26.9 | 14.9 / 13.1 |

- **Estimated drains open within 6 in of the real onset at 4 of 5 Rockaway sensors** (both Beach 84, 35th, 38th). That is the count A6 forecast,
  but it is a tide level from a hand check, not a model result. Beach 59th stays shut: its grate, 3 m away, drains to a gated outlet that leaves the area.
- **City records do worse as built: 2 of 5** (35th, 38th). At Beach 84 the city maps no catch basin within 88 m of either sensor and the
  nearest grates on an open outfall reach the sensors only over 1.62 m, so the path closes. The estimated path there hangs on one grate (J91) the app places itself, with no city basin behind it.
- **Grates do not limit Beach 35th and 38th**: the hand fill ends within 1 in of the ceiling. At Beach 84 the one grate costs 3 to 5 in.
- **Church Rd fails the other way.** Its drain opens at 0.86 m, 19 in below the real onset. In the 30 days around 15 Nov 2024, 30 of 61 high
  tides at Inwood passed 0.86 m and 5 passed the real onset. An open drain would flood that street about every other tide. The real
  drain is probably gated or blocked, or runs elsewhere. Davenport Ct showed the same sign.
- At Edgemere the open outfall's end cell is at 0.09 m, above low water (-0.80 and -0.97 m): it feels the tide only above that, which is enough for a flood tide.

**The builder can barely use the city's outfalls.** Of 23 city storm (MS4) outfalls in the four boxes it can use 2. It wants a street node within 50 m
(16 miss that; the farthest is 240 m) and land-cover water within 30 m (11 miss that). All 23 have lidar ground at or under 0.2 m within 30 m, so
lidar would fix the water half; the street distance is the bigger block. It also takes outfalls it should not: two the city lists as abandoned (ROC-655X at Beach 84, ROC-668X at Church Rd, where
it carries the sensor's drain) and private 4 to 6 in pipes at Edgemere. No code was changed.

**Licence.** Neither city dataset (2w2g-fk3i, 8rjn-kpsh) carries a licence in its record. NYC's Open Data FAQ, read 11 Dec 2026, says "There are no
restrictions on the use of Open Data." It does not name commercial use. The general NYC.gov terms reserve rights in NYC.gov content
and do not mention the data portal; the Open Data Law text could not be opened. So it looks usable, but `commercial` stays `null` until that is decided.
The estimated drains need none of it.

### A6 step 2: model ground against city ground at the open-path sensors: NOT KEPT

| Open-path sensor | Half | Miss, model ground, in | Miss, city ground, in |
|---|---|---|---|
| Ditmars St/Hunter Ave 2 | held back | 1.6 | 6.2 |
| 102nd St/160th Ave | first | 3.4 | 0.9 |
| 161st Ave/99th St | first | 1.5 | 0.1 |
| 1st St/104th St | held back | 0.3 | 0.8 |
| Brookville Blvd/ Snake Rd 1 | first | 8.6 | 9.3 |
| Davenport Ct 1 | held back | 4.4 | 3.1 |
| Russell St 1 | held back | 2.8 | 1.2 |

Held-back half: 2.22 in with model ground, 2.15 in with city ground, a gain of 0.1 in. The rule needs 1 in. **Seven sensors is too few to decide either way:**
of the 35 ways to hold back four, 49% pass, and the city's ground is better at 4 of 7. Four of five Hamilton sensors gain; City Island loses 4.6 in. Ground stays as it
is, with its 2 to 3 in spread carried as stated uncertainty.

### Which second box: Edgemere

Edgemere has two drain-flooded DEV sensors against Arverne's one, its drain path is open on both kinds of network, and neither needs a builder change.
Arverne's is shut on both, so a run there would only show a dry street. Use the estimated drains in the retest. Before any claim, add a
check that open drains do not flood streets that stay dry: Church Rd would fail it today.

### A6 step 3: the tidal sandbox on 5c8d835

`run.mjs --check` and `surge.mjs --check` pass every check, M0 to M2 (mapped outfalls) included. `risefall.mjs` has no pass rule of its own: after the tide
drops below the bed its edge cells keep a 1.0 to 1.1 cm film and nothing grows over the next 2.5 h, as A6 states.

## Snake Rd and Church Rd: why they flood late (`streets.py`, `streets.json`, `streets.png`), 11 Dec 2026

CPU only, DEV floods only, no score, no code change. City outfalls read from NYC Open Data 8rjn-kpsh, map features from OSM.

**Snake Rd 1**
1. No rim, berm or tide gate in either survey: the land path crosses open marsh at 0.4 to 0.5 m and its highest point (0.93 to 0.95 m) is the road's own shoulder, 24 to 36 m away.
2. The ground agrees: 0.902 m (model, USGS 2024), 0.913 m (city 2017), 0.953 m (2013). At most 2 in apart, so not the 9 in.
3. The water is what differs: over 56 tide floods the street peaks 9.7 in below the Inwood gauge (middle half 9.0 to 10.8) and 37 min after it. Snake Rd 3, 640 m north, shows the same: 9.5 in and 32 min over 22 floods.
4. The map assumes the bay's level arrives at once. Here it is lost on the way, across the marsh or up the creek; there is no gauge at the marsh to split the two. A hand estimate needs a marsh roughness near 0.2 to lose it all on the marsh, against 0.07 to 0.10 in the app, so the model will probably flood this road too high.
5. OSM maps one culvert, under Rockaway Blvd 370 m away; it feeds only the marsh west of the road. The city lists three highway outfalls there (21 to 33 in, to Thurston Basin) and no gate, but neither source promises to list gates.

**Church Rd**
1. The street sits beside a 5 to 6 ha marsh shut in by Cross Bay Blvd and the railway. Overland the bay reaches that marsh only at 1.55 m (model ground) or 1.70 m (city ground).
2. The city lists a culvert into it under Cross Bay Blvd (ROC-829, type CLVT, with its inlet ROC-829A, about 210 m north-west; no size given). That is the only mapped way in below those levels.
3. The outfall at the end of East 6th Rd (ROC-668X, 12 in) is listed abandoned. The nearest live ones (ROC-702 and 705, 18 and 15 in) empty into the marsh, not the bay. The city publishes no pipes, so which one serves this street is not known.
4. Over 8 tide floods the street starts at a tide of 1.33 m, peaks 15 in below the tide and 34 min late, and drains once the tide is back at street level (0.84 m against 0.86 m). With the city's ground, 6 in higher here, the gap is about 9 in. That fits drains ending in a marsh filled slowly through the culvert. No record shows a gate, and none rules one out.
5. So the modelled drain is wrong by where it ends (open bay), not by its grate: it should end in the marsh, behind a culvert of unknown size. Until then Church Rd stays out of any drain verdict. It is not in the TD probe.
