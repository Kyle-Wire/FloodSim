# EXP-2026-201: inlet sets on the CPU dip replay, plus a drains-off bound  (short proposal, T0-T3)

Model / component: FloodSim, drains and inlets   Owner (thread): Improve street ponding under the new standard   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000                    Candidate branch/commit: none (inputs only; corner sets from THE-COW diag/a10/a10_1.py)   Flood type: Street ponding

1. **Question.** Does inlet POSITION explain the too-deep group (H1), and could ANY inlet change explain the too-dry
   group? Kills H1-as-general if corner/real move only Linden; kills inlet/pipe causes at Wallabout or Bell if their
   drains-off run still stays well below the sensor. Carries forward FASTLOOP A11 (written 11 Dec 3:40 PM ET, never run).
2. **Prediction** (October storm, sensor-cell peak in; sensor in brackets). Linden [0, unconfirmed]: assumed ~12.2,
   real ~6 (5-7.5), corner 7-10. Wallabout [18.1]: assumed ~4, real 2-4, corner 2-5, drains off 5-9.
   Bell [11.1]: assumed ~7, real 6-7, corner 5-8, drains off 10-15. Timing: real and corner wet Linden's sensor cell
   >= 15 min later than assumed. Unchanged: rain volume and pool books close within 0.3 %.
