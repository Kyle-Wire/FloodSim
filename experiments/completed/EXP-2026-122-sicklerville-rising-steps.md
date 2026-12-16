# EXP-2026-122: Sicklerville with rising steps (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner: Run the Northeast river level probe   Date: 16 Dec 2026   Status: Proposed
Champion: main + a2f857c (osm_local)   Flood type: river   Region: camden-nj (01410784, DEV)
Moves: Gate C/D of camden-nj.flood-river; the second site of the EXP-120 consistency probe.

1. **Question.** Same as EXP-121: is Sicklerville's median level error inside band80 [-0.359, +2.134] m? EXP-121 could not be scored
   because the falling step (14.6 -> 3.5 m³/s) never settled: the flat floodplain was still draining after 300 min.
2. **Prediction (written first, no level seen).** In rising order both steps settle within their holds (drift < 1 mm per 10 min, outlet
   share 0.95-1.05), because the low step needs only the channel and the high step fills the floodplain from the river as the
   EXP-121 fill did. Median e +0.2 to +1.0 m, inside band80 and band50 (unchanged from EXP-120/121).
3. **Test.** EXP-121's box as built (6.92 M cells, `RT_BACKWATER_DS`, 2000 m downstream), the same two flows, run low first:
   fill at 3.5 m³/s (2 holds), hold 300 min; then 14.6 m³/s with a fill of 10 h (EXP-121's top-step fill, which settled) plus a
   300 min hold. About 25 h simulated. Opt-in step order in rt3/build.mjs (off = byte-identical). One 2 m run; P2 rules from tool
   fields first; not-scored triggers as EXP-121 (plus: Revision 4's "level must not rise as flow falls" does not apply to a rising
   run, so it is replaced by "level must rise with flow"). Scored once by an independent verifier (fresh code), linear in ln q between
   the two steps, no extrapolation; residual table + sidecar (DEV, group = site).
4. **Pass line.** As EXP-121: median inside band80 with >= 3 readable direct measurements -> consistent at both northeast-1 probe
   sites (with EXP-120's Pennypack). Outside -> not adopted for camden-nj without a new look. Not settled, or < 3 readable -> no verdict,
   and Sicklerville is dropped from the probe (no fourth try this cycle).
5. **Cost.** EXP-121's measured 2740 s for 20 h simulated on this box -> about 0.95 GPU h for 25 h (0.8-1.3). Cap 2.0. Cheaper test
   considered: longer falling hold (needs a drain-out time we can't size without another run) and a 1-step run (one point, no slope).

## Result (append only, never edit the lines above)

**16 Dec 2026, closed. NOT SCORED -> NO VERDICT; Sicklerville dropped from the probe this cycle (pass line item 4). 1.07 GPU h of 1.5.**
Ran as FloodSim/EXP-2026-122-r2 (exp.py would not re-propose a withdrawn id; 122 was withdrawn at 08:15Z unrun to clear a queue deadlock, re-approved by the coordinator with the same ref), run FLOOD-CAM-20261216-0003 (2026-12-16_050501), outputs `benchmarks/cycles/c5/exp122/01410784/` (a445ce6 on 9tf52h). Opt-in `RT_STEP_ORDER=rising`; unset = byte-identical (`exp122/switchoff.json`). The schedule as written totals 30 h simulated, not the ~25 h stated in item 3 (arithmetic slip in the proposal); the low fill also used its full settle extension (22 h).
- Hydraulics as predicted: both steps steady (outlet 98.1 % and 99.8 %, gauge share 0.999), level rises with flow, books 0.0005 %, no side loss, data OK.
- Trigger: **missing frames.** The largest gap between gauge readings is 540 s against a median of 89 s (rule: at most 3 x median). Three gaps (356, 540, 394 s), all inside the 14.6 m³/s hold and none in a read window (`frames-gaps.json`, diagnostic). The registered rule has no window clause, so the trigger stands. Not changed after the fact; no level was compared.
- The hydraulic part of the prediction (rising steps settle) is a hit. For a later cycle: register a frames rule tied to the read windows before any run, and the rising-step order for flat floodplains.
