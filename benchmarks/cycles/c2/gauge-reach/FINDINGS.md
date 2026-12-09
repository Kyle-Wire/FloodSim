# Cycle 2 gauge-reach check: findings (9 Dec 2026)

CPU only. Scripts: `reach.mjs` (reach.json, README.md table), `profile.mjs` (profile.json), `reach-chart.py` (reach.png).
Inputs:
- the scored G3 runs, using their max water-surface and max-depth grids (the top step)
- rt1.sections.gauge
- cached 3DEP lidar
- cached USGS channel measurements
- USGS site metadata in sites.rdb (from waterservices.usgs.gov, public)

1. **Datum is not the cause.** All ten gauges are NAVD88 (alt_datum_cd). The scorer adds alt_va × 0.3048 to the gage height
   with no conversion. That is right for these sites, but build.mjs never checks alt_datum_cd, so an NGVD29 site would
   enter wrong. A guard should be added before new sites go in.
2. **Bed deficit tracks the error (Spearman 0.84, n = 10).** Bed deficit is the lowest lidar ground in the gauge section
   minus the lowest water level USGS has measured there. It is positive at MN (+0.54 m), NH (+0.67), TN (+0.23) and
   NY (+1.72), so the model's ground there sits above water that has actually been measured. It is about zero or negative
   at the five sites that read low or near zero (CO −1.61, SD −1.22, CA −0.43, PA −0.12, AL +0.03). WV (−0.03) is the
   exception among the high readers.
   - G3 does no carve at these sections: the model's lowest ground equals raw lidar at all ten.
   - Lidar returns the flight-day water surface, not the bed. So wherever the creek was wet on the flight day, the model's
     channel is missing what lay below that surface.
   - Flow area below the measured water level, model over measured: MN 0.32, NH 0.74, TN 0.71, NY 0 (Spearman −0.58).
     The model channel is too small to carry the measured flow at the measured level. The high-reading sites with ratio
     ≥ 1 are WV (1.35), CO (12), SD (25) and CA (2.5).
   - CO, SD and CA read low. Their model channel is far bigger than the measured one at the gauge, which fits a control
     at the gauge (a weir or flume; CA is "HOT C A FLUME") that the model does not have.
3. Width (0.07), velocity (0.30), distance to the outlet (−0.15; every gauge is 2.0–3.7 km above a free outfall) and the
   ratio of water-surface slope to ground slope (0.45, n = 8) do not track the error.
4. **Along the creek (profile.json, chart bottom row):**
   - **NY:** the creek is steep (1.35 %). The nearest ground at or below the lowest measured stage is 60 m downstream of
     the NWIS gauge point, and the model's top-step water there is 66.66 m against a measured top of 66.68 m (−0.02).
     NY's +1.12 m is most likely the gauge point's position along the creek: NWIS coordinates are approximate, and each
     10 m is worth about 0.13 m on this slope. It is not the model's hydraulics.
   - **NH and TN:** the lidar bed lies 0.2–0.7 m above the lowest measured stage for 230–250 m around the gauge, so the
     channel below the flight-day water is missing along the whole reach.
   - **MN:** there is a 1.5 m hump in the lowest ground from the deck (15 m upstream of the gauge) to about 80 m below
     it. It looks like road fill left in the lidar under or around the County Road 27 crossing.
   - **WV:** the model's water is held up until a 1.5 m drop about 200 m below the gauge, with no matching drop in the
     ground. Something in the model ponds the reach there; not yet identified.
5. Test launched (16:57Z): **G13 = G3 + the G1 flight-day carve (bedFlight 0.1)** on NY, NH, MN, WV, TN, AL, PA and CA.
   G1 was only ever scored without G3's channel roughness. Pass rule, written before scoring: median |error| over the
   sites run improves by at least 0.10 m against G3, and no site grows by more than 0.30 m. G1 lowers the gauge-section
   bed at NY by 0.84 m and at WV by 1.3 m.

