# EXP-2026-119: Does Pennypack Creek (Philadelphia) make a valid test box when stepped from its flood peaks? (short proposal, T1, CPU)

Model / component: river test boxes (RT-3 builder option)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Done (PASS)
Champion commit: main ea6fae7   Candidate: none (builder option only)   Flood type: river   Region: philadelphia-pa
Moves: Gate C/D of philadelphia-pa.flood-river (first Philadelphia river that could carry the level test). Approval: standing (T1, CPU, DEV, < 1 h).

1. **Question.** EXP-118: Pennypack 01467048 passes metadata, peaks (28 high-flow points) and structures, and fails P1 only because
   rt3/build.mjs planSite steps and sizes from direct measurements. With an opt-in `RT_PEAKREF=<peakref.json>` (unset: build
   bit-identical), the high-flow check counts direct measurements + EXP-118's counted peaks; the 3 steps are log-spaced from the lowest
   to the highest of those flows; hTop = the highest of those points' stages (NAVD88). Everything else unchanged. Does the plan pass P1
   and hold its own sizing level (edgeLow 0, the EXP-114/115 lesson)?
2. **Prediction (written first).** P1 passes; 3-8 M cells; max half-width under 700 m (wooded gorge through the park); edgeLow 0;
   estimate 0.4-0.9 GPU h at 2 m. Switch-off check: EXP-117's Sicklerville plan is byte-identical with RT_PEAKREF unset.
3. **Test.** T1 CPU on THE-COW, plan only, no solver, no model level compared. `node benchmarks/cycles/c5/screen/peakplan.mjs`
   (calls planSite with RT_PEAKREF set for 01467048 only, then the P1 checks as EXP-117; writes peakplan.json / .md). DEV only.
4. **Pass line.** GO to an EXP-120 GPU probe proposal (P2 + P3 at Pennypack 01467048 and Great Egg Harbor near Sicklerville 01410784,
   <= 2 GPU h, coordinator) if Pennypack passes P1 with edgeLow 0 and its estimate keeps the pair under 2 GPU h. Fail: Philadelphia has
   no river that can carry the RT-3 test; the regional test is Sicklerville only.
5. **Cost.** CPU, < 10 min. Cheaper test: none.

## Result (append only, never edit the lines above)
16 Dec 2026 ~03:45Z, THE-COW CPU (~1 min), commit 1c46936 (opt-in `RT_PEAKREF` in rt3/build.mjs; `c5/screen/peakplan.*`, `switchoff.*`).
**PASS: Pennypack 01467048 passes P1 with edgeLow 0; pair estimate ~1.4 GPU h (< 2).**
- Switch-off: Sicklerville planned with the 5769bd4 build.mjs and with the new one (RT_PEAKREF unset): plan JSON byte-identical (48,736 B).
- Pennypack: high-flow set 27 clean peaks + 1 direct (scatter rule not applied to peaks: their flows are rating-based); structures pass,
  inflow 1,000 m above the gauge; 2.4 M cells, widest half 340 m, edgeLow 0, widened 15, corridor 0.97 km²; steps 227.4 / 120.1 / 63.4 m³/s,
  29.2 h simulated; est 0.26 GPU h (0.19-0.41). Prediction: pass and edgeLow right; cells (3-8 M) and GPU (0.4-0.9 h) both high.
- No test in tests/ covers rt3/build.mjs; node --check and the switch-off check ran. Stages kept only in peakplan.json.
Next: EXP-2026-120, the GPU probe at Pennypack and Sicklerville (proposed, coordinator approval).
