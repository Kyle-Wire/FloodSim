# EXP-2026-607: Does the solver advance a thin sheet across flat ground as fast as the physics says?  (short proposal, T1)

Model / component: FloodSim, shallow sheet flow on flat ground (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 3"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 12)
Champion commit: `main` ea6fae7 solver (CPU reference)   Candidate: none (champion, and champion + `thinFilm` reported alongside)   Flood type: sea-level rise

Background. 605 reproduced L1's slow fill on the CPU: wet share 0.92 just behind the rim, 0.38 at 10-20 m and 0.16 at
30-60 m after 2 h. A back-of-envelope zero-inertia (diffusive-wave) scaling for a sheet fed at a fixed depth h0 on a
horizontal Manning plane gives a front x_f ∝ (h0^(13/6) / n)^(2/5) t^(2/5): for h0 = 0.09 m (lake 1.91 m over a 1.82 m
field), n = 0.035, about 15-20 m in 2 h and ~2 weeks to cross 130 m. If that holds, the slow fill is physics. 606 tests
one numerics fix; this tests the champion against an independent reference on a planted case with a known answer.

1. **Question.** On a planted horizontal strip (dx 1 m, n 0.035, walls, a reservoir column held at depth h0), does
   CPUSolver's wet front (h > 1 cm, the 605 wet threshold) at 0.5, 1 and 2 h match an independent 1D zero-inertia
   reference (written fresh in `benchmarks/slr/sandbox/refs/`, no `src/` import, implicit, dx 0.1 m)?
   Cases: h0 = 0.05 and 0.09 m. Reported, not judged: the same strip with planted ±2 cm 1 m-scale micro-relief.
2. **Prediction.** Champion front within ±15 % of the reference at every time, both h0; reference front at 2 h for
   h0 0.09 m between 10 and 30 m. `thinFilm` within ±5 % of the champion (friction-dominated regime, no steps).
3. **Test.** T1, `node benchmarks/slr/sandbox/sheet.mjs` (solver) and `node benchmarks/slr/sandbox/refs/zeroinertia.mjs`
   (reference). Cloud CPU, minutes. Bucket: DEV (planted, no data).
4. **Pass line.** |solver / reference − 1| ≤ 0.15 at 1 h and 2 h for both h0 → the champion's flat-ground sheet flow is
   right; with 606 < 1.3× this closes H-e2 as physics, and the cycle writes the report rule (bathtub = upper bound for
   holds shorter than a fill time) with a fill-time estimate from this scaling. Solver slower by > 15 % → numerics, a
   finding for Core with the planted case attached. Faster by > 15 % → reference or regime wrong; reported, no verdict.
5. **Cost.** < 10 min CPU, 0 GPU. Standing approval (T0-T2 CPU < 1 h, DEV, rule 12); proposal pushed before the run.

## Result (append only, never edit the lines above)
Run 16 Dec 2026 ~01:40-02:00Z, cloud CPU, commit after 27b6339; files `benchmarks/slr/sandbox/results/exp607/`.
Disclosure: the reference was built and its grid convergence checked (dx 0.25 vs 0.125 m: fronts within 0.5 m) before the
solver ran; the first reference runs on an 80 m strip hit the strip end within 10 min, which is how it became plain that
the proposal's 10-30 m prediction was wrong (my scaling had the wrong exponent: a fed sheet on a flat Manning bed goes as
x_f ∝ (h0^(7/6) t / n)^(2/3), and the reference confirms the 2/3).

| h0 | t | reference front | champion | ratio | champion + thinFilm |
|---|---|---|---|---|---|
| 0.09 m | 1 h | 365.9 m | 356.0 m | 0.973 | 0.973 |
| 0.09 m | 2 h | 580.5 m | 567.9 m | 0.978 | 0.978 |
| 0.05 m | 1 h | 228.6 m | 223.2 m | 0.976 | 0.976 |
| 0.05 m | 2 h | 362.7 m | 355.8 m | 0.981 | 0.981 |

(0.89-0.95 at 1-10 min, inertia start-up the reference leaves out.) **Verdict: PASS** (all within ±15 %, worst −2.7 %).
Prediction: solver-vs-reference part held; front distance (10-30 m) missed by ~20×. `thinFilm` identical to 4 digits.
Reported, not judged (ny 20, planted uniform ±a per 1 m cell, h0 0.09): ±2 cm front 0.82× smooth at 30 min (189 m), ±5 cm
0.57× (127 m). So smooth or rough, a flat field is crossed in tens of minutes, not weeks: flat ground alone is not what
keeps the LaPlace hollow slow, in the solver or in the physics.
