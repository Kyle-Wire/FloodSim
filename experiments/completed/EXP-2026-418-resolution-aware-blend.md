# EXP-2026-418: vortex-ERA5 blend set by what ERA5 resolves, both storms (DEV)  (short proposal, T2)

Model / component: regional surge forcing (hybridForcing)   Owner (thread): storm surge   Date: 16 Dec 2026   Status: Proposed (next cycle)
Champion commit: main   Candidate branch: claude/project-thread-5oirry   Flood type: storm surge
Region: moves `nyc-ny.flood-surge`, `camden-nj.flood-surge` (Sandy) with Michael as the validation domain.

1. **Question.** EXP-416 and EXP-415 share one signature: wherever the parametric vortex's core sits on a gauge, the
   model is wrong by 1-1.5 m (Atlantic City +1.3 m at Sandy's landfall; Panama City and the Delaware river draw down
   1.3-1.5 m that the gauges never saw), while ERA5 alone gets those gauges within ~0.2 m but is 0.5-0.7 m low where
   the core's peak wind matters (NY Harbor, Apalachicola). The blend today is w = 1 within 3 Rmax, 0 beyond 10 Rmax,
   so for a broad storm (Sandy, Rmax 100-180 km) the vortex replaces ERA5 over the whole domain. Does a blend that
   keeps ERA5 wherever it resolves the storm (vortex weight only where the core is narrow on the ERA5 grid) fix both?
2. **Prediction** (written 16 Dec before any run). Rule R: vortex weight w(r) as today but scaled by
   s = clamp((4 dx_ERA5 - Rmax) / (4 dx_ERA5 - dx_ERA5), 0, 1) with dx_ERA5 ~ 28 km (s = 1 for Rmax <= 28 km, s = 0
   for Rmax >= 111 km); W = s w V + (1 - s w) E. Sandy (Rmax 100-180 km, s ~ 0): H -> E, so core median rises to
   ~0.35 m (fails), Atlantic City within 0.3 m. Michael (Rmax ~20 km, s = 1): unchanged (0.51). So R alone FAILS
   Sandy: what it would show is that Sandy's NYC peak needs wind ERA5 lacks, which then is the next lead (ERA5 peak
   wind bias in a large storm, H-E split by radius).
3. **Test.** T2, CPU, 4 workers: run-regional.mjs with a --blend erares option, Sandy and Michael, H. Both DEV.
4. **Pass line.** Both storms: core median |miss| <= 0.30 m AND beats the leave-one-out gauge by >= 2 in AND no core
   gauge |miss| > 0.60 m. Drop R if Sandy's Atlantic City stays > 0.6 m or Michael worsens by > 2 in.
5. **Cost.** CPU ~55 min (one Sandy ~35 min, one Michael ~17 min). No GPU.

## Result (append only, never edit the lines above)

## Amendment A1 (16 Dec 2026 21:35Z, before any run; only the HURDAT2 track was read, no levels)
- Implemented as `blendDx` (m) in `hybridForcing` / `--blend-dx 28000` in run-regional.mjs; 0 = EXP-414 blend, bit-identical.
- s from the prepared track (Rmax as the model uses it): Sandy s = 0 from 27 Oct 00Z to 29 Oct 21Z (Rmax 90-223 km),
  but 0.51-0.63 from landfall (29 Oct 23Z, Rmax 59-69 km). So Sandy's landfall core is only cut to ~0.6 weight: the
  Atlantic City prediction is revised to "+0.6 to +0.9 m" (from "within 0.3 m"); NYC peaks (28-29 Oct, s = 0) should
  move to ERA5's values (Battery ~-0.5, Kings Point ~-0.65). Michael: s ~ 1 through the scoring window (9 Oct 12Z on),
  0-0.9 on 8 Oct (forerunner): prediction "unchanged within 2 in, forerunner slightly lower".
- Expected verdict: FAIL on both storms (Sandy core > 0.3, Michael 0.51). Run anyway: it is the cheap check of whether
  the vortex weight, not the wind level, is what sets the Sandy miss pattern; cost unchanged.

## Result (16 Dec 2026 23:05Z; cloud CPU 4 cores, branch claude/project-thread-hjdn1w 53f3c72; Sandy 2066 s, Michael 1103 s)
Modelled minus observed peak (m), CO-OPS NAVD88, scoring recipe frozen in EXP-414/416. Chart `benchmarks/surge/results/25-surge-418-blend.png`.

| | Battery | Kings Pt | Atlantic City | Cape May | median / lean | leave-one-out |
|---|---|---|---|---|---|---|
| Sandy 416 H (old blend) | +0.10 | -0.09 | +1.33 | +0.26 | 0.177 / +0.18 | 0.237 |
| Sandy 416 E (ERA5) | -0.51 | -0.65 | +0.22 | -0.02 | 0.362 / -0.27 | |
| **Sandy 418 R** | **+0.05** | **-0.40** | **+0.51** | **-0.01** | **0.222 / +0.02** | 0.237 |

| | Cedar Key | Apalachicola | Panama City | PC Beach | median / lean | leave-one-out |
|---|---|---|---|---|---|---|
| Michael 414 H | +0.06 | -0.68 | -0.61 | -0.41 | 0.510 / -0.51 | 0.587 |
| **Michael 418 R** | **+0.06** | **-0.67** | **-0.61** | **-0.41** | **0.510 / -0.51** | 0.587 |

Sandy region: Philadelphia -0.80 (was -0.96), Reedy Point -0.30, Lewes -0.12. Far: Bridgeport -0.57, Newport -0.54.

**Verdict: FAIL on both storms.** Sandy: median 0.222 <= 0.30 and worst gauge 0.51 <= 0.60, but beats the
leave-one-out gauge by only 0.015 m (0.6 in; line 2 in). Michael: 0.510 > 0.30, Apalachicola 0.67 > 0.60.
Drop rule: Sandy Atlantic City 0.51 is not > 0.6 and Michael did not worsen, so R is NOT dropped: kept as a
candidate (`blendDx`, off by default).

Predictions: Michael unchanged within 2 in: HELD (0.000 m). Sandy Atlantic City +0.6 to +0.9 (A1): missed, better
(+0.51). NYC to ERA5's values (A1): MISSED: Battery +0.05, Kings Point -0.40. The NYC peak comes at landfall
(29-30 Oct), when s is 0.5-0.6, not in the s = 0 days. The core's weight at landfall still carries the NYC peak, and
it also still carries Atlantic City's +0.5.

What it shows: the old blend's Atlantic City +1.3 m was the vortex at full weight over a broad storm; R takes 0.8 m
of it off and loses nothing at Michael. Michael's miss is not the blend: the bay gauges (Apalachicola, Panama City)
sit inside 3 Rmax where w = 1 in every blend, and both the vortex and ERA5 read them 0.4-0.9 m low. Next: the
vortex's own inputs at Michael (EXP-419: Rmax scale).
