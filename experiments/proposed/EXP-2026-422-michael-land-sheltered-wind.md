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
