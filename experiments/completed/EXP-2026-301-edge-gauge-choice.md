# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-301
Model: FloodSim (tidal edge level)
Feature: which tide gauge sets the water level on Jamaica Bay box edges (The Battery, the app's pick today, vs the
bay's own USGS gauges Inwood 01311850 and Rockaway Inlet 01311875)
Owner: tidal thread ("Improve tidal flooding under the new standard")
Date: 12 Dec 2026
Status: Done (12 Dec 2026)

Flood type (FloodSim only): Tidal (STATUS "Tidal"); result shared with Compound (its A10 tide-only component)
Champion commit: main bd3ef87, every switch default
Candidate branch/commit: none; tests the existing `tideSite` setting. Analysis scripts on claude/project-thread-xqkrke
Data buckets used: DEV only. FloodNet floods at the 6 Hamilton Beach open-street sensors outside every TEST/SEALED
episode (±1 day) and the compound TEST days, as `triage/` filters them. No TEST or SEALED value is read.
Approval: CPU and data only (no GPU, under 1 h CPU) — no approval needed under rule 8; registered for the record.
Independent verifier: not required (T2); the cluster-bootstrap code is short and printed in full with the result.
SPARC Live log or card: Flood--tidal-exp301.log for the THE-COW data step

## 1. Problem
Model and lidar bathtub both under-fill Jamaica Bay streets with the Battery on the edge; the 2 m model with Inwood
matched the bathtub within 0.1 in at 4 Hamilton sensors (15 Nov 2024, `pathcheck/ticompare.json`), so on open streets
the edge level, not the solver, sets the answer. The evidence for the bay gauge is two tides (TI) and one storm
(compound, Rockaway Inlet). TI was not kept, partly because Inwood wets Russell St 1 on a dry control.

## 2. Baseline
Champion: dated replay with the Battery (8518750) on the edge. On the A4 runs (12 readings) wet median |miss| 8.55 in
(point read), bathtub B1 2.37 in (Battery) / 2.78 in (Inwood). The `inputs.py` onset table put sensors on an "Inwood
scale" made from Sandy Hook plus a fixed 0.085 m; no real Inwood or Rockaway Inlet series has been tested over many tides.

## 3. Diagnosis
Confirmed: Jamaica Bay high water runs 0.1-0.25 m above the Battery (TI peaks 1.561 vs 1.463 m; 19 Apr 2026 1.542 vs
1.323 m). Suspected: the amplification varies by tide (wind, tidal range), so a fixed offset is wrong and the bay's own
gauge is better. Unknown: whether Inwood (north-east bay, 5 km from Hamilton) or Rockaway Inlet (the bay mouth,
8 km) is closer to the Hamilton streets, and how much over-wetting on ordinary tides the higher gauge brings.

## 4. Scientific Research
Tidal amplification inside a shallow back-barrier bay is standard (shoaling, funnelling; Jamaica Bay's range grew
after dredging). Thelen et al. 2024 (Water Research 266:122339) find 0.1-0.2 m of local wind set-up and 33 % of floods
below the town threshold set on a nearby gauge: the nearest in-bay gauge matters. The A1 triage found one gauge
level separates flood from no-flood at 14 sensors (CSI 0.48-0.78), so a connected bathtub on the right gauge is a
fair stand-in for the model on open streets (also shown by TI vs B1 above).

## 5. Competing Hypotheses
- H1a Inwood is the right edge for Hamilton. Falsified if it does not beat the Battery by 1 in.
- H1b Rockaway Inlet is better (closer to the bay mouth path into Hamilton's canals; compound's storm).
  Falsified if Inwood beats it by 0.5 in or more.
- H1c Neither: the miss is ground height (2-3 in spread, H3) and the gauge only trades under- for over-filling.
  Supported if a bay gauge cuts the wet miss but raises false-wet tides by more than 5 points.

## 6. Predicted Outcomes (written before any series is fetched)
Wet median |miss| on DEV floods at the 6 sensors, connected bathtub (depth = gauge high water - ground at the point,
when the high water tops the sensor's land-path crest, else 0; ground and crest from `pathcheck/inputs.json`, model
3DEP): Battery 4-6 in, bias -3 to -5 in; Inwood 2-3 in, bias -1 to +2 in; Rockaway Inlet within 0.5 in of Inwood.
False-wet share (no-flood high tides predicted >= 2 in): Battery under 5 %, Inwood 5-15 % (Russell St 1, Davenport).
Unchanged: nothing in the model changes; Davenport Ct 1 stays the outlier (bowl rim, onset 0.11 m unexplained).

## 7. Historical Residual Screening
Cases: every DEV flood 2021-2026 at Hamilton 161st Ave, 102nd St, Russell St 1, 1st St/104th (flagged; shown with and
without), Davenport Ct 1 and 2. Diagnostics: residual table (sensor, tide, gauge, residual in inches, high water, wind
not used) in the residuals.py sidecar form, bucket DEV, group = the high tide. Grid-Zip not applied (one-number
question).

## 8. Test Plan
T0: scripts run on a 1-month slice; gauge series checked against the TD run's 1.54 m peak (Inwood, 19 Apr 2026).
T2: this analysis (connected bathtub on the three gauges). T4: none here; if a bay gauge wins, the next GPU run (joint
Hamilton real-drains proposal with compound) uses it, so that run tests one edge, not three.

## 9. Compute Requirements
THE-COW: two USGS pulls (~5 years of 6-min data each, a few minutes), high waters only committed. Cloud: CO-OPS
Battery and FloodNet pulls, analysis in seconds. No GPU. Cheaper alternative considered: none; the 2-tide GPU tests
were the expensive version of this.

## 10. Acceptance Criteria
A bay gauge REPLACES the Battery as the recommended `tideSite` for Jamaica Bay boxes if, on the pooled DEV floods,
(a) its wet median |miss| is at least 1 in below the Battery's, with the 90 % cluster-bootstrap interval (resampling
high tides) of the difference below 0, and (b) its false-wet share is no more than 5 points above the Battery's.
Between the two bay gauges, prefer the one with the lower wet median |miss| if the gap is 0.5 in or more, else Inwood
(the app already resolves it). If (a) passes and (b) fails: H1c; no switch, and ground uncertainty is carried as the
stated band. Nothing becomes a default from this alone.

