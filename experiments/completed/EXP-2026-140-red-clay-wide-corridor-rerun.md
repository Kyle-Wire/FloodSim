# EXP-2026-140: Red Clay blind rerun with a wider corridor (T1 plan + T3 timing + T4 scored run; TEST; Kyle)

Model / component: river level range (RT-3 box sizing)   Owner: pin C thread ("Blind-test Philadelphia river flooding")   Date: 18 Dec 2026
Status: Proposed. This rule is pushed before any new plan or run. Kyle's typed word, 04:35Z: "yeah do the fix now and once you're
done, i approve you the necessary time for a rerun" (a freeze exception, as for EXP-139).
Champion: FloodSim branch claude/project-thread-mls5pz (app unchanged since EXP-139; only benchmarks/rating/rt3/build.mjs gains an
opt-in). Flood type: river. Bucket: TEST. Red Clay Creek at Stanton DE 01480015 is still unspent: no level was read in EXP-139.

1. **Why.** EXP-139's Red Clay run (2026-12-17_230355) was NOT SCORED: at the top step (170.2 m3/s) the outlet section passed 94.5 %
   of the inflow (5 % allowed). The rim was wet over 5 cm at 382 side cells, deepest 0.86 m, nearest 1.84 km from the gauge, on the
   left (downstream) side. The plan's left half-width sits at the 1,500 m cap from 100 m below the gauge, with 5,148 low-edge points
   left after widening (`plan.edgeLow`). The floodplain is wider than the cap, so water leaves over the box side below the gauge.
2. **Fix (opt-in; unset leaves the build byte-identical).** `RT_CORRIDOR_CAP=<m>` in rt3/build.mjs lifts the 1,500 m half-width
   cap of the side scan and of the low-side widening, and moves the lidar pad and the reach fill distance (1,600 m) to cap + 100 m.
   Nothing else in planSite changes.
3. **Checks before any GPU (CPU).**
   - (a) Switch-off: with RT_CORRIDOR_CAP unset, Red Clay's plan equals the filed EXP-139 plan (15,801,731 cells, 44.17 h, same
     step flows), and the DEV Pennypack plan equals its filed EXP-119 plan.
   - (b) DEV look: Pennypack is planned at cap 3,000 m. The report says whether the cap binds there, and how the cells and edgeLow
     change. This is information only.
   - (c) Red Clay plans are tried in this fixed order: cap 2,000 m; cap 2,000 m with RT_BACKWATER_DS=3; cap 3,000 m; cap 3,000 m
     with RT_BACKWATER_DS=3. The first plan that passes P1 (<= 20 M cells, all P1 faults clear) with edgeLow <= 1,000 is used.
     Manasquan scored clean with 499 low-edge points. No other value is tried. If none qualifies, Red Clay is "no clean test exists"
     with this fix, and no GPU is used.
4. **Run.** Timing (time139.sh method: set-up + 2 fill h, K 64, cap 0.4 GPU h). Then one scored run, sized from the timing plus the
   EXP-139 lessons: the slowest clean hour applied to every model hour, plus ~15 min for the start block. Cap = 1.5 x the
   estimate. The runner is exp139.sh's method (CKEVERY=3, land-cover stop, no-progress stop 1,800 s). If it stops at the cap,
   it is finished from its checkpoint (EXP-139 A3 path) within the same total. Kyle's typed approval is needed in exp.py:
   he approved "the necessary time" at 04:35Z, and the caps are shown to him before the scored run.
5. **Check and score (unchanged).** c6/exp124/check.mjs (outlet 5 %, gauge share, steady, frames, books, land cover). A trigger
   means NOT SCORED, with no level read. Otherwise the independent verifier scores in the EXP-139 form (fresh code, peaks +
   direct, ln(q) interpolation, readable within step flows).
6. **Pass line and exam.** EXP-124 item 4 band80 [-0.359, +2.134] m with >= 3 readable points. If Red Clay scores, EXP-139's exam
   is decided on 2 sites under its item 4: PASS if both are inside band80 (2/3 of 2, rounded up = 2), else FAIL. The label adds
   "Red Clay with a wider corridor (EXP-140)". If Red Clay is not scored, the exam stays "no clean test exists".
7. **Prediction (written first).** Cap 2,000 m will not be enough (the low edge runs along the whole left side); cap 3,000 m with
   ds 3 passes at 14-20 M cells. The top-step outlet share rises above 98 %. Red Clay's median e is +0.1 to +1.0 m (model high, as
   at Manasquan +0.20 and Pennypack +1.43), inside band80.

## Result (append only)

### 18 Dec 2026, stage 1 CPU checks (run FLOOD-PHL-20261218-0002, commit 1737af9, 0 GPU h)
- (a) Switch-off PASS: with RT_CORRIDOR_CAP unset Red Clay's plan equals the filed EXP-139 plan (15.8 M cells, 44.2 h, steps
  170.2/88.1/45.6 m3/s, edgeLow 5148); Pennypack is identical unset and at cap 3000 (2,377,364 cells, half-width 340 m, edgeLow 0).
- (b) DEV look: the cap does not bind at Pennypack.
- (c) Red Clay, fixed order (files benchmarks/cycles/c8/exp140/plan140-cap*.md):

  | plan | P1 | cells | edgeLow | rule |
  |---|---|---|---|---|
  | cap 2000 | fail (d) | 20.06 M | 6094 | no |
  | cap 2000 + ds 3 | pass | 15.94 M | 5088 | no (edgeLow > 1000) |
  | cap 3000 | fail (d) | 30.21 M | 6302 | no |
  | cap 3000 + ds 3 | fail (d) | 25.99 M | 7568 | no |

  The low edge grows as the box widens: the Red Clay floodplain below Stanton joins the White Clay Creek / Christina River
  lowland, so no side wall within 3 km stands above the needed level (sides a median ~2.9 m below it).
- **Outcome under item 3(c): Red Clay = "no clean test exists" with this fix. No GPU used, no timing, no scored run, no level
  read. The gauge stays unspent.** The EXP-139 exam stays "no clean test exists" (1 of 2 scored, Manasquan inside band80).
- Prediction scored: "cap 2000 not enough" right; "cap 3000 + ds 3 passes at 14-20 M" WRONG (26 M cells, edgeLow 7568).
- What a real Red Clay test would need (new work, not under this rule): a box that takes in the joined White Clay / Christina
  lowland with White Clay Creek's own inflow (gauge 01479000) as a second boundary, likely over 20 M cells.
- RT_CORRIDOR_CAP stays in rt3/build.mjs as an opt-in (unset = byte-identical, checked in (a)).
