# EXP-2026-316: build B SWMM books with startStage on six tides it has not seen  (short proposal, T2)

Model / component: SWMM tide-outfall books (build B network, sha fe923cc1 via the committed A3 .inp)   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Proposed
Champion commit: 4225a4f   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (books only; no sensor read)

1. **Question.** Is bookedPct within +-1 % on build B a property of the network with startStage (P2 of EXP-305 A4), or
   of the one 19 Apr 2026 tide it was found on? Kills "startStage + bookedPct closes the books" if it fails elsewhere.
2. **Prediction.** H (app's held rule) |bookedPct| <= 0.5 % on all six; S within +-1 % on all six; R (no startStage)
   -5 % or worse on all six (start booking artefact scales with the start tide). startJumpM3 between 10 and 80 m3,
   larger on tides that start high.
3. **Test.** T2, cloud CPU, `benchmarks/tidal/c5/run316.mjs` (run312 generalised: stage series from a file). Tides,
   fixed now: NOAA 8518750 The Battery, water_level, NAVD88, metric, 6-min, verified, a 12 h window centred on the
   day's highest 6-min reading, on 2024-04-09 (perigean spring), 2024-04-15 (neap), 2024-10-17 (king tide), 2025-01-14,
   2025-06-11, 2025-11-05. The Battery stands in for Inwood as an outfall stage: this is a books test, the sensor is not
   read. Modes R, S, H, G (G = EXP-317). Same .inp, hotStage replaced by each window's starting level.
4. **Pass line.** P2 holds if H |bookedPct| <= 1 % on all six tides. One miss = FAIL as written; 305-r2 stays held.
5. **Cost.** ~6 x 4 x 5 s cloud CPU. Standing approval 12 Dec (T2, CPU, < 1 h, DEV).

## Result (append only, never edit the lines above)
