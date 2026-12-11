# P9 check before GPU: G36M does not close the MN break; a lidar-snapped stem does (11 Dec 2026, CPU only)
Real `monoStem` (FloodSim 19b4371) run on the actual G36 K 1 beds (dry cells from 1 m lidar), ±2 × reach with reach 600. Lowest sill the water must cross, m NAVD88:

| | MN, gauge to +100 m |
|---|---|
| lidar (G3) | 293.29 |
| G36 K 1 | 292.83 |
| G36 K 1 + `monoStem` | 292.83 (unchanged) |
| surveyed carve along the snapped stem | 292.21 (lidar − 1.08; the surveyed deficit is 1.18) |

- Why: `monoStem` searches max(3 m, W/4) ≈ 6 m either side of the raw NHD line. At MN that line is up to 79 m off the channel, so it cuts the bank and the side pocket (3,938 cells, up to 6.5 m deep, 4,700 m³; NH 4,041 cells, up to 2.9 m) and never reaches the sill. **"MN cells lowered > 0" would have passed while the fix did nothing.**
- Snapped stem (`snap.py`): cheapest path over 1 m lidar within 80 m of the NHD stem; no run or gauge needed. Offset from the channel the model water takes, median / max: MN 3 / 12 m (NHD 16 / 79), NH 5 / 20 (4 / 29), PA 4 / 8 (8 / 44).
- With it, the carve has no break at MN, and NH and PA sills match the NHD carve within 0.02 m from the gauge to +600 m. `mono` is then not needed.
- `g36s-build.patch` (against 19b4371) adds variant G36S = G36 with `stems.json` as bedStem; every other variant is unchanged. Syntax-checked only: no project built, no 2-D run.
- The sections here were rebuilt on the CPU with 20 m point spacing and a fixed bankfull W, so depths differ slightly from the app's (MN NHD carve 292.63 here, 292.83 in the run).
- Scripts are the working copies: `dump.py`, `monostem-test.mjs`, `snap.py`, `carve-test.mjs`, `sills.py` run in that order from one folder, with `lib_c.py` importable and `src/` at 19b4371 beside them.
