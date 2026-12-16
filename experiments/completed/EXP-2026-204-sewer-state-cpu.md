# EXP-2026-204: a full sewer at the too-dry sensors, on the CPU dip replay  (short proposal, T0-T3)

Model / component: FloodSim, pipes and downstream state (shared drain settings)   Owner (thread): Improve street ponding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate: inputs only (pipe sizes, outfall head), no source edit   Flood type: Street ponding

1. **Question.** EXP-201 to 203 show surface water cannot reach Bell's and Wallabout's sensors (listed points 15-17 in above
   the nearest low) while the drains take water, but can with drains off. Was the real sewer full or backing up (H4)? Our
   synthetic pipes start empty and are sized for a 10-yr design storm. Kills H4 at a site if even a held-full network
   leaves the sensor cell more than 6 in short.
2. **Prediction** (Oct storm, real basins x1, sensor-cell peak, in; EXP-201 real in brackets). Arm P (every synthetic pipe
   diameter x0.5): Bell [dry] 0-6, Wallabout [dry] 0-4, Linden [5.5] 5.5-8. Arm O (every outfall in the window held at a
   fixed head 0.5 m below the street at that outfall, a trunk already near full): Bell 4-14, Wallabout 2-15, Linden 6-11.
   Books close < 0.3 %; backflow through grates appears in the grate books (backVol) in arm O.
3. **Test.** T3, the EXP-201/202 replay, real basins, 6 runs: {Bell, Wallabout, Linden} x {P, O}, DEV storm 30 Oct 2025.
   Before launch, the device confirms both arms build without editing FloodSim source (SWMM INP pipe sizes; outfall
   FIXED stage), and probes 10 min that books close and heads are as set. Otherwise it stops and reports.
4. **Pass line.** H4 earns a full proposal (GPU, 2-3 sites, and a measured-or-stated sewer state) if one arm brings BOTH
   Bell and Wallabout within 4 in of their sensors (11.1, 18.1) while Linden stays <= 8.0 in. Dropped at a site if neither
   arm gets it within 6 in. Anything between is reported as partial, with no follow-up without a new proposal.
5. **Cost.** ~3.5-5 h CPU on THE-COW (6 runs at once), 0 GPU; needs exp.py approval (CPU > 1 h). Cheaper option: none
   that shows backflow at the sensor; EXP-203 already took the static route.

## Result (append only, never edit the lines above)

### Note before any run (12 Dec 2026, ~08:30Z): the replay must first get pipes
Prep found the EXP-201 replay has no pipes (free-inflow grates), so arms P and O cannot act there. Before any arm runs:
step 0 (T2, short CPU, no approval needed) builds a pipe-coupled CPU replay as a diag script, with no FloodSim source edit:
src/swmm.js + Coupler on each run's own network.inp, plus a shim giving the CPU solver readInlets/setInletRates.
Its check, fixed now: on the ASSUMED network it must reproduce the GPU run's sensor-cell peak within 1.5 in and the
surcharge of J103 at Bell (max head within 0.1 m, surcharged >= 1,000 s), and Linden within 1.5 in of 12.2. If it fails,
204 stops there and the failure is reported. The pass line above is unchanged; real basins attach to synthetic nodes
by S1's rule.

### Step 0 result (12 Dec 2026, 10:28Z): PASS on all three clauses
Pipe-coupled CPU replay (diag/exp204/exp204-coupled.mjs on THE-COW: src/swmm.js + Coupler + shim, each GPU run's own
network.inp, offline, 0-61,200 s), ASSUMED network. ALL_DONE rc=0 (Linden 9,286 s, Bell 9,436 s wall).

| Check | CPU coupled | GPU | Rule | Verdict |
|---|---|---|---|---|
| Bell sensor-cell peak | 7.14 in | 7.13 in | within 1.5 in | pass |
| Bell J103 max head | 17.996 m | 17.994 m | within 0.1 m | pass |
| Bell J103 surcharged | 2,376 s | 2,366 s | >= 1,000 s | pass |
| Linden sensor-cell peak | 11.94 in | 12.09 in (ref 12.2) | within 1.5 in of 12.2 | pass |

Also seen (not in the rule): Bell J22 17.911 vs 17.905 m (1,010 vs 956 s), J118 17.835 vs 17.826 m (944 vs 884 s);
Bell max-head CPU-GPU over 132 nodes mean +0.001 m, RMSE 0.018 m, worst 0.092 m. Linden over 114 nodes mean -0.064 m,
RMSE 0.37 m, worst 2.77 m at an unidentified node (suspect: culvert links the GPU run had and the replay lacks); nodes
near the sensor (J74, J29, J96) within 3 mm. Surface books close (Bell 5e-12 %, Linden -1.5e-12 %); SWMM continuity
-0.09 % / -0.11 %; no flooding, no backflow. Grate intakes near the sensors run 3-13 % below the GPU's (CPU stops at
61,200 s, GPU ran to ~95,000 s, so totals are not like-for-like).
Reading: the coupled replay reproduces the GPU model at both sites, so arms P and O may run on it once approved.
Caveat: the Linden worst node must be identified before reading any Linden arm far from the sensor.

