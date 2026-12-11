# Cycle 2: what still holds MN and NH high with the surveyed bed in place (11 Dec 2026, CPU only)

Order: `control.py` (profiles, terms.csv) → `expect.py` → `sill.py` → `gap.py` → `check13.py` (all into control.json) → `chart.py` (control.png). maps.png by sill.py.
Inputs: finished G3, G13 and G36 K 1 runs, cached 1 m 3DEP, cached OSM, rt1. The line is the model's own channel (cheapest wet path), not the NHD stem, which runs up to 79 m off it. "Below" = downstream of the gauge.

**Rule (set before looking): a single identifiable control below the ±200 m reach explaining ≥ 0.25 m at both MN and NH is the next switch. Result: NOT MET.** No crossing, dam, weir, narrowing or outlet does it.

| | MN 05063398 | NH 010965852 |
|---|---|---|
| high-flow error, G36 K 1 | +0.32 | +0.56 |
| model water at +200 / +300 / +400 m minus the level measured *at the gauge* | +0.23 / +0.06 / −0.10 | +0.36 / +0.29 / +0.19 |
| last place the model water is above the measured gauge level | +330 m | +420 m |
| largest 30 m drop beyond +200 m, within 1 km | 0.27 at +450 (a bend; no crossing) | 0.34 at +410 (our carve ends, bed steps up 0.25) |
| first crossing below the gauge (OSM) | none | Castle Hill Road, +1,245 m |
| outlet stage ±0.5 m, effect at the gauge (1-D) | 0.00 | 0.00 |

1. **The excess is already there 200–400 m below the gauge, where we carved little or nothing.** Water there stands higher than the level measured at the gauge, so no change at the gauge reach alone can fix NH, and at MN it can fix at most part.
   It is spread along the reach, not one structure. The lidar bed simply stays high. The likely reading is that the missing depth continues downstream; there is no survey away from the gauges to prove it.
2. **MN's K 1 test was flawed: the carve has a break in it.** Between about 0 and +70 m the NHD stem loops into a side pocket, the sections follow it, and an uncarved sill is left at +40 m: 292.83 m, 0.8 m above the carved bed on either side. G36 K 1 water drops 0.35 m over it.
   So the earlier statement that "the surveyed bed does not fix MN" is not a fair test. The K 0.4 run has the same break. The break is in how `sectionCarve` follows the stem, so any stem carve (G1, G13) can have it.
3. **NY's gauge-position story holds.** At G3 the model water equals the measured level 60–70 m below the gauge point, the creek falls 1.8 %, and nothing beyond about +60 m reaches the gauge. The Fish Hatchery Road deck is at +75 m; G34 already showed opening it changes little.

## 1-D price list, and how far to trust it
A standard-step backwater on the model's own sections, channel n fitted on G3 only (MN 0.044, NH 0.053), then tested on runs it had not seen. Change from G3 at the gauge, 1-D vs 2-D reading cells:

| | G13 1-D / 2-D | G36 K 1 1-D / 2-D |
|---|---|---|
| NH | −0.16 / −0.16 | −0.20 / −0.16 |
| PA | −0.66 / −0.43 | −0.10 / −0.11 |
| MN | −0.13 / −0.11 | −0.34 / −0.19 |
| NY | −0.24 / −0.45 | −1.95 / −1.42 |

Good at NH. At MN the gauge agrees for G13 but +100 to +400 m is over-predicted 2 to 10 times, so MN numbers are upper ends. Not usable at NY.

## Expected change at the gauge from G36 K 1, written before any rerun (none has been run)
| case | MN | NH |
|---|---|---|
| (a) outlet moved 2 × l_bw down (1.7 km; 5.8 km) | 0.00 | 0.00 |
| (b) largest downstream hump in terms.csv shaved (+840 m; +660 m) | 0.00 | −0.01 to −0.02 |
| (b2) the +40 m break in the carve closed | −0.1; cannot exceed −0.14, because +200 m does not move | −0.02 (no break there) |
| (c) surveyed depth held to +600 m, break closed | −0.2 to −0.5 (1-D −0.51) | −0.3 (1-D −0.35) |
| (d) surveyed depth held to the outlet, break closed | −0.2 to −0.6 | −0.6 (1-D −0.60) |

(c) and (d) assume the gauge's bed deficit continues downstream. That is an assumption, not data. At PA the same change should cost at most about another 0.1 m (its deficit is only 0.2 m).

**Suggested next probe (needs the GPU; planned, not run):** close the break (carve along the lidar channel, not the raw NHD line) and SURVEY_REACH 600 on MN, NH and PA. SURVEY_REACH is already a setting; the break needs a code change behind an off switch. (a) and (b) are not worth GPU time.

## terms.csv (10 gauges, G3; plus G36 K 1 at MN, NH, NY, PA)
r = measured − model (mean over the high-flow measurements); no other column uses the measured stage. Cautions for the compressor:
- slope is a straight-line fit of the G3 bed over ±300 m; l_bw = depth/slope. At TN the slope is 0.0003, so l_bw is 14 km and runs past the outlet (flag `l_bw_past_outlet`; also NH G36). At NY, SD and CO l_bw is only 24–62 m (2–6 stations), so their hump and width terms are nearly empty.
- For G36 rows the bed line starts at the bottom of our own carve, so hump_m (MN 1.40, NH 1.03) mostly measures the carve's end, not a natural hump. The MN break at +40 m is not what that column shows.
- Widths are wetted widths, capped at 240 m. n = 10, with 9 terms: anything found here is a lead, not a result.
