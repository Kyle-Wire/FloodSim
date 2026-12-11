# P7 step 0: lidar-day flow ratio Q_L/Q2. NO-GO (10 Dec 2026, ~02:50Z)

`flight.py` finds the 3DEP work unit at each gauge from the USGS 3DEP Elevation Index, layer 27 "DEM - Source", taking
the newest collect_end where several overlap. It takes the NWIS daily mean flow over that work unit's collection window
(median; the index gives no exact flight day) and Q2 = rt1.q2Cfs, as build.mjs uses it.

| River | G3 error | bed deficit (m) | collection window | Q_L (m³/s) | Q2 (m³/s) | ratio |
|---|---|---|---|---|---|---|
| NY 04276842 | +1.12 | +1.72 | 2014-11-02..2015-05-08 | — (no NWIS daily flow: measurement-only station) | 35.68 | — |
| NH 010965852 | +0.74 | +0.67 | 2019-11-23..2020-04-23 | 3.087 | 21.37 | 0.145 |
| WV 03202750 | +0.60 | −0.03 | 2019-03-11..2019-04-16 | 2.410 | 114.97 | 0.021 |
| TN 03431060 | +0.54 | +0.23 | 2022-03-20..2022-03-21 | 4.545 | 233.61 | 0.020 |
| MN 05063398 | +0.48 | +0.54 | 2024-03-18..2024-05-06 | 0.739 | 43.89 | 0.017 |
| PA 01452000 | −0.04 | −0.12 | 2024-11-25..2024-12-07 | 0.232 | 87.36 | 0.003 |
| AL 0242354750 | −0.12 | +0.03 | 2025-01-08..2025-07-29 | 0.844 | 37.66 | 0.022 |
| CO 09143000 | −0.29 | −1.61 | 2024-09-06..2024-10-26 | 0.716 | 6.29 | 0.114 |
| SD 06402430 | −0.34 | −1.22 | 2018-04-27..2020-06-12 | 0.183 | 0.33 | 0.557 |
| CA 10265150 | −0.46 | −0.43 | 2022-06-04..2022-09-17 | 1.053 | 3.31 | 0.318 |

Spearman over the 9 sites with a ratio: ρ(ratio, bed deficit) = −0.38 and ρ(ratio, G3 error) = −0.47, both the wrong sign.

**NO-GO, per the P7 rule.**
- NY has no ratio.
- MN (0.017) and TN (0.020) are below AL (0.022). Only NH (0.145) clearly exceeds AL and PA.
- CA has the third-highest ratio of all, so G13F would carve CA deeper than NY, MN or TN.
- ρ is negative, not ≥ 0.5. The GPU was not used.

Caveats: most windows are weeks to months long (SD 778 days), so Q_L is a median flow, not the flight-day flow. The
3DEP ImageServer may serve another work unit where they overlap. Even taken at face value, the ratio does not
point the right way here.
What it says about the physics: the missing underwater channel at the high readers is not explained by the flow on
lidar day. At these sites Q_L/Q2 is 0.02–0.15, small everywhere, so the BED-3 flight-day depth is small too. The
measured bed deficit (0.2–1.7 m) is larger than a flight-day depth at about 2 % of Q2 would give. The deficit looks
like channel shape at the gauge (a pool, a control or a cut that lidar flattened) more than flight-day flow.
