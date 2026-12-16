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

### Post hoc note, 12 Dec 2026: the 13 oversized gauges (CPU sizing, no run, no level read, no limit changed)
Not part of the pass line above. `rt4/sizing.mjs` -> `rt4/sizing.json`. Cells in millions; the 20 M limit is on 1 m cells.
GPU hours are fitted on RT-3's logged wall times, log(wall) against log(cells x simulated hours): P2 from 35 dry runs
(R2 0.89), P3 from 24 runs (R2 0.92). Brackets are the 10-90 % leave-one-out spread.

| Gauge | Name | 1 m cells | of limit | 2 m cells | 4 m cells | Simulated h | P2 GPU h | P3 GPU h |
|---|---|---|---|---|---|---|---|---|
| 01117500 | Pawcatuck River at Wood River Junction, RI | 24.8 | 1.24x | 6.2 | 1.55 | 83.3 | 1.5 (1.2-2.1) | 5.7 (4.3-8.9) |
| 033356848 | BIG PINE CREEK AT PINE VILLAGE, IN | 26 | 1.3x | 6.5 | 1.63 | 63.3 | 1.3 (1.0-1.9) | 4.7 (3.6-7.4) |
| 05489000 | Cedar Creek near Bussey, IA | 30.1 | 1.51x | 7.53 | 1.88 | 80.4 | 1.6 (1.3-2.3) | 6.5 (5.0-10.1) |
| 02492343 | EAST HOBOLOCHITTO CREEK NR CAESAR, MS | 32.7 | 1.64x | 8.18 | 2.04 | 68.3 | 1.5 (1.2-2.2) | 6.1 (4.6-9.5) |
| 08062895 | Kings Ck at SH 34 nr Kaufman, TX | 37 | 1.85x | 9.25 | 2.31 | 77.9 | 1.8 (1.4-2.6) | 7.5 (5.7-11.7) |
| 09107000 | TAYLOR RIVER AT TAYLOR PARK, CO. | 47.3 | 2.36x | 11.82 | 2.96 | 82.5 | 2.1 (1.7-3.0) | 9.6 (7.3-15.0) |
| 01616500 | OPEQUON CREEK NEAR MARTINSBURG, WV | 71.5 | 3.58x | 17.88 | 4.47 | 142.1 | 3.5 (2.8-5.1) | 21.2 (16.2-33.2) |
| 05536000 | NORTH BRANCH CHICAGO RIVER AT NILES, IL | 73.5 | 3.67x | 18.38 | 4.59 | 132.9 | 3.5 (2.8-5.0) | 20.6 (15.7-32.1) |
| 03127000 | Stillwater Creek at Tippecanoe OH | 85.6 | 4.28x | 21.4 | 5.35 | 276.7 | 5.6 (4.5-8.2) | 42.7 (32.6-66.7) |
| 07364133 | Bayou Bartholomew at Garrett Bridge, AR | 162 | 8.1x | 40.5 | 10.13 | 406.3 | 9.9 (7.8-14.3) | 99.4 (75.8-155.3) |
| 03475000 | M F HOLSTON RIVER NEAR MEADOWVIEW, VA | 181.8 | 9.09x | 45.45 | 11.36 | 255.4 | 8.2 (6.5-11.8) | 74.5 (56.8-116.4) |
| 02303000 | HILLSBOROUGH RV AT STATE PARK NR ZEPHYRHILLS, FL | 185.1 | 9.25x | 46.27 | 11.57 | 273.3 | 8.6 (6.8-12.4) | 80.0 (61.0-124.9) |
| 07025400 | NORTH FORK OBION RIVER NEAR MARTIN, TN (CE) | 222.4 | 11.12x | 55.6 | 13.9 | 245 | 8.9 (7.1-12.9) | 85.1 (64.8-132.8) |

- Read the hours as low. EXP-107's 5 filed dry runs, not in the fit, took 1.2 to 2.1 times the estimate (median 1.3).
  Every oversized gauge is outside the fitted P3 size range (at most 4.7 M cells at 2 m), so all P3 figures extrapolate; the
  last seven are also outside it in simulated hours (at most 83 h).
- The 20 M limit is the app's own (`MAX_FINE`, app/map.js:93: 1 m cells held in the page), not only the test's rule. A
  larger box needs an app change and a memory check, not just a new threshold.
- Pool with EXP-107's three unread P2 passers (01408000, 04072076, 06102500): 10 + 3 = 13. The three smallest oversized
  gauges (up to 30.1 M) would make 16.
- RT-3 passed P2 at 30 of 35 roster sites; its reserves at 5 of the 8 that were judged, and EXP-107 at 3 of 6. At 50-85 %,
  the 10 new passers give 5 to 8 more P2 passers, so about 8 to 11 with the three already through: near or above the 8
  wanted, with no limit changed. P2 on all 10 is about 6.5 GPU h by the fit, about 8.5 at EXP-107's pace.
