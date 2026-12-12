# EXP-2026-108: Build a new held-out river pool big enough for 8 scorable gauges (short proposal, T0-T2)

Model / component: FloodSim river test sites   Owner (thread): Improve river flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (site selection only)   Flood type: river

1. **Question.** Can RT-3's draw, continued with the per-state cap raised from 3 to 4 (same seed, same filters, RT-1/RT-2/RT-3
   rows excluded), give at least 16 new structure-rule reserves, and how many of them survive the CPU checks that predict
   EXP-107's P2 fails? Kills the idea of reusing RT-3's draw if it cannot reach 16.
2. **Prediction.** Cap 4 adds roughly one site per state that had 3: about 30-45 new rows; ~half pass the structure rule
   and P1 (RT-3 rate 9 of 22 P1). CPU pre-screen: gauge-cell probe (core EXP-700 tool, no solver) flags wall/outside cells;
   expect it to remove ~1 in 6. No levels read; nothing in the model changes.
3. **Test.** T0/T2 on THE-COW CPU: `rt3/draw.mjs` copy as `rt4/draw.mjs` with PER_STATE 4, `--new 60`; `sites.mjs` structure
   rule; `p1.mjs`; gauge-cell probe on each P1 passer at 4 m and 2 m (opens the project, no solver). Bucket: TEST (sites
   never built; only tool fields read).
4. **Pass line.** >= 16 reserves pass structure rule + P1 + probe. Fewer: report the count and stop (no GPU ask).
5. **Cost.** CPU only, ~2-4 h wall (network-bound USGS/NLDI calls). P2 dry runs (GPU, ~0.5 h each) are a separate ask to Kyle.

## Result (append only, never edit the lines above)
