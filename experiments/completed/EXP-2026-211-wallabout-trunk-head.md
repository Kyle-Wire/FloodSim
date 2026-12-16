# EXP-2026-211: can a combined-sewer trunk backing up from outside the box give Wallabout its 18 in?  (short proposal, T2)

Model / component: downstream sewer state at the box edge (H4-offbox)   Owner (thread): Improve street ponding for the Northeast (cycle 3)   Date: 16 Dec 2026   Status: Proposed (needs coordinator approval: CPU > 1 h)
Champion commit: main ea6fae7   Candidate: inputs only (outlet stage hydrograph), diag script only, no source edit   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** Wallabout St/Throop Ave read 18.1 in on 30 Oct 2025 (a real hydrograph: onset 25 min, drain 64 min;
   neighbours 6-17 in). On FloodNet's datum our model holds 6.7 in (EXP-206); the catchment is inside the box (EXP-208); the
   box has no city outfall, so it drains to free edge outlets; DEP's full-sewer model floods the corner 1 ft+ (EXP-209).
   Static bound (hand, from EXP-206): 18.1 in on the datum = water at the 15 m low + 0.69 m (H 9.13 in + 18.11 in). A full
   trunk can only put it there if its head at the dip manholes reaches about low + 0.69 m. This test asks whether a trunk
   head that rises and falls with the storm, imposed at the box's outlets, gives (a) the peak AND (b) the sensor's shape,
   for a head no higher than that bound. Kills H4-offbox at Wallabout if the shape fails at every level (then the water is
   rain volume or timing, H6), or if only a head above the street at the box's outlets works.
