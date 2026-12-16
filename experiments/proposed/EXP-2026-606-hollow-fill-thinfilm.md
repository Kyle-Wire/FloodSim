# EXP-2026-606: Does the thin-film fix (F26) speed the real LaPlace hollow fill?  (short proposal, T2)

Model / component: FloodSim, thin-film surface flow on real lidar (sea-level rise)   Owner (thread): sea-level rise (next cycle)   Date: 16 Dec 2026   Status: Proposed
Champion commit: `main` ea6fae7 solver   Candidate: champion + `thinFilm` (implicitFriction + stepFlux, F26; existing switch)   Flood type: sea-level rise

1. **Question.** Is the slow fill behind the LaPlace rim (EXP-605 A: 341 m³ in 2 h, rim held, no infiltration) the solver's
   thin-film flow over 1 m micro-relief (fixed by F26's stepFlux where a film flows down a step taller than itself)?
   Kills "it's the thin-film numerics" if the fill barely changes.
2. **Prediction.** Case A with `implicitFriction` + `stepFlux`: 2 h hollow volume 700-2,000 m³ (2-6× A). Wet share at 30-60 m
   rises from 0.16 to ≥ 0.3. Books unchanged (≤ 1e-9).
3. **Test.** T2, `node benchmarks/slr/sandbox/hollow.mjs --case A --hours 2 --thin` (add a `--thin` flag passing
   implicitFriction and stepFlux to CPUSolver; default unchanged). THE-COW or cloud CPU, ~55 min. Bucket: DEV (terrain only).
   Also, reported not judged: a 2 m-coarsened copy (F22 says 2 m loses kerbs; here it tests micro-relief).
4. **Pass line.** ≥ 2× A's 341 m³ at 2 h (≥ 682 m³) → thin-film numerics are a material share; the next step is a
   recommendation that tide-on-land runs use `thinFilm`, plus a GPU parity check (Core). < 1.3× (< 443 m³) → not the
   cause: treat the slow fill as physics of shallow sheet flow on flat ground until an observation says otherwise, and
   write the report rule (bathtub = upper bound for holds shorter than a fill time). Between → partial.
5. **Cost.** ~1 h CPU, 0 GPU. Inside the standing approval for T0-T2 CPU under 1 h on DEV (rule 12, 12 Dec).

## Result (append only, never edit the lines above)
