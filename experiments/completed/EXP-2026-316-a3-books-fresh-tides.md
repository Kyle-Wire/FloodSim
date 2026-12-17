# EXP-2026-316: build B SWMM books with startStage on six tides it has not seen  (short proposal, T2)

Model / component: SWMM tide-outfall books (build B network, sha fe923cc1 via the committed A3 .inp)   Owner (thread): "Improve tidal flooding, cycle 5"   Date: 17 Dec 2026   Status: Done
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
17 Dec 2026 ~03:30Z, cloud CPU (~5 s a mode), FloodSim 17865b0, `benchmarks/tidal/c5/run316.mjs`, outputs
`benchmarks/tidal/c5/results/exp316-<case>.json`. The a3 case keeps the committed .inp byte for byte and reproduces
EXP-312 exactly (R -40.93, S -2.115, H +12.147 raw); the hotStage rewrite reproduces A3's InitDepths to the 1 mm toINP
rounds to. Window peaks (Battery NAVD88): 1.317, 0.767, 1.134, 0.781, 0.937, 1.063 m (A3 Inwood 1.542).
- **PASS (P2 of EXP-305 A4).** H bookedPct: +0.25, +0.14, -0.11, +0.24, +0.21, **-0.60 %** (2025-11-05). All six within
  +-1 %. The prediction (<= 0.5 % on all six) missed once, on 2025-11-05 (lowest start, -1.22 m; S -0.80 there too).
- S within +-1 % on all six (worst -0.80 %); R -8.8 to -15.1 % (startStage is the fix for R, the books term is not);
  startJump 27.6-44.2 m3 under S/H (prediction 10-80), largest on tides that start high, as predicted.
- Confirmation tides fixed in EXP-305 A5 and fetched after it was pushed (2024-02-03, 07-03, 12-03, 2025-03-03, 08-03,
  12-03; peaks 0.75-1.09 m): H bookedPct +0.58, +0.28, +0.20, -0.18, +0.56, +0.21 %: all within +-1 %.
- Limit: Battery is a stand-in for Inwood (books test only); only A3 and 2024-04-09 lift the network above J225's
  ground. The books line is about SWMM's own accounting, not about any depth.
