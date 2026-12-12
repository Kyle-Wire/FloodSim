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

### Result, 12 Dec 2026: pass line NOT met (10 of the 16 needed)
CPU work only: no solver step, no P2 or P3 run, no level read against the model. Files: `benchmarks/rating/rt4/`.

| Step | Count |
|---|---|
| New rows (cap 4, drawn to the end of the pool; 60 asked) | 46 (rows 141-186; all 140 RT-2/RT-3 rows came out again, none overlaps) |
| Structure rule | 25 reserves, 21 excluded |
| P1 (20 m) | 10 of 25: 13 over 20 M cells, 1 gauge section misses the main stem, 1 stem crosses back over the inflow cut |
| Gauge-cell probe, 4 m and 2 m | 10 of 10 open at both sizes |

Through all three: 04155500, 01410784, 05345000, 04087070, 06871500, 01031510, 07375000, 06339100, 05502000, 07215500.

- Prediction check: rows 46 (30-45 predicted); the probe removed 0 of 10 (about 1 in 6 predicted). Box size is the main loss.
- Risk at two passers: the NHD line and the OSM river disagree on the channel's place, by up to 324 m within 560 m of
  05502000 and up to 1.5 km near 06871500. The rules do not test this. 05502000 also has a dam 1,109 m above the gauge,
  just outside the rule's 1,000 m.
- Changes from the plan: OSM came from Geofabrik state extracts, because overpass-api.de has banned THE-COW (reader equal
  to 4 saved Overpass answers). The probe ran on software WebGPU (SwiftShader); it gave the known answers at 03080000 (wall)
  and 01408000 (open). Builder and P1 are rt3 copies with only names and paths changed. Four rows first failed on the
  network and were rerun.
- By the pass line: stop, no GPU ask.
