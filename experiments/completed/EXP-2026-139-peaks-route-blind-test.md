# EXP-2026-139: Flood-peaks blind test on the 5 nearby held-out gauges (T1 screen + T3 timing + T4 scored runs; TEST; Kyle)

Model / component: river level range   Owner: pin C thread ("Blind-test Philadelphia river flooding")   Date: 17 Dec 2026
Status: Done (18 Dec 2026): NO CLEAN TEST EXISTS (1 of 2 scored); Manasquan INSIDE band80 (+0.202 m); Red Clay not scored, kept unspent (Kyle card 04:30Z). This rule was pushed before any gauge was screened, built or run. Kyle asked for it at 20:39Z ("yeah get started on step 1").
Champion commit: FloodSim branch claude/project-thread-mls5pz (app as EXP-136/138). Flood type: river. Bucket: TEST (unspent).
Region: validation domain vd-river-ne (the nearby gauges Kyle chose at EXP-137 A2). The in-region gauges were all used up by
EXP-137 and EXP-138 with no clean test.

1. **Question.** Does the river level range the reports carry (DEV pass: Pennypack +1.43 m, Sicklerville +0.17 m, both inside
   band80) hold on gauges the model has never seen? The method is the one that scored Pennypack in EXP-120: EXP-2026-118's
   annual-peak route. Earlier screens never tried it on held-out gauges.
2. **Gauges (all five that failed EXP-137 A2 screen (b) only on "fewer than 3 direct measurements at or above Q2/2").**
   Mantua Creek at Pitman 01475001, Pequannock River at Green Pond Junction 01382385, Rockaway River at Dover 01379845, Red Clay
   Creek at Stanton 01480015, Manasquan River at Allenwood 01408029. No other gauge is added after a result is seen.
3. **Method (frozen; nothing tuned on these gauges).**
   - Stage 1 (CPU): `benchmarks/cycles/c8/exp139/peaks139.mjs`. This is EXP-118's `peakref.mjs` copied; only the gauge list,
     the input file and the output names change. It counts USGS annual peaks since water year 1990 with no qualifier on flow or
     stage, with a stage, at 0.5-2 x Q2. If peaks plus direct points at or above Q2/2 number at least 3, the gauge goes on to
     screen (c) structures and screen (d) P1, exactly as EXP-117. Every qualifier drops a peak: there is no EXP-137 A5
     regulation waiver here. As in EXP-118, the scatter rule is not applied to peaks.
   - Stage 2 (CPU): the EXP-120 Pennypack build. That is RT-3 configuration A (`rt3/build.mjs` planSite + projectFor,
     unchanged) with `RT_PEAKREF=c8/exp139/peaks-139.json`, the default box and step settings (no RT_BACKWATER_DS,
     RT_STEP_ORDER or RT_RISE_FILL_MIN), 3 log-spaced steps over the high-flow set, and dx 2 m. The plan must pass P1's fault
     check and edgeCheck again. A gauge that fails any stage is recorded as "no clean test exists" there. Measured levels are
     never printed or compared before scoring.
   - Stage 3 (GPU, timing): per built site, an idle-host check, then K 64 with fillTrace=1, set-up plus 2 fill hours, stopped
     with no steps run and no level read (as EXP-138's `time137.sh`). Cap 0.3 GPU h per site, 1.0 GPU h in all.
   - Stage 4 (GPU, scored): one run per site, sized only from that site's own stage 3 timing (cap = 1.5 x the estimate). Kyle
     gets the total on a request and types his go before any scored run starts. The checks are `c6/exp124/check.mjs` and the
     EXP-123 frames rule, both unchanged; a not-scored trigger means no level is read for that site. Scoring is done once, by
     an independent verifier using fresh code, in the EXP-120 form (median e = model minus measured over the readable points,
     peaks and direct points reported apart).
4. **Pass line (fixed now).** Per site: median e inside the EXP-124 item 4 band80 [-0.359, +2.134] m with at least 3 readable
   points. Exam outcomes:
   - **PASS:** at least 2 sites scored, and at least 2/3 of the scored sites (rounded up) are inside band80.
   - **FAIL:** at least 2 sites scored, and fewer than that share are inside band80.
   - **No clean test exists:** fewer than 2 sites scored.
   The result is labelled "TEST, nearby out-of-region gauges, annual-peak reference". It is not a channel-range validation.
5. **Prediction (written first).** Stage 1: 1 to 3 of the 5 have at least 3 high-flow points and pass (c) and (d). (c)
   removed 4 of 13 in A2, and small New Jersey streams often have qualified peaks. The model reads high, as at Pennypack, from
   the bed deficit, with median e between +0.2 and +1.6 m. If 2 or more sites score, PASS is the expected outcome.
6. **Cost.** Stages 1-2: CPU, minutes, run on THE-COW (OSM extracts and the USGS key are there). Stage 3: at most 1.0 GPU h.
   Stage 4: from stage 3 only, Kyle's call. The pin GPU budget is about 5.6 of 6 GPU h used, so stage 4 needs Kyle to set a cap
   above the pin budget.
7. **Not in this experiment (step 2, noted for after the 15 Jan review).** A Schuylkill test that adds up the flow across both
   channels at Fairmount Dam (the gauge pool and the Water Works channel). This is a new reading rule, so it is a
   CHANGE-REQUESTS row, not a waiver here.

## Amendments (each written before the step it changes)

**A1 (17 Dec 2026 ~20:55Z, after stage 1, before any plan with peaks; no level seen or compared).** Stage 1 (run
FLOOD-PHL-20261217-0018, d98c575) gave: Mantua and Rockaway fail (c) (dams/culverts by the gauge); Pequannock fails (peaks), with 0
high-flow points; Manasquan passes (c) and fails (d) only because planSite, unchanged, still needs 3 *direct* points at or above
Q2/2 (it has 1); Red Clay is deferred at (c) because THE-COW has no Delaware OSM extract. Pennypack, the DEV site this method copies,
failed (d) in exactly the same way in EXP-118 and went on through EXP-119's peak-stepped plan (RT_PEAKREF in planSite, then
(c) and P1 again). Item 3 left that step out by mistake: "the EXP-120 Pennypack build" already plans with RT_PEAKREF. So stage 1's (d)
for these gauges is the EXP-119 plan, `c8/exp139/peakplan139.mjs` (peakplan.mjs copied; only the gauges, peak file and output names
changed), for Manasquan and Red Clay. Red Clay's (c) needs the Geofabrik Delaware extract. That is open OSM data (ODbL) of the
kind Kyle allowed for river screens on 12 Dec, and it goes in FLOODSIM_OSM_DIR next to the other state files. Nothing else
changes: no gauge is added, and Mantua, Rockaway and Pequannock stay "no clean test exists".

