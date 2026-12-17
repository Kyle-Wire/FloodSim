# EXP-2026-421: Michael modelled bay wind against measured station wind (DEV)  (short proposal, T1)

Model / component: FloodSim regional surge forcing      Owner (thread): "Check surge bay winds against stations"      Date: 17 Dec 2026      Status: Proposed
Champion commit: main (regional surge off by default)     Candidate branch/commit: claude/project-thread-25hf7v (on 2ywfu3 = PR 123)      Flood type: storm surge

1. **Question.** EXP-420 left two shapes at both grids: every panhandle bay reads 0.15-0.30 m low from 9 Oct (the
   forerunner), and Panama City / PC Beach draw down 1.0-1.6 m at landfall where the gauges peak. Both were put on the
   forcing over the bays. Is the modelled 10 m wind over the bays wrong, and in which window? Kills (if the wind
   matches): "the wind over the bays is the bay miss"; the lead then moves to the water side (far-field Gulf set-up,
   open edge, shelf bed), and no forcing change is made.
2. **Prediction.** (a) Landfall: the model turns the St Andrew Bay wind offshore (from N to NW) 1-3 h early and too
   strong, because the vortex's west side covers Panama City while the real eye passed ~30 km east; offshore
   component over 3 h before each gauge's peak 3-8 m/s stronger than measured. (b) Forerunner (9 Oct 00Z to 10 Oct
   06Z, mostly ERA5): model speed 10-30 % under measured at the shore stations (ERA5 is low near coasts in
   hurricanes); directions within 30 deg. Nothing in the solver changes: this is a forcing read-out only.
3. **Test.** T1, DEV only (Michael gauge stations, no TEST/SEALED marks opened). Forcing exactly as the 418 R line
   (EXP-420 arm b x1): hybrid H, `--blend-dx 28000`, Rmax and B as fitted, ERA5 0.25 deg. Read the modelled 10 m wind
   (10-min) hourly at each station point, 8 Oct 00Z to 11 Oct 06Z, with `benchmarks/surge/regional/bay-wind.mjs`
   (needs a read-out of the blended wind from `hybridForcing`; the stress it returns must stay bit-identical).
   Stations: NOAA CO-OPS wind at the four core gauges (Cedar Key 8727520, Apalachicola 8728690, Panama City 8729108,
   PC Beach 8729210; 6-min) and ASOS via NCEI ISD on AWS (Tyndall AFB KPAM, NW Florida Beaches KECP, Apalachicola
   KAAF). Measured hourly = vector mean of samples within +-30 min. Panama City's anemometer stops 10 Oct 18:00Z.
   Exposure: the model is an open-water wind and the sensors stand on piers and airfields, so a correct model reads
   0.9-1.5 x measured speed (band fixed now).
4. **Pass line (which lead survives).** Landfall window: wind is the drawdown lead if, over the 3 h before the
   gauge's observed peak (Panama City 18:06Z, PC Beach 15:48Z; KPAM and KECP use Panama City's), the model's
   offshore component (southward wind velocity, -v; the bay mouths face south) exceeds the measured one by > 3 m/s at >= 2 of
   the 4 St Andrew Bay stations. Forerunner window: wind is the forerunner lead if model/measured speed < 0.9 or the
   vector-mean direction is off > 30 deg at >= 4 of the 7 stations. If neither line is met, the wind is cleared for
   that window and that idea is dropped.
5. **Cost.** < 1 CPU min (forcing read at 7 points, no solve). Cheaper test: none. Standing approval 12 Dec (T1, CPU,
   DEV, < 1 h).

## Result (append only, never edit the lines above)
17 Dec 2026 ~03:10Z, cloud CPU (forcing read only, seconds), branch claude/project-thread-25hf7v, run FLOOD-PHL-n/a (no
solve; the read-out is `benchmarks/surge/regional/bay-wind.mjs`, data `benchmarks/surge/data/michael-station-wind.json`,
tables `benchmarks/surge/results/exp421/`, chart `benchmarks/surge/results/28-surge-421-bay-wind.png`).
Code: `hybridForcing` writes the blended wind when `out` carries `ue/vn/wv`; stress and pressure lines are untouched
(the regional surge test suite still passes, below).

Mechanical fix before scoring (logged here): Panama City's anemometer reads 0.0 m/s from 17:24Z (same records carry
45 m/s gusts) and Tyndall's ASOS stops 17:21Z; samples with speed < 0.5 m/s after 10 Oct 12Z are dropped (no calm
inside the storm). With the zeros kept, Panama City's window read 10.2 m/s offshore excess (the only "lead").

Landfall window (3 h before each gauge peak; Panama City's window now ends at 17:18Z, n = 3):

| station | model / measured speed (m/s) | ratio | from (model / measured, deg) | offshore -v (model / measured) | excess |
|---|---|---|---|---|---|
| Panama City 8729108 | 36.2 / 17.2 | 2.1 | 72 / 49 | 10.6 / 10.9 | -0.2 |
| PC Beach 8729210 | 16.0 / 8.3 | 1.9 | 80 / 62 | 2.7 / 3.7 | -1.0 |
| Tyndall KPAM | 41.7 / 19.9 | 2.1 | 85 / 73 | 3.5 / 5.7 | -2.3 |
| NW Fla Beaches KECP | 25.7 / 17.4 | 1.5 | 46 / 357 | 15.5 / 15.9 | -0.4 |

Forerunner window (9 Oct 00Z to 10 Oct 06Z, ERA5-led, vortex weight 0): speed ratio 1.0 (Cedar Key), 1.3
(Apalachicola, KECP), 1.6-1.8 (Panama City, PC Beach, Tyndall, KAAF); directions within 30 deg at all 7 (largest
KECP +28).

**Landfall: 0 of 4 stations over the line (>= 2 needed). Forerunner: 0 of 7 (>= 4 needed). Wind cleared as written in
both windows.** Prediction (a) MISSED: the model does not turn the bay wind offshore early (the turn to N/NW comes in
the same hour at PC Beach and KECP) and its offshore component matches. Prediction (b) MISSED in sign: the forerunner
wind is not low; the model reads at or above every station.

What it shows:
- Forerunner: the local wind over the bays on 9 Oct is as strong as measured or stronger and from the right side, so
  the 0.15-0.30 m forerunner deficit is not the bay wind. Remaining: water arriving from outside the bays (shelf-wide
  set-up, the open edge of the box, steric/remote level not in a 6.5 x 4.5 deg box).
- Landfall, not on the line: model speed is 1.5-2.1 x measured at all four St Andrew Bay stations, above the 0.9-1.5
  band fixed for exposure, while Apalachicola (pier 1.2, airfield 1.3) sits inside it. Because stress goes as speed
  squared, the modelled offshore stress at Panama City in the 3 h before the peak is ~2 x measured (36.2 x 10.6 vs
  17.2 x 10.9) even though the offshore velocity matches. St Andrew Bay is ringed by land and forest for every wind
  from N through E; Apalachicola's pier sees open water to the S and E. This is the pattern of land-roughness
  reduction of the wind over sheltered water, which the regional solve does not have (open-water wind everywhere).
- Next (proposal first): EXP-422, a land-exposure wind reduction over the grid with no tuning to Michael, read against
  the same stations (T1); then EXP-423, the surge run with only that change (T2). EXP-424 reads the forerunner at the
  far gauges to see if the deficit is basin-wide.
