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