## 11. Results
12 Dec 2026, 14:05Z. Gauge data: THE-COW commit 4501bff (USGS high waters 2021-01 to 2026-11; Inwood check 1.542 m at
2026-04-19T01:54Z passed); Battery high waters from NOAA CO-OPS (`hw-8518750.json`). FloodNet pulled 12 Dec 2026.
`gaugechoice.py` -> `exp301-result.json`, rows `exp301-residuals.csv` (floods and predicted-wet tides only), chart project
files `flood-tidal/11-exp301-edge-gauge.png`. 3,932 dry-weather DEV high tides, 250 flood readings at 6 sensors.

| Gauge | wet median miss | bias | floods called wet | false-wet share | gain vs Battery (90 % CI) |
|---|---|---|---|---|---|
| The Battery 8518750 | 4.21 in | -3.80 in | 34 % | 0.24 % | - |
| Inwood 01311850 | 2.37 in | +1.91 in | 95 % | 2.14 % | -1.84 in (-2.20 to -1.46); false wet +1.9 pts |
| Rockaway Inlet 01311875 | 1.64 in | +0.39 in | 91 % | 1.09 % | -2.57 in (-2.84 to -2.02); false wet +0.85 pts |

Without 1st St/104th: 4.02 / 2.13 / 1.53 in. Per sensor (Battery / Inwood / Rockaway Inlet): 161st 3.27/2.39/1.32,
102nd 2.87/3.03/1.87, Russell 1 4.33/1.41/0.85, 1st St 7.58/4.53/5.33, Davenport 1 5.20/10.69/9.49, Davenport 2
6.60/14.24/11.93.

Against the predictions: Battery 4-6 in, bias -3 to -5: right. Inwood 2-3 in: right. Rockaway Inlet within 0.5 in of
Inwood: WRONG (0.73 in better). Inwood false-wet 5-15 %: wrong (2.1 %; outages counted as dry make every false-wet
share an upper bound).

## 12. Decision
Accepted under section 10: both bay gauges pass (a) and (b); Rockaway Inlet beats Inwood by 0.73 in (>= 0.5), so
**Rockaway Inlet (`tideSite=01311875`) is the recommended edge for Hamilton Beach / Jamaica Bay west boxes**. Compound's
EXP-2026-506 build already uses it; TR (EXP-2026-302) uses it too. Not a default: the app's automatic gauge pick is
unchanged until a model run (T4) confirms it at more than one box.

## 13. Findings
- On open streets the edge gauge is worth about 2.5 in of the 4.2 in miss; what is left (about 1.6 in) is close to the
  2-3 in lidar spread (H3), so more physics will not buy much there.
- Davenport Ct 1 and 2 get much worse with a bay gauge: a bathtub fills their bowl from below the 1.31 m rim. This is
  exactly where the 2D model should earn its keep (rim, short peak); TR will show it.
- Uncertain: one box only; Rockaway Inlet is 8 km from Hamilton and may not fit the Rockaway boxes behind the drains
  (Beach 84 St, Edgemere), which need the drain path anyway. Not tested: wind set-up, held-out tides.
- Next most informative: EXP-2026-302 (TR) with compound's CR on the real-drains build, Rockaway Inlet edge.