A1 note (20:50Z, tool fix, no rule change): run -0019 stopped before planning (peakplan139 read screen.mjs's DEV-only list).
Red Clay's (c) deferral in stage 1 was a missing "DE" entry in screen.mjs's state table; the Delaware extract has been on THE-COW
since 11 Dec. peakplan139.mjs now reads the full inventory and adds DE in memory; screen.mjs is unchanged.

**A2 (Kyle card 20:51Z "Also shrink Manasquan's box", written before the re-plan; no level seen).** A1's plans (run -0020, 42d0977):
Red Clay 01480015 passes P1 (15.8 M cells, steps 170.2/88.1/45.6 m3/s, 44.2 h, est 2.58 GPU h) and keeps that plan unchanged.
Manasquan 01408029 fails (d) only on "over 20 M cells" (21.7 M). Manasquan is re-planned with a shorter downstream box using
EXP-121's switch RT_BACKWATER_DS, trying two fixed values from precedent in this order: 3 (the frozen Sicklerville setting,
EXP-121/122/136) and then 0.01 (the 2,000 m minimum, EXP-137 A7). The first value whose plan passes every P1 check is used. No
other value is tried, and no level is read. If both fail, Manasquan is "no clean test exists", and with only Red Clay left the exam
outcome can only be "no clean test exists". `peakplan139.mjs --ds <v>` writes `peakplan-139-ds<v>.json/md`. The label adds
"short downstream box" for Manasquan. GPU: stage 3 timing for both sites (cap 0.3 GPU h each) needs Kyle's typed approval
(exp.py), and stage 4 needs his go on the sized request.