### Build notes after step 0 (12 Dec 2026, ~11:30Z; device commits e4f72b5, 57d1307, 5bcda87)
- Linden's 2.77 m node gap is O73 (outfall, west edge, 317 m from the sensor): the GPU run applied the observed Kings
  Point (8516945) tide peak 1.639 m at its outfalls; the replay has no tide. Same branch explains J26, J70, J25. Nodes
  near the sensor agree within 3 mm. The replay gets the observed tide stage at the outfalls before any Linden node far
  from the sensor is read.
- Real-basin arm: DEP basins laid onto each run's own network.json (rebuilding the synthetic network in code moved
  inverts by up to 0.22 m, so it was not used). Each basin joins the nearest pipe within 30 m. Bell 105 attached / 10
  dropped, Wallabout 146 / 4, Linden 82 / 2. Run nodes kept with inverts within 1 mm (Bell, Wallabout), 95 of 96
  within 3 cm (Linden). Unaccounted basins (neither attached nor dropped): Bell 6, Wallabout 7,
  Linden 10; their fate is not yet traced.
- Bell 10-min probe with real basins: surface books close (-4e-11 %). SWMM continuity reads -20 % at 10 min on the real arm
  (tiny volumes, ~3 m3 stored beyond in-out, cause not traced; the assumed arm was not probed at 10 min); the full
  assumed runs closed at -0.1 %.
  Recheck at full length before reading any arm.

### Follow-ups (12 Dec 2026, device commit de445d5)
- Every DEP basin now has a fate (probe/basin-fates.txt). Bell 121 = 2 off the grid + 10 over 30 m + 105 live + 4
  cleared; Wallabout 157 = 4 + 4 + 146 + 3; Linden 94 = 5 + 2 + 82 + 5. "Cleared" = the basin joined a pipe end that
  the app then makes an outfall (addOutlets edge continuation, or interior outfall O85 at Linden), and outfalls carry
  no grates. This is a property of the app's rule (network-real.js, drainage.js addOutlets), so the replay keeps it.
  Finding for a later drain-settings fix (owner: ponding): a real basin at an outfall-turned end loses its grate.
  Not changed during 204, so the arms stay identical to what the app would build.
- Tide: the replay now applies the run's own Kings Point 8516945 series as outfall stage (O73 at Linden only). O73
  head matches the tide at every 6-min mark; the tide peak 1.639 m at 62,880 s matches the GPU's O73 max head and time.
  The surface tide on 96 edge cells is added next for Linden.
- The -20 % SWMM continuity at 10 min is the replay's start-up (assumed arm -20.2 %, real -19.9 %; tiny volumes, ~all
  roof water); full-length runs closed at -0.1 %.
- Surface tide (device dbd7305, option STIDE): 96 edge cells picked by tidalEdgeCells as the GPU run did, held through
  setStage every 2 s; starting water 0 m3 as in the run. The first 30 min show nothing (tide -0.54 to -0.58 m, below the
  lowest edge ground -0.01 m; crossing at ~2.2 h). A held-level check at 1.0 m holds 74 cells within 0-1 mm median,
  books close 9e-10 %. A 3 h check of the real crossing follows.
- Linden 3 h check, real series (device 6777077): tide crosses the lowest edge ground at 7,800 s; wet edge cells 12 at
  7,920 s rising to 57 of 96 by 3 h (tide 0.466 m); cells below the tide hold it within 0-2 mm median (max 14 mm);
  edge flow reverses at ~8,800 s, 3,242 m3 net in by 3 h; O73 = tide at every 6-min mark; books close 2e-11 %
  (SWMM +2.4 % at 3 h). The replay now carries the GPU run's tide boundary.

### Launch and amendment A1 (12 Dec 2026, ~14:10Z, written before any run reached the storm)
Approved in exp.py by kyle at 13:58:06Z (Kyle card 13:43:41Z; coordinator 07:44:14Z). Six runs started 13:59:21Z
(device commits 577d2f9, f35e12d, ed9336b; log Flood--pluvial-exp204.log). Probes 6 of 6 pass (books ~1e-10 %, pipes
exactly x0.5 in P, outfall heads exactly street - 0.5 m in O; Linden O85 follows the tide in P, fixed in O).
**Design fault in arm O (mine):** a fixed head of "street - 0.5 m" at EACH outfall makes every outfall on a high street an
unlimited water source. At 10 simulated minutes, with almost no rain (32-53 m3), grates already returned 512-1,688 m3
and Bell's sensor cell held 5.0 in. Arm O as written cannot test a full sewer; it would pass for the wrong reason.
A1: arm O is stopped and not scored. It is replaced by arm O' plus a control, before any O' run:
- O': every outfall in the window held at ONE level = (lowest street elevation at any outfall in the window) - 0.5 m,
  i.e. a trunk standing near full at the box's low end, which cannot push water uphill.
- O'-dry: O' with rain set to zero, at all three sites. Any sensor-cell water in O'-dry is supply, not storm, and the
  storm reading becomes O' minus O'-dry at that cell (reported both ways).
