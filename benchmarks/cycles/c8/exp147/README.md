# FloodSim/EXP-2026-147 items 3(i)-(iii): roughness or downstream control? (T1, CPU, DEV)

Runs FLOOD-PHL-20261219-0024 (`grid147.mjs`: each project's own solver 2 m bed, Manning n, mask and line faces, read on
SwiftShader at FloodSim fa6535b) and -0027 (`ana147.py`; -0025/-0026 were the same code before two fixes). Observed levels are
from the verifier residual tables already committed (exp144/*/verify, exp139/score), not a new USGS read. All four are DEV
(2b0c632). Output `out/exp147.json` and one chart per site `out/exp147-<site>.png` (model vs observed, m NAVD88, run, commit).

## (i) Factor k on the run's n that moves the model's step level to the observed level (gauge section, normal flow)

k = K(h_obs) / K(h_model), K = sum over the section's 2 m strips of w d^(5/3) / n (same flow and slope). n_w = the run's n
weighted by conveyance at the model level. Observed at a step flow = local fit of observed level on ln q (residual rows).

| Site | e (median) | step flows (m3/s) | k | n_w (run) | n needed = k n_w | channel n at the low |
|---|---|---|---|---|---|---|
| Pennypack 01467048 | +1.43 | 227 / 120 / 64 | 0.34 / 0.28 / 0.25 | 0.077 / 0.070 / 0.059 | 0.026 / 0.019 / 0.015 | 0.045 |
| Red Clay 01480015 | +0.62 | 46 / 88 / 170 | 0.41 / 0.54 / 0.56 | 0.066 / 0.064 / 0.057 | 0.027 / 0.034 / 0.032 | 0.045 |
| Manasquan 01408029 | +0.20 | 34 / 61 / 110 | 0.67 / 0.78 / 0.83 | 0.096 / 0.094 / 0.092 | 0.064 / 0.073 / 0.076 | 0.100 |
| Sicklerville 01410784 | +0.17 | 3.5 / 14.6 | 0.02 / 1.51 | 0.086 / 0.092 | not meaningful | 0.040 |

Sicklerville: at 3.5 m3/s the observed level is only 0.10 m above the model's 2 m section low (the lidar bed there is about
the flight-day water surface), so the section has almost no conveyance at the observed level: bed-limited, not an n question;
at 14.6 m3/s the model is 0.09 m below observed. The published n range for each cover (Arcement & Schneider 1989) was not
opened here, so whether k n_w is inside it is left to the reviewer.

## (iii) Input budget (normal depth through the section, slope set so the run's n gives the model level)

| Site | dh from n x 0.8 (m) | from flow +-5 % | from ground +-0.15 m | n share of variance | n x 0.8 as a share of e |
|---|---|---|---|---|---|
| Pennypack | -0.37 / -0.29 / -0.24 | ~0.07 | 0.15 | 0.82 / 0.75 / 0.69 | 0.24 / 0.20 / 0.18 |
| Red Clay | -0.23 / -0.21 / -0.21 | ~0.05 | 0.15 | 0.68 / 0.63 / 0.64 | 0.27 / 0.34 / 0.39 |
| Manasquan | -0.16 / -0.19 / -0.24 | ~0.04 | 0.15 | 0.50 / 0.59 / 0.68 | 0.56 / 0.92 / 1.18 |
| Sicklerville | -0.02 / -0.04 | ~0.01 | 0.15 | 0.03 / 0.08 | bed-limited |

n uncertainty is an assumed +-20 % (the proposal states none). n is the largest input at three sites, but a 20 % cut removes
only a fifth to two fifths of e at Pennypack and Red Clay.

## (ii) Water surface vs bed, gauge to outlet (max_wse = the run's envelope, its highest step)

Path: least-cost wet path on the 2 m grid from the deepest cell within 50 m of the gauge to the outlet cells (or the outlet
section where the warm-up has no outlet cells). Flat = a 200 m window with water-surface slope < max(1e-4, 0.3 x overall).

- **Pennypack:** no flat reach. Water-surface slope 2.0e-3 against a bed slope 1.8e-3 over 2.3 km: no downstream control in
  the model. The control lead fails here.
- **Red Clay:** flat water surface 500-1000 m below the gauge (slope 1.5e-4 against 1.4e-3 bed), just upstream of a raised
  bed of +2.0 m (top 3.20 m) at 1,215 m (UTM 444729, 4395523), with no NBI bridge within 100 m: a crossing or embankment in the
  model ground that the water ponds behind. Rough backwater 0.64 m, about e (+0.62 m). Worth a look in the grid.
- **Manasquan:** two flat reaches, 500-800 m (NBI bridge 121 m, bed drop 1.5 m) and 1,100-1,400 m (bed drop 1.4 m); rough
  backwater 0.26 and 0.30 m.
- **Sicklerville:** no flat reach.

Caveats: one section, wide-strip normal flow and a fixed slope; max_wse is one envelope, not each step; the "bed drop" and
"raised bed" flags are from the model ground along the path, not surveyed.
