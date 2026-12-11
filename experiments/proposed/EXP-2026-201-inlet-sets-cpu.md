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
