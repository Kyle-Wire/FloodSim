# EXP-2026-616: Does the 1 m tide-reach screen put tidal flooding where FloodNet measured it?  (short proposal, T1)

Model / component: FloodSim tide edge on land (sea-level rise), report rule clause 1   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `nyc-ny`. Capability: `nyc-ny.flood-slr` Gate C (science plan) / D (T1).   Champion: none (no engine run)   Flood type: sea-level rise

Background. The proposed report rule (`benchmarks/slr/REPORT-RULE.md`) says ground is reached by a tide at level W only
if its 1 m connected spill level S is at or below W, and low ground with S > W is "never shown as tidal flooding"
(drains, gates and culverts not modelled). Nothing measured has tested that yet. The tidal thread's triage
(`benchmarks/tidal/triage/onset.csv`, DEV days only: TEST and SEALED episodes and a day either side dropped) gives, for 23
FloodNet sensors that flood on dry-weather high tides, the gauge level z0 (m NAVD88 at the named gauge) that best
separates high tides with a flood from those without, and its critical success index (csi).

1. **Question.** At each sensor's street low point (lowest 1 m lidar cell within 10 m of the sensor), is the 1 m spill
   level S (EXP-613 whole-mosaic connected fill, rebuilt here unchanged) the level at which the tide floods it?
   Residual r = S − z0 (m; model minus observed; positive = the screen says the tide needs to be higher than it
   actually is = a missed flood). Baseline: bathtub, r_b = z_low − z0 (ground at the low point). Primary set: the 14
   sensors with csi ≥ 0.4 (one tide threshold explains them); the 9 with csi < 0.4 are shown, not scored.
   Negative check: every FloodNet sensor in the box that never logged any event (any weather) and whose S is below the
   highest DEV-day high water at its nearest gauge (CO-OPS 2021-2026 high/low, TEST/SEALED days dropped) is a false
   alarm of the screen.
   Kills: H-616a "over-land spill sets the tide onset in NYC" if it fails; then the main path is the drains (tide
   backing up storm sewers to street grates, which FloodSim's tidal thread already sees), and clause 1's "never shown"
   is wrong for drained low ground.
2. **Prediction (written before any run).** H-616a fails: at least half of the 14 have S − z0 > 0.15 m (water arrives
   below the over-land spill, through the drains; Hamilton Beach, Howard Beach and Broad Channel streets sit in
   bulkheaded blocks). Bathtub is closer: median |r_b| ≈ 0.15 m vs median |r| ≈ 0.3 m. Negative false alarms are few
   (< 10 % of never-wet sensors with S below the highest high water), because sensors that never flood mostly sit high.
3. **Test.** T1 (a measured onset against the screen), cloud CPU: `benchmarks/slr/northeast/reach1m.py --box nyc`
   (unchanged; EXP-613 numbers must reproduce) then `exp616_floodnet.py` reading the saved z and f mosaics at the
   sensors. Bucket: DEV (onset.csv is built from DEV days only; no TEST/SEALED day is read).
   Residual table `results/exp616-residuals.csv` + `.meta.json` (physlib format; group = neighbourhood, the
   independent unit since nearby sensors share a drain network and gauge); the gate is run in gridzip-lab
   (Protocol 54S, written before the gate is run).
4. **Pass line.** H-616a PASSES if |S − z0| ≤ 0.15 m for at least 10 of the 14 (0.15 m allows ~0.1 m gauge-to-street tide
   difference and lidar error) AND the screen's false-alarm share among never-wet sensors with S below the highest
   high water is under 20 %. Otherwise FAIL: clause 1 gets a drain-path class proposed (bathtub-only low ground with
   storm drains to tidal water = "may flood through drains"), and the bathtub baseline's score says how good that class
   would be. If bathtub beats the screen on the 14, the screen is not the onset predictor in NYC.
5. **Cost.** ~20 min cloud CPU (3.8 GB of 1 m tiles, 4 min fill), 0 GPU. Standing approval (rule 9). No run id (cloud
   container; the catalog is on THE-COW).

## Result (append only, never edit the lines above)
16 Dec 2026 ~18:20Z, cloud CPU, branch claude/project-thread-825n73. `reach1m.py --box nyc` rerun reproduced EXP-613
exactly (regions and spot checks identical). `northeast/exp616_floodnet.py` (low point = lowest 1 m cell within 10 m).
Files `northeast/results/exp616-sensors.csv`, `exp616-negatives.csv`, `exp616-result.json`, residual table
`exp616-residuals.csv` + `.meta.json`; chart `results/exp616-floodnet-onset.png`.

**FAIL by the line: 6 of 14 within 0.15 m** (need 10). Median S − z0 +0.04 m, median |S − z0| 0.23 m. Bathtub baseline:
4 of 14 within 0.15 m, median |z_low − z0| 0.17 m, median −0.17 m (streets flood with the tide 0.17 m above their low point).
The 14 split cleanly into two kinds, by neighbourhood:
- **Hamilton Beach (6 sensors): the land path sets the onset.** S − z0 = −0.03 to +0.08 m at all six (bathtub −0.16 to
  −0.46). Clause 1 is right here, to a few centimetres.
- **Rockaway bay side (6: Beach Channel Dr at Beach 35 / 38 / 59 St, Beach 84 St ×2, Church Rd): floods 0.29-0.58 m
  below the land path.** All six sit in hollows (0.49-0.91 m below their spill). The tide is getting in some other way:
  the storm drains (what the tidal thread sees at Beach 35). Clause 1's "never shown as tidal flooding" is wrong there.
- Shown, not decisive: Ditmars (Bronx) −0.18 m, Brookville / Snake Rd 1 −0.50 m: both low points are in or at the creek
  (distance to tidal water 0-14 m), so the 10 m radius picks the channel, not the street.
- The 9 weak (csi < 0.4) sensors: four Staten Island Mapleton / Kiswick sensors all at z0 2.18 m on Kings Point (one
  threshold does not explain them); not read further.
Negatives: 172 never-wet FloodNet sensors in the box; the screen calls 2 reached (1.2 %; 2 of the 22 that sit within
0.5 m of the highest high water), bathtub 6. Both alarms were scored on Kings Point's high water in eastern Jamaica Bay,
where the water does not come from the Sound (gauge-choice fault, EXP-619). The second leg of the line as written
("share among never-wet sensors with S below the highest high water") is 1 by definition whenever there is an alarm; the
intended reading (share of never-wet sensors called reached) is 1.2 %, under 20 %. The verdict is FAIL on the first leg
either way.
Prediction scored: "at least half (7) high by > 0.15 m" missed narrowly (6); "bathtub closer" right on the median (0.17 vs
0.23) but not on the count (4 vs 6 within tolerance); "few false alarms" right.
Gate (gridzip-lab Protocol 54S, `physlib.residuals.gate`, group = NTA): no lead. Hollow depth (bath_gap) ρ 0.81 and
behind-spill ρ 0.83, but group-aware p 0.75 / 0.71 with 6 neighbourhoods; planted power 0.33, so "not found" is weak.
The split is a neighbourhood difference the table cannot test by chance alone; EXP-620 tests a mechanism instead.
Next: EXP-619 (gauge by water path), EXP-620 (catch basins vs the two kinds). Clause 1 stays proposed (Kyle chose to wait
for these checks, 16 Dec 17:56Z).
