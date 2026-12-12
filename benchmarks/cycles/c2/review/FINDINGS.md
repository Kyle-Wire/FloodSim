# Cycle 2 review: inflow distance, and BED-3 against measured channels (11 Dec 2026)

CPU only, on the finished G3 runs and open USGS data. No model was run. Everything is in `review.json`.

Order: `spinup.py`, `spinup2.py` (review-A.json, spinup.png), then `bed3meas.py`, `bed3pred.mjs`, `bed3score.py`
(review-B.json, review.json, bed3.png).

## A. Is the inflow too close to the gauge?

**By the rule as written, SD triggers; CO and PA do not. But the test mostly reads steps in the bed, and a missing-momentum
effect has the wrong sign to explain a low reading.** G3 top flow, distances in metres along the model's own channel.

| River | G3 error | up, planned | up, measured on the channel | straight line | reach slope | L_su | up / L_su | L_su with a 50 / 100 / 150 / 200 m window | same test started lower down, median | momentum spin-up, 95 % | velocity head (m) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SD 06402430 | -0.34 | 183 | 50 | 67 | 0.0164 | 70 | 0.71 | 70 / 380 / 380 / 370 | 55 | 40 | 0.02 |
| CO 09143000 | -0.29 | 271 | 190 | 148 | 0.0517 | 90 | 2.11 | 90 / 590 / 600 / 600 | 60 | 66 | 0.20 |
| PA 01452000 | -0.04 | 366 | 390 | 404 | 0.0018 | 100 | 3.9 | 100 / 260 / 450 / 470 | 145 | 305 | 0.09 |
| WV 03202750 | +0.60 | 710 | 560 | 567 | 0.0022 | 160 | 3.5 | 70 / 80 / 160 / 140 | 405 | 570 | 0.16 |
| MN 05063398 | +0.48 | 783 | 710 | 627 | 0.0030 | 200 | 3.55 | 50 / 310 / 310 / 290 | 210 | 215 | 0.05 |
| NH 010965852 | +0.74 | 1000 | 860 | 719 | 0.0012 | 980 | 0.88 | 980 / 930 / 940 / 750 | 255 | 335 | 0.01 |
| CA 10265150 | -0.46 | 1000 | 930 | 842 | 0.0075 | 250 | 3.72 | 250 / 340 / 170 / 160 | 115 | 101 | 0.03 |
| AL 0242354750 | -0.12 | 1000 | 980 | 801 | 0.0015 | 60 | 16.33 | 60 / 80 / 80 / 150 | 85 | 440 | 0.05 |
| NY 04276842 | +1.12 | 1000 | 990 | 802 | 0.0247 | 60 | 16.5 | 60 / 210 / 350 / 380 | 50 | 143 | 0.27 |
| TN 03431060 | +0.54 | 1000 | 1170 | 1033 | 0.0013 | 70 | 16.71 | 70 / 100 / 110 / 120 | 150 | 850 | 0.04 |

Slope = least squares over max(50 m, 3 x bankfull width). L_su = the first window within 10 % of the reach slope.

1. **SD, rule triggered:** L_su 70 m against 50 m of channel. It is close: with the planned 183 m it would not trigger.
   The inlet really is nearer than planned: 183 m planned, 67 m in a straight line, 50 m on the channel line (the inflow
   point sits 30 m off that line, so read 50-70 m). CO is also nearer (271 planned, 190 on the channel).
2. **The result depends on the window.** With 100-200 m windows SD and CO both trigger (370-600 m), and PA triggers at
   150 and 200 m. The test is not stable enough to carry a decision alone.
3. **It does not isolate the inlet.** Started from points 400 m or more below the inlet, where there is no spin-up, the same
   test needs a similar length (median 50-405 m). Beyond 500 m only 2-22 % of windows are within 10 % of the mean slope.
   At no short-inflow site does the slope settle and stay settled up to the gauge.
4. **The sign is wrong.** Water that enters with no momentum needs extra head to speed up, so it stands higher near the
   inlet, not lower. Flow at all ten gauges is subcritical (Froude 0.12-0.94), where the level is set from downstream. The
   most it could add is about one velocity head: SD 0.02 m, CO 0.20 m, PA 0.09 m. This is an argument from hydraulics,
   not a run.
5. The three errors are SD -0.34, CO -0.29 and PA -0.04 m. PA is not meaningfully low. CA reads lowest of all (-0.46)
   with 930 m of inflow distance. Across the ten, distance and error do not line up (Spearman 0.43, p 0.21).

**Proposed, as the rule requires (not run):** rebuild SD with the inlet at least 1 km above the gauge (the mapped stem
reaches 7.4 km up), G3 otherwise unchanged. My expectation, written now: the SD error moves less than 0.05 m. Low priority.
It does fix a set-up fault (the inlet is nearer than planned), so it is worth doing when SD is next rebuilt anyway.

## B. BED-3 against the measured channel

**BED-3 runs deep: about 1.3 x the measured mean depth near bankfull and 1.7 x at low flow (medians). Width is closer.
Its errors do not line up with the G3 errors.** The ten gauges were held out of BED-3's training.

Measured = HYDRoSWOT plus USGS channel measurements, one row per visit. Ratios are BED-3 / measured at each measurement's
own flow, median per site. Near bankfull = 0.5-1.5 x the 2-year flood. Low = lowest quarter of flows.

