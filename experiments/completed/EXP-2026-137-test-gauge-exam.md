# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-137
Model: FloodSim (river, RT-3 rating test)
Feature: the river level range (-0.36..+2.13 m) on the Philadelphia-area held-out (TEST) gauges: pin C's exam
Owner: pin C thread ("Get Philadelphia river flooding to its exam")
Date: 17 Dec 2026
Status: NO CLEAN TEST EXISTS in region (7 gauges) or nearby (A2, 13 gauges), 17 Dec 2026; A3 (Schuylkill, area limit waived) open on Kyle's word. Rule written and pushed before any TEST gauge was screened.

Flood type (FloodSim only): river
Champion commit: FloodSim main (includes PR 129); runs on the commit each stage records (resume and estimates only on that build)
Candidate branch/commit: none (no model change; the method is frozen)
Data buckets used: TEST. Frankford Creek at Philadelphia PA 01467087 (philadelphia-pa) and South Branch Pennsauken Creek at
Cherry Hill NJ 01467081 (camden-nj), both non-tidal, both TEST in c5/inventory/gauges.json (EXP-116 rule). Looks spent at
these gauges: none. DEV evidence behind the method: Pennypack 01467048 (EXP-120, +1.43 m) and Sicklerville 01410784 (EXP-136,
+0.17 m).
Approval: Kyle chose "Two TEST gauges (PA + NJ)" on the exam card, 17 Dec 2026 13:58Z (TEST look and exam are Kyle's;
exp.py --bucket TEST uses that card as its ref). Each GPU stage is sized from its own build's timing and approved before it runs
(coordinator up to ~2 GPU h per run; Kyle accepted the pin going past 6 GPU h, to about 7, on the same card).
Independent verifier: a one-off subagent, fresh code, scores each scored run once after it is filed (as EXP-120/136).
SPARC Live log or card: Flood--<run_id>.log per stage (run ids from tools/os/runs.py new; none by hand).

## 1. Problem

