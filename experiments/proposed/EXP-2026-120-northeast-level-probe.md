# EXP-2026-120: Does the stated river range hold on two Northeast rivers? (short proposal, T3 GPU probe, coordinator approval)

Model / component: river level range   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7 (app at the RT-3 P3 commit in rt3/RUN.md)   Candidate: none   Flood type: river
Region: philadelphia-pa (Pennypack 01467048) and camden-nj (Great Egg Harbor near Sicklerville 01410784). Both DEV (EXP-116 rule).
Moves: Gate C/D of philadelphia-pa.flood-river and camden-nj.flood-river: the first level read on a river inside northeast-1.

1. **Question.** The adopted range (-0.36..+2.13 m, median +0.54, model high; 23 out-of-region rivers near bankfull) is what reports print
   for unsurveyed rivers. Is it consistent with the model on the region's own rivers? Kills "the range carries to northeast-1 unchanged"
   if either site's median error falls outside band80.
2. **Prediction (written first).** Both runs hold water (outflow within 5 % of inflow at every step) and settle. Per-site median error
   e = model level - observed level: Sicklerville +0.2 to +1.0 m (flat Coastal Plain sand, low banks, model high as usual); Pennypack
   +0.3 to +1.5 m (rocky Piedmont gorge, bed deficit like the PA DEV gauge). Both inside band80; at least one inside band50 [+0.24, +1.22].
3. **Test.** T3 probe, THE-COW GPU through CHI tools/gate2/wait_for_gpu.sh with SPARC_EXP=FloodSim/EXP-2026-120 and Live log
   Flood--river-exp120.log (run id from tools/os/runs.py if present). Per site: P2 dry run (dxSel 4, the plan as filed in c5/screen,
   Pennypack with RT_PEAKREF), then P3 scoring run at 2 m, as rt3/REGISTRATION.md. Not scored if: a step's outflow differs from inflow by
   > 5 % (EXP-114 lesson), the log shows "Land cover unavailable", missing frames or 429s, or the gauge cell is a wall. Score: e at every
   high-flow point (Sicklerville: direct measurements >= Q2/2; Pennypack: direct + the 27 clean peaks, reported separately because peak
   flows are rating-based). Scored once, by an independent verifier subagent after both runs are filed; residual table + sidecar
   (bucket DEV, group = site) beside it.
4. **Pass line.** PASS if both sites are scorable and both medians lie inside band80 [-0.359, +2.134]. One outside -> the range is
   not adopted for that region without a new look; the report keeps the out-of-region label. Fewer than 2 scorable -> no verdict.
   Two sites decide nothing about the region's distribution; this is a consistency probe, not the release test (that needs the TEST set).
5. **Cost.** ~1.4 GPU h estimated (Pennypack 0.26, 0.19-0.41; Sicklerville 1.17, 0.85-1.89) plus P2 dry runs (~0.2 h); cap 2.0 GPU h.
   Over the cap -> stop and report. Cheaper test considered: none left on CPU (EXP-116-119 exhausted the screens).

## Result (append only, never edit the lines above)
