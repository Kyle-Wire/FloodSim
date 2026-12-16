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