Reports print the river range for unsurveyed rivers (CHI D103, record F9). Pin C's DEV exit line is met (2 in-region DEV
gauges inside band80). Whether the range holds where nobody has looked is the held-out question; it gates the river records of
philadelphia-pa and camden-nj (capability gate D evidence; release gate F stays Kyle's).

## 2. Baseline

The range: -0.36..+2.13 m (band80), median +0.54, model high, from 23 out-of-region rivers near bankfull; band50 +0.24..+1.22.
DEV in region: Pennypack +1.43 m (13 clean annual peaks, in band80, out of band50), Sicklerville +0.167 m (6 of 7 direct
measurements readable, in band80, just under band50). Method as run at Sicklerville: EXP-122 build, EXP-136 run (K 64 fill).

## 3. Diagnosis

Not a fix. Known limits carried in: the model bed is lidar (bed deficit: model high where the lidar sees water, not bed);
step flows are picked from the same measurements that are scored; the top measurement is the upper step flow and lies on or
just past the readable edge; the build reads the highest measured stage to set the domain top (as at every RT-3 site; no
model level is compared with a measurement before the scored run).

## 4. Scientific Research

No new research: RT-2/RT-3 registrations (benchmarks/rating), EXP-116-125 records, EXP-123 frames rule, EXP-135 fill timing.

## 5. Competing Hypotheses

- H1, range holds: both medians inside band80. Falsified by either median outside band80.
- H2, urban channel breaks it: Frankford is a concrete-walled urban channel in parts, unlike every range river; a median above
  +2.13 m (lidar of a lined channel far above its bed) or below -0.36 m (walls the 2 m grid does not hold) would show it.
- H3, small Coastal Plain stream breaks it: Pennsauken drains ~9 mi², low banks, ponds; a median below -0.36 m (model water
  spreads out of a channel the grid under-resolves) would show it.

## 6. Predicted Outcomes (written before any TEST gauge is screened)

- Frankford 01467087: median e +0.3 to +1.5 m. Pennsauken 01467081: median e +0.1 to +1.0 m. Both inside band80; at least
  one inside band50. Confidence both pass: ~55 %. Chance at least one gauge ends "no clean test exists" (screen, plan, or < 3
  readable): ~35 %.
- Unchanged: no code change; DEV results stay as filed.
- Possible surprises: a screen fail (few direct measurements at or above Q2/2 on a flashy urban creek), a box over 20 M cells,
  backwater from the Delaware at Frankford's low end (box cut at 3 D/S as EXP-121).

## 7. Historical Residual Screening

Residual table + sidecar per gauge (bucket TEST, group = site), written by the verifier beside each score; no lead is drawn from
two sites (the gate needs groups).

## 8. Test Plan

Method frozen (no change between stages or between gauges):
- Stage 1, T1 CPU, no solver, no level compared: `c8/exp137/screen137.mjs` = EXP-117's screens (a)-(d) unchanged (it refuses
  to run if c5/screen/screen.mjs's lines differ). Q2 = screenSite's median of the annual peaks. A gauge that fails a screen,
  or is deferred, is "no clean test exists" at that gauge: no build, no GPU. No peaks route (EXP-118) unless Kyle asks.
- Stage 2, CPU: `c8/exp137/build137.mjs --site <id>` = rt3/build.mjs planSite + projectFor, configuration A, 2 m,
  RT_BACKWATER_DS=3, RT_STEP_ORDER=rising, RT_RISE_FILL_MIN=600, 2 steps = lowest and highest direct measurement at or above
  Q2/2 (EXP-121/122); the plan must pass P1's fault expression and edgeCheck again; plan.json filed. A failed plan = "no clean
  test exists" at that gauge.
- Stage 3, GPU timing (T3, no level read): one short run per build, default fill (K 64), set-up + 2 fill hours, stopped there
  (c8/exp135 runner, one arm, fillTrace=1), idle-host check as EXP-136. Gives set-up s and fill s per hour on that build.
- Stage 4, GPU scored run (T4): per gauge one run at the default fill, checkpoints every 3 min, idle-host check, cap = 1.5 x
  the stage 3 estimate and <= 2 GPU h. c6/exp124/check.mjs (steady steps, outlet share, set-up, books) and the EXP-123 frames
  rule; any not-scored trigger = not scored. Then the independent verifier scores it once.
- T5: the verifier is the independent check; no further run.

## 9. Compute Requirements

Expected runtime: stages 1-2 minutes of CPU each (THE-COW, needs USGS and 3DEP network). Stage 3 ~0.1-0.2 GPU h per gauge.
Stage 4 sized from stage 3 only (coordinator rule 17 Dec 08:05Z: no estimate from another build); Kyle's card guessed ~2.5 GPU h
for both gauges in all. GPU: THE-COW through CHI tools/gate2/wait_for_gpu.sh with SPARC_EXP, SPARC_RUN_ID and a Live log.
Memory: a box <= 20 M cells (P1 limit). Dependencies: FloodSim main, CHI tools/os.
Cheaper alternatives considered: none reads a held-out level without the solver; a rating-curve-only score is not a model test.

## 10. Acceptance Criteria (fixed now)

Per gauge (EXP-124 item 4, unchanged): points = direct measurements (USGS field measurements, mid-section/ADCP/current meter,
not rated poor) with q >= Q2/2; readable = q within the two model step flows, level interpolated linear in ln q, no
extrapolation; e = model level - observed level (gauge datum NAVD88, checked by screen (a), + gage height).
- PASS: median e inside band80 [-0.359, +2.134] m with >= 3 readable.
- FAIL: median e outside band80 with >= 3 readable.
- NO CLEAN TEST: screen or plan fail, < 3 readable, a not-scored trigger, or a stop at the cap. Not rerun unless the cause is
  tooling and no level was read, then once, with a new approval.
- Band50 [+0.24, +1.22] reported only.
Exam (both gauges): PASS = both PASS. FAIL = either FAIL: the range is not adopted for that region without a new look and the
report keeps its out-of-region label. One PASS + one NO CLEAN TEST = "passed at one held-out gauge": Kyle's call. Each gauge's
score is read once; the look is then spent (CHI test ledger). The rule does not change after any stage's result.

## 11. Results

(append only)
17 Dec 2026, stage 1 only (run FLOOD-PHL-20261217-0004, THE-COW, CPU ~15 s, no GPU, no level read; Kyle's approval recorded
from his message 14:29Z, cap 2.0 GPU h). `c8/exp137/screen.md` (12e6da1):
- Frankford Creek 01467087: fails screen (a), gauge datum NGVD29 (NAVD88 needed). **No clean test exists at this gauge.**
- S Br Pennsauken Creek 01467081: passes (a) and (b) (Q2 555 cfs), fails screen (c), culverts 237 m and 2,368 m along the
  reach. **No clean test exists at this gauge.**
No build, no timing, no scored run. Exam as written: NO CLEAN TEST at both gauges; the rule is not changed. Next gauges or
a close are Kyle's call (TEST).

## Amendment A1 (17 Dec 2026, 14:45Z; written after stage 1's two fails, before these gauges are screened)

Kyle (card 14:43Z, "Screen the other in-region gauges"): the same stage 1 screen, unchanged, on every other in-region TEST gauge
in c5/inventory/gauges.json: Great Egg Harbor River near Blue Anchor 01410820 (camden-nj), Cooper River at Haddonfield 01467150
(camden-nj), Darby Creek at Eastwick 01475553, Schuylkill River at Philadelphia 01474500 and near 30th Street 01474501
(philadelphia-pa). `screen137.mjs --a1` writes screen-a1.json/md; build137.mjs reads both files. Stages 2-4, the pass line and
the verdicts are unchanged and apply to each gauge that passes; at most two scored runs (the first two passers in this list's
order, at most one per region if both regions have one), within Kyle's ~2.5 GPU h. The exam verdict counts every gauge
screened, and the rule is not changed after this screen. Prediction: Schuylkill gauges fail (a) (area over 400 mi², or
tidal); Darby likely fails (a) (tidal reach); Blue Anchor and Cooper may pass; so PA likely has no clean held-out gauge.

A1 result (run FLOOD-PHL-20261217-0005, CPU ~20 s, no GPU, no level read; `c8/exp137/screen-a1.md`, d99c0e9):
- Blue Anchor 01410820: fails (b), reference scatter 0.335 m (0.15 allowed). Q2 361 cfs.
- Cooper River 01467150: fails (c), dams/weirs just upstream and at 23 m, culvert 331 m, dam 567 m. Q2 862 cfs.
- Darby Creek Eastwick 01475553: fails (b), 0 direct measurements.
- Schuylkill 01474500 / 01474501: fail (a), drainage area 1,893 / 1,890 mi² (5-400).
Prediction for A1: Schuylkill fail (a) right; Darby fails, but at (b) not (a); Blue Anchor and Cooper "may pass" wrong (both fail).

## 12. Decision

**NO CLEAN TEST EXISTS.** All seven in-region TEST gauges stop at the unchanged EXP-117 screen; no build, no GPU, no level
read, 0 GPU h. The rule was not changed after any screen. The TEST gauges are not spent (no model level compared). Pin C ends
with its DEV exit line met (Pennypack +1.43 m, Sicklerville +0.17 m) and no held-out in-region river test available under the
current screens.

## 13. Findings

- Philadelphia-area river gauges are mostly unfit for a clean 1D-box rating test: old datum (Frankford), dams, weirs and
  culverts in the reach (Pennsauken, Cooper), loose gauge records (Blue Anchor), no direct measurements (Darby), or rivers too
  big (Schuylkill). The two DEV passes were the only clean in-region rating sites.
- Remaining routes (each a new rule, Kyle's call): nearby out-of-region TEST gauges (Rancocas Mount Holly, Mantua Pitman,
  Valley Creek, ...); a screen variant that converts NGVD29 with NOAA VDatum or models the culverts (a method change, not this
  exam).

## Amendment A2 (17 Dec 2026, ~14:50Z; written after the in-region NO CLEAN TEST decision, before these gauges are screened)

Kyle (card 14:47Z, "Screen nearby TEST gauges"): the same stage 1 screen, unchanged, on all 13 TEST gauges of the near-region
validation domain vd-river-ne in c5/inventory/gauges.json, nearest first: 01475001 Mantua Pitman, 01467005 Rancocas Mount Holly,
01389765 Molly Ann Brook, 01387905 Ramapo Oakland, 01473169 Valley Creek, 01382385 Pequannock, 01379773 Green Pond Brook,
01379845 Rockaway Dover, 01407705 Shark River, 01472199 W Br Perkiomen, 01480015 Red Clay Stanton, 01408029 Manasquan,
01374901 Cross River. `screen137.mjs --a2` writes screen-a2.json/md. Stages 2-4, the pass line and the per-gauge verdicts are
unchanged. At most two scored runs: the two nearest passers, within Kyle's ~2.5 GPU h. The result is labelled HELD-OUT, NEAR
REGION (not in-region): it tests whether the range transfers to unseen rivers next to northeast-1, and does not change the
in-region decision above. Prediction: 3-6 of 13 pass the screen (the DEV screen passed 2 of 22); the two scored medians inside
band80 (confidence ~55 %).

A2 result (run FLOOD-PHL-20261217-0006, CPU ~1 min, no GPU, no level read; `c8/exp137/screen-a2.md`, 583a1c2): **0 of 13 pass.**
(a) 4: Rancocas altitude accuracy 5 ft; Molly Ann 3.89 mi²; Valley Creek and W Br Perkiomen datum NGVD29. (b) 5, all "fewer than
3 direct measurements at or above Q2/2": Mantua 1, Pequannock 0, Rockaway 1, Red Clay 2, Manasquan 1. (c) 4: Ramapo dam 701 m +
weir; Green Pond Brook dam ~1,950 m; Shark River tributary 77 m above; Cross River dam + culvert 9 m. Prediction (3-6 pass) wrong.
**A2: NO CLEAN TEST EXISTS near the region either. 20 of 20 TEST gauges stop at the screen; 0 GPU h; all TEST gauges unspent.**
The 5 (b) fails are the only ones the EXP-118 counted-peaks route (Pennypack's DEV method, rating-based flows) could reopen; that
is a new rule, Kyle's call.

**Kyle (card 17 Dec 14:56Z): "Close pin C".** The peaks route is not taken. Pin C closed: DEV exit met (Pennypack +1.43 m, Sicklerville +0.17 m), no clean held-out test exists at any of 20 TEST gauges (in region and near), river frozen at this state until 28 Jan 2027.

## Amendment A3 (17 Dec 2026, ~16:05Z; Kyle 15:54Z: "it should work for the Schuylkill ... might as well"; written before the screen)

A blind test on the Schuylkill. Gauges 01474500 (at Philadelphia, above Fairmount Dam) and 01474501 (near 30th Street), both
TEST and unspent; they failed only screen (a)'s 5-400 mi² drainage-area limit (1,893 / 1,890 mi²) and never met (b)-(d).
`screen137.mjs --a3`: ONLY the area limit is waived (the screen reads the area as 400 for that one check; the true area is
recorded and the build uses it). (a)'s datum, accuracy and tidal checks, (b), (c) and (d) are unchanged. Expected: 01474501
fails (a) as tidal; 01474500 likely fails (c) on Fairmount Dam just below the gauge. A further waiver (for example the dam as the
pool's control, kept as lidar ground) would be a new amendment on Kyle's word, written before any build. If a gauge passes,
stages 2-4 run unchanged; a box over 20 M cells at 2 m comes back to Kyle with its size before any GPU. Pass line unchanged.
The result is labelled "TEST, area limit waived". Prediction: no Schuylkill gauge passes the unchanged (c); if one does, median
e -0.2 to +0.8 m (inside band80).

A3 result (run FLOOD-PHL-20261217-0007, CPU ~11 s, no GPU, no level read; `c8/exp137/screen-a3.md`, 7c93977): 01474500 passes
(a) with the area waived, fails (b): 2 direct measurements at or above Q2/2 (3 needed; Q2 43,450 cfs). 01474501 passes (a)
(not flagged tidal), fails (b): 0 direct measurements. Neither reached (c). Prediction (fail at (a) tidal / (c) dam) wrong in
where it stopped; right that no Schuylkill gauge passes. **A3: no clean test exists on the Schuylkill under the unchanged (b).**

## Amendment A4 (17 Dec 2026, ~16:03Z; Kyle card 16:02Z "Yes, add its flood peaks"; written before the run)

Schuylkill at Philadelphia 01474500 only: EXP-2026-118's annual-peak route (Pennypack's DEV method), `c8/exp137/peaks137.mjs`
(peakref.mjs copied; gauge, input and output names only). Clean peaks since WY 1990 at 0.5-2 x Q2 join the 2 direct
measurements; >= 3 high-flow points go on to (c) structures and (d) P1 unchanged. A (c) fail (expected: Fairmount Dam) comes back
to Kyle before any build. If it passes, the plan uses RT_PEAKREF = peaks-a4.json (as EXP-119) and scoring follows EXP-120:
direct and peak points reported separately; the verdict reads the direct points when >= 3 are readable, else the clean peaks
(rating-based flows, labelled). Pass line band80 unchanged. Labelled "TEST, area limit waived, peaks route".

A4 result (run FLOOD-PHL-20261217-0008, CPU ~11 s, no GPU, no level read; `c8/exp137/peaks-a4.md`, 34fba14): 0 clean peaks;
2 high-flow points, 3 needed: **fails**. Of 32 peaks since WY 1990: 28 carry only UNKNOWNREGULATION on the flow, 2 also
ESTIMATED, 2 unqualified but missing a flow or stage. Counted after the run (flags and flow ratios only, no stage read): 26
peaks at 0.5-2 x Q2 with a flow and a stage, every one flagged UNKNOWNREGULATION only. Regulation (reservoirs, diversions
upstream) changes how often a flow occurs, not the stage a given flow makes at the gauge; it does not touch a level-for-flow
test. A further amendment counting regulation-only peaks is Kyle's call.

## Amendment A5 (17 Dec 2026, ~16:07Z; Kyle card 16:06Z "Yes, count regulated peaks"; written before the run)

Schuylkill 01474500: `peaks137.mjs --a5` = A4 with one change: a peak whose flow qualifier is ONLY UNKNOWNREGULATION counts as
unqualified (flag kept as reg_00060). ESTIMATED or any other flag still drops it; stage qualifiers unchanged. >= 3 high-flow points
go on to (c) and (d) unchanged; a (c) fail comes back to Kyle before any build. Scoring as A4 (direct and peak points separate;
the peaks carry "regulated flow" in the table). Labelled "TEST, area limit waived, regulated peaks counted".

A5 result (run FLOOD-PHL-20261217-0009, CPU ~10 s, no GPU, no level read; `c8/exp137/peaks-a5.md`, 43fcf09): 26 of 28 clean
peaks counted + 2 direct = 28 high-flow points, passes; **fails (c)**: NID dam Fairmount (PA00897, 32 ft) at 127 m and its weir at
141 m below the gauge. The gauge is in Fairmount Dam's pool: its level is set by the crest plus the head over it. A test there scores
the dam (as lidar ground) as much as the channel. Waiving (c) is Kyle's call.

## Amendment A6 (17 Dec 2026, ~16:15Z; Kyle card 16:14Z "Yes, plan it with the dam"; written before the plan)

Schuylkill 01474500: structure check (c) waived; Fairmount Dam stays as lidar ground (no weir code added). `plan-a6.mjs` plans
as EXP-119/120 planned Pennypack: planSite with RT_PEAKREF = peaks-a5.json, every other setting default (BW_DS 5, 3 falling
log-spaced steps), inflow edge by rule()'s join part only; P1 fault expression and edgeCheck unchanged. Plan only first; size,
steps and a GPU estimate go to Kyle before any project, timing or GPU. A box over 20 M cells or a failed edge check = no test.
Scoring (if run): A4/EXP-120 form; pass line band80 unchanged. Labelled "TEST, dam-pool test (area waived, regulated peaks,
structures waived)": it tests the model's pool level behind Fairmount Dam, not the channel range alone. Known risk written now:
below the dam the river is tidal, so the box's downstream edge sits in a tidal reach; at high flows the dam can drown and the
tide would then matter. Prediction: plan ok under 20 M cells; if scored, median e -0.5 to +1.0 m.

A6 first try (run FLOOD-PHL-20261217-0010, CPU 11 s): refused before planning, "a waterway joins 137 m above the gauge". The
structure answer shows that join is named "Schuylkill River": the river meeting itself (an OSM split channel past the Fairmount
Water Works), not a tributary. A6 note (16:20Z, before the retry): self-joins of the gauge's own river are left out; the next join
(a stream at 1,041 m) is outside 1 km, so the inflow edge is 1,000 m above. No other rule changes.

A6 plan (run -0011): valid edge, **over 20 M cells** (180.5 M; 26.1 km below at 5 D/S, 226 h simulated): no test as planned.
A7 option, plan only (run -0012, 4096461, `plan-a7.json`): RT_BACKWATER_DS=0.01 leaves the 2,000 m floor, the box ends ~1.9 km
below Fairmount Dam (the pool's control): **plan ok, 5.15 M cells, 3 steps 2,415 / 1,241 / 637 m3/s x 300 min, fill 10 h at
2,415 m3/s, 25 h simulated.** Proposed next (Kyle's call): build at 2 m, a timing run (set-up + 2 fill hours, cap 0.3 GPU h),
then one scored run with its cap from that timing and <= 2 GPU h. Risk carried: tailwater in a tidal reach at the box end; the
dam can drown at the top step (would show as a not-steady step).
