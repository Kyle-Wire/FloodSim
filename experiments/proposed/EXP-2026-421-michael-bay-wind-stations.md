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