3. **Test.** T3, CPU dip-catchment replay (the R1 setup, open rim, 30 Oct 2025, DEV) on THE-COW. 11 runs: assumed,
   corner, real at Linden, Wallabout, Bell; drains off at Wallabout and Bell (Linden's is known: GPU 22.5 in, Aug).
4. **Pass line.** P1: corner earns a 3-site GPU set (separate proposal) if at Linden it removes >= 50 % of the
   assumed-to-real fall AND at neither Wallabout nor Bell moves more than 1 in further from the sensor than assumed.
   If real moves Linden >= 3 in and corner does not, the corner rule goes back for dips. P2: if drains-off at a
   too-dry site stays > 3 in below its sensor, inlets and pipes cannot explain that site: A8 clogging and EXP-202
   (pond intake) are dropped there and its lead moves to inflow (catchment, kerbs, rain). Timing is reported, not gated.
5. **Cost.** ~3 h CPU, 0 GPU (needs exp.py approval: CPU over 1 h on THE-COW). Cheaper option considered: the
   street sandbox (`two-grates.mjs`, `grate-offset.mjs`) already showed position is the lever on a made-up sag;
   it cannot say whether the real dips behave so.

## Result (append only, never edit the lines above)

### Note before any result (11 Dec 2026, ~21:55Z, from the pre-run check; pass lines unchanged)
- Approved by coordinator (exp.py, ref "coordinator relay 2026-12-11T21:37:19Z", CHI-runner ffd0b10). Worktree on main bd3ef87; rebuilt synthetic inlets match each GPU run's inlets.json; offline, no IEM requests.
- Dip depth to spill on the 2 m ground (pool reaching 60 m from the sensor): Linden 11.8 in, Bell 3.4 in, Wallabout 0.5 in.
  At Wallabout the 18.1 in reading needs ~17.6 in standing above the spill level, so P2 is expected to read
  "drains off stays far below the sensor". If so, the reading is that the 2 m ground plus open-rim inflow cannot hold that water
  (terrain, kerbs, inflow, or the sensor datum), not only that inlets are innocent.
- Inlets within 60 m, assumed / corner / real: Linden 3/5/8, Wallabout 3/5/9, Bell 7/10/9. Script diag/exp201/exp201-replay.mjs
  (copy of a11-replay.mjs; output, checkpoint and drains-off changes only; 10-min probes of all 11 arms close books to 0.0000 %).

### Result (12 Dec 2026, 03:21Z ALL_DONE rc=0; scored ~03:50Z)
CPU replay on THE-COW, FloodSim main bd3ef87 (contains c605000), 30 Oct 2025 storm (DEV), open rim, offline. All 11 runs valid;
water books close to < 1e-11 %. Rows: THE-COW `FloodSim-pluvial/benchmarks/pluvial/diag/exp201-rows.json|csv`.
Chart: `benchmarks/pluvial/figures/09-exp201-inlet-sets.png`.

| Sensor-cell peak, in (M15) | assumed | corner | real | drains off | sensor |
|---|---|---|---|---|---|
| Linden | 12.16 (16.8) | 5.78 (10.4) | 5.48 (10.1) | (GPU Aug 22.5) | 0, unconfirmed |
| Wallabout | dry (6.2) | dry (3.6) | dry (3.6) | 15.11 (27.6) | 18.1 |
| Bell | 6.68 (16.2) | dry (9.2) | dry (2.6) | 16.18 (25.7) | 11.1 |

Nearest grate peak fill (1 = orifice-limited), assumed / corner / real: Linden 1 / 1 / 0.16, Wallabout 0.01 / 0.19 / 0.08, Bell 1 / 0.95 / 0.67.

- **P1: FAIL as written.** Linden: corner removes 6.38 of the 6.68 in assumed-to-real fall (96 %, needs >= 50 %): passes.
  Wallabout: corner no further from the sensor than assumed: passes. Bell: corner moves 6.6 in further from the sensor
  (needs <= 1 in): fails. **Why:** the real city basins do exactly the same at Bell (dry). The corner rule tracks the city map
  at all three sites (Linden 5.78 vs 5.48; Wallabout and Bell dry in both). The clause meant to protect the too-dry sites
  punished matching the map. The rule stands: corner does not earn a GPU set from this experiment. Recorded for its own
  next proposal: corner reproduces real-basin results in this replay.
- **P2: inlets and pipes NOT ruled out at either too-dry site.** Bell: drains off reaches 16.2 in, above the 11.1 sensor.
  Wallabout: drains off 15.11 in, 2.99 below 18.1, which does not meet "> 3 in below" (at the line).
- **Timing (reported only):** real positions wet Linden's sensor cell 37 min later than assumed (13:48 vs 13:11Z, over 5 cm);
  corner 4 h 55 min later. As predicted (>= 15 min): positions carry Linden's early wetting.
- **Forecasts:** Linden real ~6 (5-7.5): held (5.48). Corner 7-10: missed low (5.78, better than forecast). Wallabout
  assumed ~4: missed (dry; GPU base Oct gave 4.4, unexplained replay-vs-GPU gap). Bell real 6-7: missed (dry). Drains off
  Wallabout 5-9: missed high (15.1); Bell 10-15: held near top (16.2).

**What was learned.** (1) Positions fix the too-deep site and its early wetting; the corner rule gets there without a city
map, which matters for cities like Philadelphia that have none we can use. (2) With drains in the right places the too-dry
sites dry out: Bell's real grates run 67 % full, so less intake per grate (H2) can make Bell wet; Wallabout's grates run
under 20 % full and its sensor dip holds 0.5 in on the 2 m ground, so intake is not its lever: water is not held at the
sensor cell (H5 ground/grid, or H7 sensor datum). (3) Linden's real grates run 16 % full, so an intake cut need not undo
Linden's gain: the two opposite faults may separate.

**Next most informative step:** EXP-2026-202, intake per real basin x0.5 and x0.25 at the same three sites (CPU).
Wallabout's ground/1 m question goes in a later proposal.

### Correction (12 Dec 2026, ~08:30Z, found in EXP-204 prep; results unchanged, reading narrowed)
The replay has NO pipes: every grate (assumed, corner, real) is a free-inflow sink (inletFlow with pipe head -Infinity);
no SWMM, no network, no outfall. "On the same synthetic pipes" above and in the proposal is wrong. Free inflow was exact at
Linden (GPU pipe head stayed below every grate) but NOT at Bell: in Bell's GPU run (2026-12-10_180829) the nearest nodes
surcharged (J103 0.34 m above the street for 2,366 s; J22 956 s; J118 884 s). So the replay over-drains Bell, and
"with drains in the right places the too-dry sites get drier" holds only for unlimited drains. Linden's result (positions
carry its excess and its early wetting) stands. P2's drains-off bound stands (no drains needs no pipes).
