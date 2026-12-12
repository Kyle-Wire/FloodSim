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