## Result (append only)
Stage 3 timing (cap 0.6, raised to 0.9 GPU h by Kyle's typed message at 22:43Z; no level read):
- Manasquan, run -0022: 1,028 s. Set-up ~142 s; fill hour 1 155 s, hour 2 716 s, with an ~8 min GPU-idle block.
- Red Clay, run -0023: 1,081 s, stopped at its cap in fill hour 2. Set-up ~413 s; hour 1 199 s, then a ~3-4 min block. The NLCD
  request returned 502, so the runner now stops early on "Land cover unavailable".
- Diagnostic, Manasquan, run -0024 (DIAG=1, b8595c8): 910 s. One block of ~9.7 min at the start of the fill, with the renderer's
  main thread busy on one core and the GPU idle. There was no memory pressure (12.6-14.2 GB free, page-ins ~0/s, pagefile 4.5 %),
  and the GPU process was idle. A CPU profile could not attach (the page was blocked). Clean fill: hour 2 105.6 s.
- Reading: one block per run, from a synchronous job in the page (not the solver); the function is not yet found. It is a fixed
  cost of ~10 min per run, not per hour. Timing GPU used: 3,019 s of 3,240.
Stage 4 sizing (rule item 3, each site's own timing; cap = 1.5 x estimate):
- Manasquan: 140 + 600 + 30.8 h x 155 s/h = ~5,520 s (1.53 h), cap 8,280 s (2.30 h).
- Red Clay: 415 + 900 + 44.2 h x 199 s/h = ~10,110 s (2.81 h), cap 15,170 s (4.21 h).
- Both: ~4.3 GPU h expected, 6.5 GPU h at the caps. Runner `c8/exp139/exp139.sh <site>` (exp138.sh copied; no-progress stop
  raised to 1,800 s for the block).

**A3 (Kyle card 02:21Z "Finish from the checkpoint", written before the resume; no level seen).** Manasquan scored run -0025
(8cb3fc8, run 2026-12-17_192805, 3,935 GPU s): check.mjs found no not-scored triggers. Red Clay scored run 2026-12-18-0001 runs at
~300 s per model hour (the fill slowed from 210 to 300 s/h, and the steps run at ~300 s/h), so it is expected to stop at its
15,170 s cap near model hour 33 of 44.2. The runner keeps runs/_checkpoint every 3 min. If it stops at the cap, it is finished
from that checkpoint: `exp139.sh 01480015` with RESUME=1 and CAP=5400 (1.5 GPU h), using c8/exp131/run.mjs's resume path
(EXP-128; cleared by EXP-131 under A1 and EXP-132: resume = unbroken on the same commit and checkout). The run is resumed on the
stopped run's own commit 8cb3fc8 (detached; benchmarks/ restored from the branch tip), not rebuilt, with the same settings. The
resumed and filed run counts as Red Clay's one scored run. A refused checkpoint or a second cap stop means Red Clay is "no clean
test exists" and the exam outcome is "no clean test exists" (only Manasquan scored). Check and scoring are unchanged.

Stage 4 results (17-18 Dec):
- Manasquan 01408029, run -0025 (8cb3fc8, 2026-12-17_192805, 3,935 GPU s): check.mjs found no not-scored triggers.
  **Independent verifier (one-off subagent, fresh code `c8/exp139/score/score139.py`): INSIDE band80.** Median e = **+0.202 m**
  (range +0.107..+0.432; model high at every point). n = 26 readable: 25 peaks (median +0.201) and 1 direct (+0.220). Not inside
  band50 (0.24-1.22). The 1989 DIFFDATUM row was dropped by the filter. The step flows come from these peaks by design, so all are
  readable. Sensitivity with planned step flows: n 25, median +0.202 m.
- Red Clay 01480015, run 2026-12-18-0001 (8cb3fc8, 2026-12-17_230355, 12,335 GPU s; no resume needed): check.mjs **not-scored
  trigger**: step 1 (170.2 m3/s) outlet section passes 94.5 % of the inflow (5 % allowed). Steps 2-3 pass (95.9 %, 103.3 %);
  gauge share ~1.00 at all steps; books -0.013 %; frames ok; side rim wet at 382 cells. **NOT SCORED by item 3: no level read,
  gauge unspent.**
- **Exam outcome under item 4: NO CLEAN TEST EXISTS** (1 site scored, 2 needed). The one held-out result is Manasquan inside
  band80. GPU: 0.84 timing + 1.09 + 3.43 = 5.36 GPU h of 9.0.

Close (Kyle card 04:30Z "Keep it unspent for a rerun"): Red Clay 01480015 stays TEST-unspent for a rerun once the side spill at
high flow is fixed (a wider box at the top step; new work, after the 15 Jan review, CHI CHANGE-REQUESTS). The ~10 min page block
at the start of each run is also noted there.