| River | G3 error | BED-3 at the 2-year flood, W m / D m / A m2 | measured near bankfull, W / D / A | ratio near bankfull, W / D / A (n) | ratio at low flow, W / D / A (n) | true bed deficit (m) |
|---|---|---|---|---|---|---|
| NY 04276842 | +1.12 | 17.6 / 1.49 / 26.2 | 15.1 / 1.18 / 17.4 | 1.24 / 1.16 / 1.32 (4) | 1.03 / 1.23 / 1.93 (14) | +2.66 |
| NH 010965852 | +0.74 | 15.0 / 1.38 / 20.8 | 10.9 / 1.32 / 15.3 | 1.41 / 1.05 / 1.40 (4) | 1.45 / 1.98 / 2.76 (32) | +1.09 |
| WV 03202750 | +0.60 | 36.0 / 2.25 / 81.2 | 31.7 / 1.66 / 52.7 | 0.95 / 1.15 / 1.09 (2) | 0.94 / 1.62 / 1.55 (23) | +0.69 |
| TN 03431060 | +0.54 | 53.5 / 2.72 / 145.3 | 40.5 / 3.25 / 131.9 | 1.22 / 0.83 / 1.06 (3) | 1.04 / 2.13 / 2.21 (32) | +0.44 |
| MN 05063398 | +0.48 | 23.5 / 2.06 / 48.3 | 17.8 / 1.37 / 24.2 | 1.13 / 1.36 / 1.62 (6) | 1.05 / 1.86 / 2.14 (24) | +1.18 |
| PA 01452000 | -0.04 | 33.1 / 2.05 / 67.7 | 48.8 / 0.95 / 46.5 | 0.68 / 1.82 / 1.20 (3) | 0.80 / 1.69 / 1.30 (30) | +0.20 |
| AL 0242354750 | -0.12 | 18.3 / 1.73 / 31.7 | 31.2 / 1.23 / 34.2 | 0.76 / 1.55 / 1.06 (2) | 1.02 / 1.09 / 1.10 (34) | +0.46 |
| CO 09143000 | -0.29 | 10.1 / 0.59 / 5.9 | 17.2 / 0.29 / 4.3 | 0.58 / 1.90 / 1.16 (7) | 0.64 / 0.98 / 0.58 (19) | -1.23 |
| SD 06402430 | -0.34 | 5.9 / 0.71 / 4.2 | 2.8 / 0.26 / 0.7 | 2.00 / 2.99 / 5.75 (15) | 2.54 / 3.53 / 10.32 (19) | -1.26 |
| CA 10265150 | -0.46 | 7.3 / 0.62 / 4.6 | 5.1 / 0.56 / 3.0 | 1.24 / 1.00 / 1.34 (13) | 1.07 / 1.56 / 1.68 (16) | -0.03 |

| BED-3 ratio against G3 error | Spearman | p |
|---|---|---|
| low rW | -0.08 | 0.83 |
| low rD | +0.12 | 0.75 |
| low rA | +0.24 | 0.51 |
| low dMiss | +0.00 | 1.0 |
| bankfull rW | +0.12 | 0.74 |
| bankfull rD | -0.41 | 0.24 |
| bankfull rA | -0.15 | 0.69 |
| bankfull dMiss | +0.24 | 0.51 |
| (reference) true deficit | +0.84 | 0.002 |
| (reference) bankfull rD vs true deficit | -0.41 | 0.24 |

(rW, rD, rA = width, depth and area ratio; dMiss = measured minus predicted mean depth. The last two rows are references.)

1. **No line-up.** None of the eight pairings passes (largest 0.41, p 0.24; the bar set beforehand was 0.65). The surveyed
   bed deficit still explains the G3 errors far better (0.84).
2. **The depth error could not have caused a G3 error anyway.** G3 does not carve: it takes only BED-3's width, for the
   smooth-channel footprint. Width against G3 error is +0.12.
3. **Where it matters is the carve.** Four of the five rivers that read low (PA, AL, CO, SD) are where BED-3 is most too
   deep near bankfull (1.6-3.0 x). At PA, AL and CO it is also too narrow (0.6-0.8), so the area comes out about right
   (1.1-1.2) in the wrong shape. This fits G13, the BED-3 carve, making PA and AL worse (PA -0.04 to -0.49, AL -0.12 to
   -0.26). Four rivers is a pattern to test, not a result.
4. **At the high readers BED-3's size is fair** (NY, NH, WV, TN, MN: depth 0.8-1.4 x near bankfull). The bed error there is
   where the lidar surface sits, not how big BED-3 thinks the channel is: a size model cannot see it.
5. **SD is outside its range:** 3.0 x too deep and 5.8 x too big in area, for a creek whose 2-year flood is 0.3 m3/s.

Limits: 2-4 near-bankfull measurements at NY, NH, WV, TN, PA and AL. Measurements are made where wading or a bridge
allows, not always at the gauge section, and span decades. Max depth was measured near bankfull at MN and NY only (one
each, BED-3 1.39 x and 1.19 x). My first pass counted visits that appear in both sources twice, because the two write
dates differently; fixed before these numbers, and the conclusions did not change.
