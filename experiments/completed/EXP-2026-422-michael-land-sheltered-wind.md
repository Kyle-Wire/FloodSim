# EXP-2026-422: land-sheltered wind over the bays (directional upwind roughness), read at Michael's stations (DEV)  (short proposal, T1)

Model / component: FloodSim regional surge forcing      Owner (thread): "Check surge bay winds against stations"      Date: 17 Dec 2026      Status: Proposed
Champion commit: main (regional surge off by default)     Candidate branch/commit: claude/project-thread-25hf7v      Flood type: storm surge

1. **Question.** EXP-421 found the modelled landfall wind 1.5-2.1 x measured at all four St Andrew Bay stations (land
   upwind) and inside the 0.9-1.5 exposure band at Apalachicola (water upwind). The regional solve uses an
   open-water wind everywhere. Does the standard surge-model fix, reducing the marine wind by the roughness of the
   land upwind, bring the bay stations into the band without pushing the open-water stations out? Kills, if it fails:
   "the St Andrew Bay drawdown is an open-water wind blowing over sheltered water".
2. **Method, fixed now (no Michael tuning; every number from a source opened 17 Dec 2026).**
   - Land cover: ESA WorldCover 10 m 2021 v200 (CC BY 4.0, s3 esa-worldcover), read at 12 px per 1/96 deg cell.
   - z0 per class (m), from Yoon et al. 2014, NHESS 14, 3279, Table 2 (NLCD/LA-GAP values): tree 0.71 (mixed forest),
     shrub 0.12, grass 0.04, crop 0.06, built-up 0.55 (residential), bare 0.09, water 0.001, herbaceous wetland 0.11
     (coastal wetland), mangrove 0.55 (inland wetland), moss 0.04. Cell z0 = pixel mean (missing tiles = water).
   - Directional effective z0 (Westerink et al. 2008, MWR 136, 833, eqs. 13-14 as described there): 12 upwind
     sectors, all cells within 30 km upwind, weights falling with distance with length scale 6 km (taken as a
     Gaussian, sigma 6 km), each sector sampled on rays at -15..+15 deg every 5 deg, 1 km steps.
   - Reduction (ADCIRC user guide, wind stress page): f = (z0l/z0m)^0.0706 x ln(10/z0l)/ln(10/z0m), f in [0, 1],
     z0m = 0.018 Cd |W|^2 / g (Charnock), Cd = Garratt as now, linear between direction bins; the wind is only
     reduced, never turned. Stress then from the reduced wind. Applied to the whole blended wind (vortex and ERA5),
     as ADCIRC applies it to its input wind. No canopy rule (it acts on flooded forest only, not on gauge cells).
   - New option `landZ0` in `hybridForcing` (off by default: every run without it is bit-identical).
3. **Prediction.** Factor 0.5-0.75 at the St Andrew Bay stations for winds from N through E (forest and town
   upwind), 0.8-1.0 at Apalachicola pier and Cedar Key for winds off the water. Landfall ratio drops from 1.5-2.1 to
   0.9-1.4 at the bay stations. Forerunner ratios (1.0-1.8 now) fall 10-30 %; Cedar Key may drop under 0.9.
4. **Test and pass line.** T1, DEV only, `bay-wind.mjs --land-z0 <file>`, same stations, windows and mechanical fix as
   EXP-421. PASS if (a) landfall speed ratio inside 0.9-1.5 at >= 3 of the 4 St Andrew Bay stations, and (b) both
   Apalachicola stations stay >= 0.9 at landfall, and (c) the forerunner ratio stays >= 0.9 at >= 5 of 7. If (a)
   fails the idea is dropped; if (a) passes and (b) or (c) fails the method over-reduces open water and is not run on
   the surge (EXP-423 is not launched).
5. **Cost.** Build of the z0 field ~5 CPU min, read seconds. Standing approval 12 Dec (T1, CPU, DEV, < 1 h).
   If it passes: EXP-423 (T2, the Michael surge with only this change, ~17 min on 4 cores, its own proposal).

## Result (append only, never edit the lines above)
17 Dec 2026 ~03:25Z, cloud CPU (z0 build 6 s, read seconds), branch claude/project-thread-25hf7v. Code: `landFactor`
and the `landZ0` option in `hybridForcing` (off by default; regional surge tests all pass with the option absent),
`build-land-z0.py`, `bay-wind.mjs --land-z0`, `run-regional.mjs --land-z0`. Tables `benchmarks/surge/results/exp422/`.
Effective upwind z0 at the stations ranges 0.01 (Gulf side) to 0.6 (KAAF, KECP inland); Panama City 0.4-0.5 for wind
from N to E.

| window | station | 421 ratio (open water) | 422 ratio (land z0) | in band? |
|---|---|---|---|---|
| landfall | Panama City | 2.1 | 1.2 | yes |
| landfall | PC Beach | 1.9 | 1.0 | yes |
| landfall | Tyndall KPAM | 2.1 | 1.4 | yes |
| landfall | NW Fla Beaches KECP | 1.5 | 0.8 | no (low) |
| landfall (15-18Z) | Apalachicola pier | 1.16 | 0.92 | yes |
| landfall (15-18Z) | Apalachicola airport KAAF | 1.32 | 0.88 | no (low) |
| forerunner | Cedar Key / Apalachicola / PC / PCB / KPAM / KECP / KAAF | 1.01 / 1.33 / 1.56 / 1.72 / 1.83 / 1.35 / 1.64 | 0.84 / 0.92 / 0.78 / 0.89 / 1.03 / 0.61 / 0.88 | 2 of 7 >= 0.9 |

**FAIL: (a) PASS (3 of 4 bay stations in band), (b) FAIL (KAAF 0.88 < 0.9), (c) FAIL (2 of 7 >= 0.9, 5 needed).** By
the line the method over-reduces open water and is not run on the surge. Prediction: bay factor 0.5-0.75 HELD
(0.51-0.67 at landfall, KECP 0.51); landfall ratio 0.9-1.4 HELD at 3 of 4; forerunner falls 10-30 % MISSED (falls 16-55 %,
Cedar Key and five others under 0.9).

What it shows: land sheltering is the right size for the St Andrew Bay landfall wind (2 x high becomes 1.0-1.4), but
applied to the whole wind it also cuts the ERA5-led forerunner and the open-water landfall wind below what the
stations measured. ERA5's 10 m wind at the coast already carries land roughness (its 0.25 deg cells mix land and
water), so reducing it again counts the land twice; the parametric vortex is an open-water wind by construction.
Next (own proposal, before any run): EXP-423, the same reduction on the vortex share only (weight w of the blend),
same stations and line. No reduction numbers change.
