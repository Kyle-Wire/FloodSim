# EXP-2026-202: intake per real basin x0.5 and x0.25 on the CPU dip replay  (short proposal, T0-T3)

Model / component: FloodSim, inlet intake   Owner (thread): Improve street ponding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87 (NYC real basins on in PR 67)   Candidate: inputs only (per-grate `hyd` opening and weir length scaled; no source edit)   Flood type: Street ponding

1. **Question.** With real basin positions, is each basin taking too much (H2: Xia/Annis fit ~0.5x our intake; lab inflow
   Cd 0.1-0.2 vs our 0.6), and can one cut make Bell wet without undoing Linden? Kills "global intake too high" if
   Bell needs a cut that also pushes Linden up >= 2 in.
2. **Prediction** (Oct storm, sensor-cell peak, in; EXP-201 real arm in brackets). Bell [dry; 11.1 sensor]: x0.5 1-5,
   x0.25 5-11. Linden [5.48; sensor 0]: x0.5 5.5-7, x0.25 7-10. Wallabout [dry; 18.1]: dry at both (grates < 20 % full,
   dip holds 0.5 in). Books close < 0.3 %.
3. **Test.** T3, the EXP-201 replay (diag/exp201/exp201-replay.mjs), real arm, 6 runs: Bell, Linden, Wallabout x {0.5, 0.25}.
   The scale applies to each real grate's opening area AND weir length (`hyd`), so the weir and orifice terms both scale. DEV.
4. **Pass line.** Intake cut survives (and earns a full proposal at 2-3 GPU sites) if at one scale Bell comes within 3 in of
   11.1 AND Linden rises < 2 in over its real arm. It is dropped as a global fix if Bell needs a scale at which Linden rises
   >= 2 in: Bell's fault is then local (clogging, downstream pipe state). Wallabout is reported, not gated.
5. **Cost.** ~3-3.5 h CPU on THE-COW (6 runs at once), 0 GPU; needs exp.py approval (CPU > 1 h). Cheaper option considered:
   arithmetic on EXP-201's fills. It can say Bell's grate would be full at x0.5, but not how deep the pond gets.

## Result (append only, never edit the lines above)
Approved: coordinator relay 2026-12-12T03:43:11Z; recorded in exp.py on Kyle's card 2026-12-12T03:55:26Z. Launched 03:55:47Z.

### Result (12 Dec 2026, ALL_DONE 07:29:59Z rc=0; scored ~07:50Z)
6 CPU runs, all valid (books < 1e-11 %). Rows THE-COW `diag/exp202-rows.json|csv`. Chart `benchmarks/pluvial/figures/10-exp202-intake-cut.png`.
Scale checked on a probe: summed Cw·P and Co·A within 60 m exactly 0.5 / 0.25 of x1; Cw 0.5, Co 0.6 unchanged.

| Sensor-cell peak, in (M15) | real x1 (EXP-201) | x0.5 | x0.25 | sensor |
|---|---|---|---|---|
| Bell | dry (2.6) | dry (5.8) | 4.89 (14.3) | 11.1 |
| Linden | 5.48 (10.1) | 6.47 (11.1) | 9.55 (14.2) | 0, unconfirmed |
| Wallabout | dry (3.6) | dry (3.6) | dry (3.6) | 18.1 |

**Pass line: FAIL.** No scale brings Bell within 3 in of 11.1 (best 4.89 at x0.25), and at x0.25 Linden rises 4.07 in (limit 2).
By the rule, intake per basin is DROPPED as a global fix; Bell's shortfall is local.
**Forecasts:** Linden x0.5 5.5-7 held (6.47), x0.25 7-10 held (9.55); Wallabout dry/dry held; Bell x0.5 1-5 missed (dry),
x0.25 5-11 just missed (4.89).
**What was learned.** Bell's nearest grate is full and orifice-limited for 3,034 s at x0.25, yet the sensor cell peaks only
1.45 in above its spill level: the 2 m ground at Bell's sensor, like Wallabout's (dip holds 0.5 in, M15 flat at 3.6 in
whatever the intake), does not hold the water the sensor saw, while deeper water stands 8-12 m away. The too-dry sites
now point at ground/grid and sensor position (H5, H7), not drains.
**Post hoc, reported only (not a lead):** FloodNet lists both sensors 9.13 in above the local low point. Under A5.3's
low-point reading (M15 minus 9.13), drains-off gives Bell 16.6 vs 11.1 and Wallabout 18.4 vs 18.1. This was seen after
the result, so it is no evidence. It only says what the next proposal must test in advance.
**Next most informative step:** EXP-2026-203, ground at the two too-dry sensors: 1 m vs 2 m ground and the sensor-to-low-point
datum, on the same replay, rules first.

### Correction (12 Dec 2026, ~08:30Z)
Same as EXP-201's correction: the replay's grates are free sinks with no pipes, so the intake cut here limits only the
grate opening, never the pipe. The FAIL stands for "grate opening alone"; it says nothing about pipe capacity or backflow,
which is now EXP-204's question on a pipe-coupled replay.
