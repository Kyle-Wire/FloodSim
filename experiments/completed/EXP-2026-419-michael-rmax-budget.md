# EXP-2026-419: Michael vortex size, inputs before physics (DEV)  (short proposal, T2)

Model / component: regional surge forcing (vortex Rmax)   Owner (thread): storm surge   Date: 16 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch: claude/project-thread-hjdn1w   Flood type: storm surge
Region: Michael 2018 is the validation domain for the northeast-1 surge chain (`nyc-ny.flood-surge`, `camden-nj.flood-surge`).

1. **Question.** EXP-418 showed Michael's miss is inside the vortex core (w = 1 in every blend): Apalachicola -0.67,
   Panama City -0.61, PC Beach -0.41 m. The dominant vortex input with the widest uncertainty is Rmax: here it is a
   fit to HURDAT2's mean 64-kt radius (16-25 km through the scoring window; best-track RMW 18.5 km at landfall). Does
   Rmax within its uncertainty move the bay peaks enough to explain the miss?
2. **Prediction** (16 Dec, before any run). Rmax uncertainty taken as +-25 % (an assumption: about twice the 13 % gap
   between the 64-kt fit and the best-track RMW at landfall; no source opened for a published spread). x1.25 widens
   the onshore wind field east of landfall: Apalachicola and Panama City up 0.15-0.30 m, core median ~0.35-0.40 m
   (still FAIL), Cedar Key up 0.05-0.15. x0.8: bays down 0.10-0.20. If x1.25 moves no bay gauge by > 0.10 m, vortex size
   is not the lead and the next is bay resolution (1/192 deg panhandle grid).
3. **Test.** T2, cloud CPU, 4 workers: run-regional.mjs --storm michael --forcing H --blend-dx 28000 (EXP-418 rule R,
   same as 414 H at Michael) with --rm-scale 0.8 and 1.25. DEV gauges only; TEST and SEALED unread.
4. **Pass line** (EXP-418's): core median |miss| <= 0.30 m AND beats leave-one-out (0.587) by >= 2 in AND no core gauge
   |miss| > 0.60 m. A pass at a scaled Rmax is a lead only (one storm, one tuned input), never a setting.
5. **Cost.** CPU ~37 min (two Michael runs ~18 min each). No GPU. Standing approval 12 Dec (CPU DEV <1 h each).

## Result (append only, never edit the lines above)
16 Dec 2026 23:45Z; cloud CPU 4 cores, branch claude/project-thread-hjdn1w (commit after the 418 result); ~18 min per run.
Modelled minus observed peak (m). Chart `benchmarks/surge/results/26-surge-419-michael-rmax.png`.

| Rmax | Cedar Key | Apalachicola | Panama City | PC Beach | median / lean | gain vs leave-one-out (0.587) |
|---|---|---|---|---|---|---|
| x0.8 | +0.05 | -0.91 | -0.72 | -0.39 | 0.559 / -0.56 | 0.028 |
| x1 (418 R) | +0.06 | -0.67 | -0.61 | -0.41 | 0.510 / -0.51 | 0.077 |
| **x1.25** | +0.06 | **-0.31** | **-0.48** | -0.37 | **0.343 / -0.34** | 0.244 |

**Verdict: FAIL at every Rmax** (best x1.25: 0.343 > 0.30; worst gauge 0.48 now inside 0.60; beats leave-one-out by
9.6 in). Not a setting: one storm, one tuned input.

Predictions: x1.25 median 0.35-0.40: HELD (0.343, just under). Apalachicola up 0.15-0.30: MISSED, it rose 0.36.
Panama City up 0.15-0.30: MISSED, it rose 0.13. Cedar Key up 0.05-0.15: MISSED (+0.007, it sits outside the core).
x0.8 bays down 0.10-0.20: Apalachicola -0.24 (missed, more), Panama City -0.11 (held).

What it shows: Rmax is a first-order input at the bay gauges (Apalachicola moves 1.4 m per unit of scale, roughly
linear across +-25 %). Within the assumed +-25 % it explains about half the bay miss (Apalachicola) and a fifth at
Panama City; the bays stay 0.3-0.5 m low and the whole core leans low. So inputs alone (size) do not close it. Left
for the next cycle, cheapest first: the outer wind profile (Holland B, which sets wind beyond Rmax the same way a
larger Rmax does), then bay resolution (1/192 deg panhandle grid, 8x the cost, over the 1 h standing approval).
