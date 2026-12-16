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
