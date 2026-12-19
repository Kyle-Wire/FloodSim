# FloodSim/EXP-2026-150: model creek shape and speed against USGS field measurements (T1, CPU, DEV)

Proposal: experiments/proposed/EXP-2026-150-usgs-field-measurements.md @ 4a7f416 (written before the pull). Kyle's OK for the
pull: 19 Dec 2026 19:25Z. Runs: -0039 (channel data), -0040 (gauge heights and first comparison), FLOOD-PHL-20261219-0041 (final;
adds unrounded medians, local slopes and the run's n; the ratios did not change). No GPU, no TEST or SEALED look.

**Verdict: no lead, read strictly; Red Clay misses by 0.003.** The line needs area ratio <= 0.7 or speed ratio <= 0.8 at >= 3 of 4
gauges, and the ratio to rank with e (|Spearman| >= 0.8). I read it as one ratio doing both.

| Model / USGS, medians | e (verified) | n | width, same level | area, same level | speed, same flow | missing bed |
|---|---|---|---|---|---|---|
| Pennypack 01467048 | +1.43 m | 3 | 1.26 | 0.94 | **0.26** | 0.10 m |
| Red Clay 01480015 | +0.62 m | 10 | 0.95 | 0.84 | 0.803 | 0.35 m |
| Manasquan 01408029 | +0.20 m | 9 | 3.03 | 1.07 | **0.68** | -0.15 m |
| Sicklerville 01410784 | +0.17 m | 9 | 3.80 | **0.44** | 0.95 | 0.63 m |

- Area: 1 of 4 gauges, Spearman +0.4. Speed: 2 of 4, Spearman -0.8 (the right way: slower where e is larger).
- Mixing the two ratios gives 3 of 4, and the speed ranking then passes. The wording allows that reading; the coordinator decides.
- **The speed ratio is not independent evidence.** Both sides use the same flow, so it is USGS area / model area, and the model's
  area is larger because its level is too high. It restates e. The same-level area is the independent part.
- Four gauges give a weak rank test.

## What it shows

- **Pennypack: the gauge section is about the right shape.** At USGS's level the model's ground holds 94 % of the measured area.
  USGS measured 1.5-1.7 m/s; the model runs at about 0.4 m/s because it stands 1.2-1.6 m higher and 150 m wide or more.
  Only 3 measurements fall in the model's flow range (1969, 1975, 2018).
- To carry the measured flow at the measured level, the model's section (n 0.045) needs a water slope of 0.003-0.005. The model's
  slope within 150 m of the gauge is 0.0009 at the 63.6 m3/s step and 0.0005 at the top step. So the model's water is
  held up from below, not at the gauge. No water slope was observed, so this is a model-side deduction.
- **Red Clay:** area 16 % small (about 0.35 m of bed) and water about 20 % slow. Both push the level up; neither is large.
- **Manasquan:** not a like-for-like section. USGS measured up to 1,000-1,200 ft downstream at a bridge about 27 m wide; the
  model's gauge section includes about 80 m of wet floodplain. Do not read the ratios as a fault.
- **Sicklerville:** USGS measured mostly 30-55 ft downstream, at a channel 5-10 m wide with 5-16 m2 of flow area. The model's section there is a wide
  shallow swale with little channel in it.

## Prediction, scored

- Pennypack area >= 30 % small: **wrong** (6 %). Pennypack speed <= 0.8x: right (0.26), but see the note on independence.
- Red Clay same sign and smaller: right. Width within 20 % everywhere: **wrong** (only Red Clay).
- "The bias sits in the hidden bed or roughness at the section": not supported at Pennypack.

## Method

- Data: USGS Water Data API, `channel-measurements` (flow, width, area, mean velocity) and `field-measurements` 00065 (gauge
  height), joined on the field visit. US public domain. Hashes in `usgs/source.json`; raw files are archived on THE-COW as dataset
  `usgs.field-measurements.dev4-gauges.20261219`, and every row used is in `out/exp150.json`.
- All measurements inside the model's step range (+-2 %) are used. Most measurements are below it.
- Level = gauge height + the datum used for scoring. Model level at a flow: linear in ln q between the steps, no extrapolation.
- Model width and area: the gauge section from EXP-147 on the run's own 2 m ground, the wet strip joined to the channel low.
- Missing bed = (USGS area - model area) / USGS width. Distances to the measured section are USGS's, mostly blank before 2010.
- Check: the same ratios on every creek section within 150 m (`*_150m`). Pennypack's area ratio falls to 0.76 there and Red Clay's is
  0.82, so the Pennypack shape result depends on which section is used (range 0.5-1.0).

Charts: `out/exp150-<site>.png` (black dots observed, blue line and red crosses model).
