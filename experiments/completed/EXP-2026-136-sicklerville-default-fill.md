# EXP-2026-136: Sicklerville reopened at the default fill on the same build (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner (thread): pin C   Date: 17 Dec 2026
Status: Approved (coordinator 17 Dec 12:31Z, confirmed 12:32Z; cap 1.3 GPU h, one run; EXP-133's one-run line lifted for this
experiment only, its kill cause being known tooling, EXP-135). Approval file via the OS thread.
Champion commit: main (FloodSim, includes PR 129)   Candidate: none   Flood type: river. Region: camden-nj (Sicklerville 01410784, DEV).

1. **Question.** EXP-2026-122/124/125/133's question, unchanged: is Sicklerville's median level error inside band80
   [-0.359, +2.134] m? Inside, with Pennypack (EXP-120, +1.43 m), meets pin C's exit line on 2 in-region DEV gauges.
2. **Prediction (unchanged from EXP-124, written before any level was compared).** Both steps steady, outlet share 0.95-1.05, levels
   within 0.02 m of EXP-122-r2's, frames pass the EXP-123 rule, median e +0.2 to +1.0 m (inside band80 and band50), >= 5 of 7
   readable. Cost ~3,100 s.
3. **Test.** `c8/exp136/exp136.sh`: the EXP-133/135 project build "RT-3 01410784 A peaks rising", NOT rebuilt, the project's own fill
   and settle unchanged, default fill (K 64), checkpoints every 3 min, one commit; idle-host check before the GPU gate (CPU < 25 %
   over 60 s, wait up to 30 min, else stop before the GPU). Check `c6/exp124/check.mjs`; scored once by an independent verifier.
4. **Pass line.** EXP-124 item 4 unchanged. Stopped at its cap -> Sicklerville closed as "no clean test exists", back to the
   coordinator before any more GPU.
5. **Cost and GPU preflight (this build's own timings only).** Set-up ~230 s (EXP-133), K 64 fill 80 s per fill hour on an idle
   host (EXP-135) x 22 h = ~1,760 s, steps ~55 s per step hour (EXP-125) x 20 h = ~1,100 s. Total ~3,100 s = **0.86 GPU h; cap
   1.3 GPU h** (4,680 s, 66 %). Risk: on a loaded host the fill ran 173-295 s/h (EXP-124/125), which would pass the cap: hence the
   idle-host check. Pin after: <= 4.9 of 6 GPU h.

## Result (append only, never edit the lines above)
17 Dec 2026, run FLOOD-CAM-20261217-0004 (THE-COW, FloodSim-c7 b78107d), **3,213 GPU s = 0.89 GPU h of 1.3** (estimate 3,100 s);
idle-host check CPU 3 %; fill 22 h at K 64 in 2,009 s (91 s/h; not settled at the 42 h cap, reported unsettled, as in r2); run
`2026-12-17_083109` filed, outputs `c8/exp136/01410784/` (3ed7802).
check.mjs: all steps steady, set-up ok, books gap 0.00047 %, frames ok (765 readings), no not-scored triggers; step 1 3.511 m3/s in,
outlet 98.1 %, gauge share 0.999; step 2 14.611 m3/s in, outlet 99.8 %, gauge share 0.9988.
**Independent verifier (one-off subagent, fresh code `c8/exp136/score/score136.py`, did not read the repo's scorers): PASS.**
Q2/2 = 3.157 m3/s; 7 direct measurements >= Q2/2, 6 readable (the 14.6115 m3/s one lies 0.019 above the upper model step: no
extrapolation). e = model - observed: +0.213, +0.267, +0.226, +0.121, +0.101, +0.063 m; **median +0.167 m, inside band80
[-0.359, +2.134]; outside band50 [+0.24, +1.22] (just under its low edge), reported only.** Prediction (median +0.2 to +1.0) missed
low by ~0.03 m. Residual table + sidecar `c8/exp136/score/` (DEV, group = site).
Verifier's caveats (none makes the score unsafe): the datum's vertical reference is not named in the files (consistent with NAVD88:
lidar at the gauge 35.70 m inside the observed range; not checked online); model z sits at the bottom of the gauge cells' spread;
the model bed (lidar) near the low-flow water level puts a floor near the observed level; both step flows were picked from these
measurements; 4 of 6 readable points are from August 2011.
**Pin C exit line met on DEV: 2 in-region gauges scored inside band80 (Pennypack +1.43 m, EXP-120; Sicklerville +0.17 m).** The
held-out look (TEST gauges) is Kyle's.