Forecast for O' (in, sensor cell): Bell 0-10, Wallabout 0-12, Linden 5.5-9; O'-dry < 0.5 in everywhere.
Pass line unchanged (one arm brings Bell and Wallabout within 4 in, Linden <= 8.0 in). Arm P runs as launched.
A1 outcome (14:15Z, device 5e2ca9e): O' failed its own pre-launch check (no-rain grate return > 5 m3 in 10 min:
Wallabout 113.9, Linden 83.1; Bell 3.8). Wallabout manholes J27-J29 sit below the lowest outfall street, and empty
pipes surge at t=0. O' not launched. Decision: no further O variant until arm P is scored; any new held-head arm
needs its own amendment (level from the lowest manhole/grate street, a ramp, a ~90 min no-rain probe) and is NOT
covered by Kyle's tap (which named 6 runs of P and O). Arm O's partial files moved to diag/exp204/stopped-armO/, unscored.

### Amendment A2 (12 Dec 2026, ~17:10Z): the missing control. Written after Bell P's number, before Wallabout P and Linden P
Arm P changes two things against the EXP-201 reference (pipes added AND halved), so it needs the control arm C: the same
coupled replay, real basins, FULL-size pipes, tide as in P, at all three sites. C uses the 3 runs freed by stopping arm O,
so the run count stays within the 6 Kyle's card named. Forecast for C (sensor cell, in), written now: Bell 0-5,
Wallabout 0-2, Linden 5-6.5. H4 reading: the halving effect at a site = P minus C. The pass line is applied to P as
written, and reported beside P - C; a pass with P - C < 2 in at Bell or Wallabout means the coupled pipes, not the
halving, did the work, and earns no follow-up proposal by itself.
Disclosure: Bell P (9.84 in) was known when A2 was written; Bell's C forecast was made from EXP-201/step 0, not from it.

### Arm P result (12 Dec 2026, 18:43Z; device 3db77f0, ace8f4e, 80f3382). Control C still running
| Site | Sensor | P sensor-cell peak | Miss | Forecast P | M15 | Surcharged nodes | Backflow near sensor (m3) |
|---|---|---|---|---|---|---|---|
| Bell | 11.1 | 9.84 | -1.3 | 0-6 (missed high) | 19.37 | 65 | 212 |
| Wallabout | 18.1 | 5.49 | -12.6 | 0-4 (missed high) | 17.96 | 57 | 101 |
| Linden | 0 (unconfirmed) | 14.61 | +14.6 | 5.5-8 (missed high) | 19.26 | 20 | 18 |
Books close <= 2e-11 %; SWMM continuity -0.02 to -0.03 %, no flooding. Pass line on P: FAIL (Wallabout 12.6 in short,
Linden 14.6 > 8.0). Wallabout's sensor cell wet only ~1 h (4.2 in at 15.5 h, dry by 16.5 h). Linden P includes the
tide boundary (20,181 m3 net in over the edge), so Linden P vs EXP-201 is not like-for-like; C gives the comparison.
Under A2 the reading waits for C (P - C per site). Wallabout is >6 in short under P: H4 as "half-size pipes" is
dropped there regardless of C.

### Result (scored 16 Dec 2026; runs ended 12 Dec 22:18:19Z ALL_DONE rc=0; device a1bf6d5)
| Site | Sensor | P (x0.5) | C (x1) | P - C | Forecast C | Surcharged nodes P / C | Backflow near sensor P / C (m3) |
|---|---|---|---|---|---|---|---|
| Bell | 11.1 | 9.84 | 0.05 | 9.79 | 0-5 (held) | 65 / 0 | 212 / 0 |
| Wallabout | 18.1 | 5.49 | 0.05 | 5.44 | 0-2 (held) | 57 / 2 | 101 / 0 |
| Linden | 0 (unconf.) | 14.61 | 5.84 | 8.77 | 5-6.5 (held) | 20 / 0 | 18 / 0 |
Books close <= 3e-9 m3; SWMM continuity -0.02 to -0.09 %; no SWMM flooding in any run.

**Verdict: FAIL on the pass line** (needs Bell AND Wallabout within 4 in with Linden <= 8.0: Bell is within 1.3 in, but
Wallabout is 12.6 in short and Linden rises to 14.6 in). Under A2 the whole effect is the halving (P - C 5.4-9.8 in at
all three); the coupled full-size pipes with real basins leave Bell and Wallabout dry. H4 as a uniform undersized
sewer is DROPPED as a global fix: it wets the too-dry sites only by flooding the too-deep one. Wallabout drops out of H4
entirely (> 6 in short). What it shows: Bell's sensor answers downstream capacity (backflow 212 m3 within 60 m, sensor
peak 20:19Z), so Bell is pipe-limited in the model when the pipes are small, and it is the only site where a sewer
state fits. No follow-up from 204 by itself (pass line). Arm O unscored (A1 design fault).
Also: the three C forecasts held, and the coupled real-basin replay at Linden (5.84) agrees with EXP-201's free-sink
real arm (5.48), so EXP-201's Linden reading stands with pipes and tide.