2. **Prediction (before any run).** Coupled CPU replay (EXP-204's exp204-coupled.mjs), real basins, full-size pipes, 30 Oct 2025.
   Outlet stage hydrograph at every off-site outlet: = its invert until rain onset, rises linearly to L at the end of the
   peak rain hour + 30 min, holds 30 min, falls linearly to its invert over 2 h; never above the outlet's own street.
   L = dip low + a. Sensor read on FloodNet's datum (max depth at the 15 m low - H), in; trace onset and drain time, min.
   - a = 0.35 m: 4-9 in. a = 0.70 m: 14-22 in, drain time 90-180 min (slower than 64: the trunk recession, not the rain,
     sets the fall). a = 1.00 m: 22-34 in.
   - Control N (a = 0.70, no rain on ground or roofs): 10-18 in, so backflow alone carries most of it.
   - Linden (sensor 0 in) with its own a = 0.70: rises >= 6 in above its real-basin replay (5.5 in): the rule is not one
     that can be applied blind across boxes (reported, not scored).
3. **Test.** T2, THE-COW CPU, DEV storm 2025-10-30 only. Real basins from the EXP-210-verified build (if EXP-210 fails its
   pass line, this waits). 5 runs at once: Wallabout a = 0.35 / 0.70 / 1.00, N, and Linden a = 0.70. Diag change only:
   `TRUNK=a` in exp204-coupled.mjs sets the hydrograph above through the coupler's outfall stage (the tide path, setStage
   every 2 s). Step 0 (10 min, before the 5 runs): the stage at each outlet matches the hydrograph within 1 cm, books close
   < 0.3 %, and no manhole surges at t = 0 (EXP-204 A1's fault).
4. **Pass line (fixed now).** H4-offbox EXPLAINS Wallabout if an arm with a <= 0.70 m gives the datum reading within
   max(4 in, 25 %) of 18.1 in AND a drain time within a factor 2 of 64 min AND no outlet street floods. DROPPED as the
   lead if no a <= 1.00 m meets the peak, or every arm that meets the peak misses the drain time by more than a factor 2.
   Either way the head needed (a) is reported beside DEP's map; it is never tuned to the sensor.
5. **Cost.** ~2-3 h CPU wall on THE-COW (5 replays at once; EXP-204 ran 6 in 8.3 h with tide, this has no tide), 0 GPU.
   Cheaper test considered: the static bound in line 1 (done, hand); it cannot test the shape.

## Amendment A1 (16 Dec 2026 ~03:25Z, after EXP-210's build facts, before any EXP-211 run)
EXP-210 facts: Wallabout dip low 3.116 m (so L = 3.466 / 3.816 / 4.116 m for a = 0.35 / 0.70 / 1.00); 21 off-site edge
outlets, streets 3.494-6.904 m; four dip manholes (J18 3.015, J27 3.103, J28 3.148, J26 3.15 m street) lie below every
outlet street. Implementation, fixed now: the coupler's stage path reaches only toStream / tideGate outfalls, so the diag
script marks all 21 off-site outlets toStream (two-way: a trunk backup can push water back in, which a flap gate would
forbid) and feeds their stage from the hydrograph, each capped at its own street. Below its invert an outlet is free as
before. Control N and Linden as written. Step 0 adds: with a = 0 (L = dip low, below every outlet street) the run equals
the free-outlet real-basin replay within 0.5 in at the sensor low (marking toStream alone changes nothing). The real-basin
network is the EXP-210-verified one (same basin file as EXP-204 C). Predictions and pass line unchanged.

## Amendment A2 (16 Dec 2026 ~04:00Z, after step 0 probes of 600 s, before any long run; no sensor-time water read)
Step 0 (commit 9dc0e4c, STEP0.txt): (a) stage tracks the hydrograph within 8 mm PASS; (c) no t = 0 surge PASS; surface books
1e-11 % PASS. Three faults in my design, corrected before the runs:
1. **Rain onset.** "First rain" is t = 0 (drizzle), which makes a 15.9 h ramp. Fixed rule, from rain only: the head starts
   rising at the start of the peak rain hour minus 60 min (Wallabout 48,240 s, Linden 49,200 s), peaks at the end of the
   peak hour + 30 min, holds 30 min, falls to invert over 2 h. Runs end at 72,000 s (EXP-204's 61,200 s would cut the fall).
2. **Books.** SWMM does not book water that a set outfall stage pushes into its pipe (compound found the same, EXP-501/502;
   the outfallStub note in src/drainage.js). Books rule now: surface books < 0.3 % (the sensor reading and grate backflow
   are surface quantities); SWMM continuity is reported with the pipe volume stored beyond booked inflow on its own line,
   and is not a pass condition.
3. **Check (d).** a = 0 is not "toStream only": L = dip low 3.116 m is up to ~4 m above most outlet inverts. (d) is
   replaced by a sixth full run S: outlets marked toStream with the stage held at each outlet's invert all run; it must equal
   the free-outlet real-basin replay within 0.5 in at the low, or the arms are not read.
Cost now ~4-5 h CPU wall for 6 runs at once (was 2-3 h), 0 GPU; coordinator told. Predictions and pass line unchanged.

## Result (append only, never edit the lines above)
### Result (16 Dec 2026, ~10:05Z; THE-COW pond3 f4f4e7c, outputs ae4e6ba/54f6e65 in `benchmarks/pluvial/diag/exp211/`)
7 runs, ALL_DONE rc 0 at 09:47Z, ~42.7 CPU h, 0 GPU; exp.py recorded approval (relayed coordinator) and finish. All values
modelled. Script check: L = dip low 3.116 m + a (metres; exp211-coupled.mjs line 120), capped at each outlet's street (5 of
21 outlets capped at a = 1.00). Charts: device `exp211-low-traces.png`; mine `figures/17-exp211-trunk-head.png` (model
against the FloodNet trace, `diag/exp211/floodnet-wallabout-2025-10-30.json`).

| arm | reading on datum, in (sensor 18.1) | peak, h | drain at 10 mm, min (sensor 64) | grate backflow, m3 |
|---|---|---|---|---|
| free / S (stage at invert) | 0.00 / 0.00 | - | - | 0 |
| a = 0.35 | 8.82 | 16.35 | 19 | 578 |
| a = 0.70 | 13.39 | 16.38 | 34 | 3,229 |
| a = 1.00 | 21.08 | 16.60 | 48 | 6,463 |
| a = 0.70, no rain | 13.35 | 16.42 | 29 | 3,522 |
| Linden a = 0.70 (sensor 0) | 19.81 | 16.75 | not drained | 1,673 |

Books: surface closes to <= 1.5e-9 m3 in every run; SWMM continuity -0.07 to +0.03 %, unbooked stage fill <= 11 m3
(reported, not scored, A2). Gate S vs free 0.00 in (<= 0.5): arms read. No outlet street floods (flood_m3 0 everywhere;
J110/J114 +3-13 mm are their street caps).

**Pass line. H4-offbox does NOT EXPLAIN Wallabout as written:** at a <= 0.70 m the best is 13.4 in, 4.7 in short of 18.1
(allowance max(4 in, 25 %) = 4.5 in). **Not DROPPED either:** a = 1.00 meets the peak (21.1 in, +3.0) with a drain time of
48 min (within a factor 2 of 64). Head needed by interpolation: about dip low + 0.88 m (~4.0 m), at or above the street at
the box's lowest outlets: a trunk surcharged to the street along the box's south edge.
**Forecast:** a = 0.35 held (8.8 in 4-9). a = 0.70 MISSED low (13.4, said 14-22) and its drain time MISSED (34 min, said
90-180: the trunk recession is fast here). a = 1.00 MISSED low (21.1, said 22-34). No-rain control held (13.4 in 10-18):
at a = 0.70 the trunk sets the whole peak (rain adds 0.04 in). Linden held (rises to 19.8 in on the datum where the sensor
read 0): a trunk head cannot be applied blind.
**Post hoc (not a test; the timing was fixed by me in A2, not by data):** the sensor's flood starts at 15.01 h, the same
minute the model's low first wets in every trunk arm, and peaks at 15.4 h, the end of the peak rain hour. In the model the
rain-hour bump is only 4-6 in and exists only when the trunk is partly up; the trunk-made peak comes an hour later. So the
measured water arrives WITH the rain burst. If a full sewer is the cause, it is one that fills within minutes of the burst
(local capacity: a choke or regulator just downstream), not a slow trunk from a far sewershed.
**What was learned.** (1) With real basins and free outlets Wallabout reads 0: our drains empty the dip far faster than the
real ones. (2) A backed-up sewer can supply the missing depth, but needs ~0.9 m of head above the dip, near street level
at the box edge, and must come with the rain. (3) The same rule floods dry Linden, so any fix must be site evidence, not a
global setting. Next most informative step: find a measurement of the sewer state that night. NYC Open Data 9pyh-i7a4
"CSO Discharge Monitoring" and the Citywide Outfalls give the CSO outfall and regulator that Wallabout drains to; whether
it overflowed on 30 Oct 2025, and when, is an independent check of "full sewer within minutes" (T0, cloud).