Not done: checking the NY gauge position against the USGS station description, and finding the WV hold-up at +200 m.

## P5 result: G13 = G3 + flight-day carve, 8 rivers (ALL_DONE 23:09Z, verdict DROP)

fast/results/20261209_230946. Site error at high flow (m), G3 → G13:

| River | G3 | G13 | change in miss |
|---|---|---|---|
| NY 04276842 | +1.12 | +0.72 | −0.40 |
| NH 010965852 | +0.74 | +0.56 | −0.18 |
| MN 05063398 | +0.48 | +0.42 | −0.06 |
| WV 03202750 | +0.60 | +0.58 | −0.02 |
| TN 03431060 | +0.54 | +0.52 | −0.02 |
| AL 0242354750 | −0.12 | −0.26 | +0.14 |
| PA 01452000 | −0.04 | −0.49 | +0.45 |
| CA 10265150 | −0.46 | −0.60 | +0.14 |

Median |error| over the 8 rivers went 0.508 → 0.540 m (gain −0.032, needs ≥ 0.10). The worst growth was 0.451 m at PA
(limit 0.30). **DROP.** There were no land-cover faults. PA's first attempt timed out ("not ready after 10 min",
22:07Z), and the built-in retry completed it cleanly.

8. The carve lowers every river, about 0.02–0.45 m. That helps only where the lidar bed sits above water that USGS has
   measured: NY and NH most, MN a little. At WV and TN it barely moves the level; their excess is a hold-up downstream (WV)
   or along the whole reach (TN), not the bed at the gauge. Where the lidar already reaches the low water (AL, PA, CA), it
   digs too deep. So a uniform flight-day carve is the wrong shape. The candidate is a carve applied only where the
   lidar shows no channel below the flight-day surface, and it needs a test the model can run without gauge data (for
   example, the lidar's lowest ground along the reach compared with a BED-3 depth floor). Not designed or run.

## P6 step 0: would the G5 flatOnly gate tell the sites apart? No, so G135 was not run (9 Dec 2026, 23:25Z)

`flatgate.mjs` applies the gate (sectionCarve with flatTol, FloodSim fba6e65) to cached 1 m 3DEP lidar. It works along the
NHD stem every 5 m over ±300 m around each gauge, using the stem's BED-3 bankfull W and D at the gauge's drainage area,
and reports the share of stations the gate calls hydro-flattened:

| River | G3 error | flatTol 0.02 | **0.05 (G135)** | 0.10 |
|---|---|---|---|---|
| NY 04276842 | +1.12 | 0.22 | **0.42** | 0.69 |
| NH 010965852 | +0.74 | 0.52 | **0.76** | 0.90 |
| MN 05063398 | +0.48 | 0.17 | **0.34** | 0.51 |
| WV 03202750 | +0.60 | 0.20 | **0.61** | 0.88 |
| TN 03431060 | +0.54 | 0.79 | **0.84** | 0.89 |
| AL 0242354750 | −0.12 | 0.15 | **0.36** | 0.58 |
| PA 01452000 | −0.04 | 0.30 | **0.61** | 0.80 |
| CA 10265150 | −0.46 | 0.72 | **0.94** | 0.97 |

9. **The gate cannot separate the high readers from the controls at any tolerance.**
   - CA, which reads low, is among the flattest at every tolerance. PA matches WV, and AL matches NY and MN.
   - G135 would therefore carve AL, PA and CA about as much as NY and MN, which is how G13 failed.
   - Flatness of the lidar across the channel is not the signal. Finding 2's signal is how high the lidar bed sits
     relative to the water actually measured, and the model cannot know that without gauge data.
   - A gate that needs no gauge data has still to be found. One idea to try on the CPU next: compare the lidar's lowest
     ground at each station with a regional low-flow depth (BED-3 depth at the flight-day flow vs the bankfull depth).
