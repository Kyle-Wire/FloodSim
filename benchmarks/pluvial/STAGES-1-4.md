# Street ponding under the Model Development Standard v1.0: Stages 1-4 (11 Dec 2026)

New owner thread: "Improve street ponding under the new standard" (takes over from "Close near-house flood gaps").
Written from the record only; no model run, no held-out read. Sources: this repo's STATUS.md, MODEL_SPECIFIC_RULES.md,
`benchmarks/pluvial/FASTLOOP.md` (A1-A11, PAUSE), `figures/two-storms-rows.csv` (DEV storms 30 Oct 2025 and
20 Aug 2026 only), the street sandbox record (`benchmarks/physics/street/`), and the papers named in Stage 3.

## Stage 1: the problem, reproduced from the baseline rows

- Champion: `main` c605000, every switch at its default (2 m solver, synthetic drains, roofs to sewer). PR 67 (NYC DEP
  basins on by default) is open and changes the NYC champion once merged.
- Baseline, recomputed from the stored rows (A4 score, 19 site-storm rows; Ocean Pkwy August has no A4 row):
  12 rows too deep by more than 2 in, 5 too dry, 2 within 2 in. Median miss 3.5 in (Aug) and 4.1-4.8 in (Oct);
  wet/dry right 3-4 of 10. The model barely changes between storms (< 1 in at 7 of 9 sites).
- Classification (Standard §4, Stage 1): **input** (drain positions: FLD-E3, assumed grates recall 0.31 of real
  basins), **physical-model** (grate intake law), **geometry/discretization** (2 m cell averages kerbs and gutters,
  F22), **measurement/validation** (FloodNet open data lists events only: 9 of 10 zeros unconfirmed; sensor reads
  above the sidewalk at a sign post; publisher's low-point height H), **input** (radar burst ~25 % weak at gauges).

## Stage 2: diagnosis (facts, then suspicions)

![Stage 2](figures/08-stage2-diagnosis.png)

Facts:
1. Two groups pull opposite ways. Too deep: Linden (both storms), Utica, Gun Hill, 51st, E 108th, W 125th. Too dry:
   Wallabout (both), 133rd (Aug), Bell (Oct), Ocean (Oct). One global knob cannot fix both.
2. Of the 12 too-deep rows, 7 rest on a sensor zero that is not confirmed. Too-deep rows with a wet or confirmed
   reading: Linden Aug (12.2 vs 2.7), Utica Oct (11.2 vs 5.0), Gun Hill Aug (5.2 vs 2.4), 51st Oct (4.0 vs 1.1),
   51st Aug (3.5 vs confirmed 0). Verdicts lean on these and on the too-dry rows (all wet readings).
3. The model wets early at 8 of 10 wet-sensor rows (8-35 min; Wallabout and 51st in October hours early from light
   morning rain), while radar rain is only 2-8 min early. Bell is on time in both storms.
4. Linden: drains off 22.5 in, assumed drains 12.2, real basins on the same pipes 5.2 (Oct S1); positions carry
   6.3 of 6.5 in; outfalls carry none. Gun Hill and E 108th: real basins moved only 0.55 and 0.39 in.
5. Wallabout: ~65,000 m2 drains to the dip; dip grates took 881 m3 in August, none full, no surcharge.
6. Utica and Bell: synthetic manholes surcharge (1,000-2,400 s); Utica's dip holds ~8 in before spilling.
7. Our grate law (`src/drainage.js` `inletFlow`, A 0.2 m2, P 2 m, Cw 0.5, Co 0.6) on the Sheffield rig
   (PV-SS10, 8-11 mm) takes 1.5-1.6x MORE than measured; against Xia's law as fitted on Brooklyn FloodNet it takes
   3-5x LESS from a thin film and ~2x MORE from a pond over ~5 cm.

Suspected, not shown: that wrong positions also cause the early wetting (a dip with no grate in it fills with light rain).

## Stage 3: research (sources opened 11 Dec 2026)

- Annis, Badas, Mascaro 2026, *Adv. Water Resour.* 209:105223 (Brooklyn FloodNet, LISFLOOD-FP 1 m, real DEP inlet
  positions, Xia et al. 2022 inlet law Q = k u A Fr^-0.816, A 0.4 m2, one coefficient k 0.302 -> 0.226). RMSE
  0.05-0.13 m, peak timing within ±23 min, transfers to Henri/Ida without retuning. Closest published analogue:
  real positions + 1 m + one inlet coefficient. Their effective area works out to roughly half of ours.
- Gómez, Russo, Tellez-Alvarez (Urban Water J., manuscript NURW-2018-0150.R2; upcommons.upc.edu): orifice Cd of a
  real grate is not 0.6; inflow studies report 0.1-0.2; use grate-specific values. Our Co is 0.6.
- Martins et al. 2018, *Water Resour. Res.* 54:6408 (doi 10.1029/2018WR022782): at 7-15 mm over grates, measured
  inflow exceeded a 2D model by 9 % (weir-to-orifice transition at void edges); effective perimeter and area are hard
  to define at low depth. So the thin-film evidence is mixed: lab rigs and the field fit point different ways.
- Rubinato et al. 2017 (Sheffield rig, our PV-SS10): calibrated weir C_i 0.54, equal to Cw 0.36 on our weir length.
- Bertsch et al. 2017 *Water* 9:925 (kerb-line placement, fails here on precision); FloodNet design report (USDOT
  ROSAP 59897: ultrasonic on sign posts 7-11 ft up).
- Disagreement kept open: thin-film capture (lab vs field fit). Agreement: our deep-pond intake is high.

## Stage 4: competing hypotheses

| # | Hypothesis (class) | For | Against | Kill test (cheapest) |
|---|---|---|---|---|
| H1 | Inlet positions wrong (input) | Linden 6.3 of 6.5 in; recall 0.31; corner rule 0.63 on 30 boxes | Gun Hill, E 108th moved < 0.6 in with real basins | CPU replay: assumed vs corner vs real (EXP-2026-201) |
| H2 | Intake too high in ponds (physics) | Xia fit ~0.5x, Gómez Cd 0.1-0.2, PV-SS10 1.5x high | Would deepen Linden further; F15's Cw 0.32 failed a SWMM-continuity row | Only worth testing if drains-off can reach the too-dry sensors (201 arm P2), then EXP-2026-202 |
| H3 | Thin films taken too slowly -> early wetting (physics) | Fact 3; Xia fit | Sheffield lab says we take too much; Bell on time | 201's timing read: if real positions remove the early wetting, H3 loses its support |
| H4 | Downstream capacity / combined sewer state (input/BC) | Surcharge at Utica, Bell; pipes start empty | Wallabout not surcharged, grates not full | Drains-off bound (201 P2); antecedent fill later at Utica |
| H5 | 2 m grid loses kerbs and gutters (discretization) | Position-sensitive scores at 6 of 10; Annis at 1 m | R1 1 m runs never ran; compressor forecasts small | 1 m on 2-3 sites after H1 settles |
| H6 | Rain burst weak (input) | 0.74 at gauges | Would deepen the too-deep group; rule says not first | Rescale only in the final combined check |
| H7 | Scoring and sensor (measurement) | Unconfirmed zeros; post-mounted sensor; H datum | Too-dry rows are real wet readings | Lean verdicts on wet or confirmed rows |

Order chosen: H1 first, with a drains-off bound that decides whether H2/H4 can matter at the too-dry sites.
First experiment: `experiments/proposed/EXP-2026-201-inlet-sets-cpu.md`.
