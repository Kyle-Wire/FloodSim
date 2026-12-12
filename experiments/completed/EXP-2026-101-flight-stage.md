# EXP-2026-101: What does the 1 m lidar DEM show at the gauge: flight-day water, the bed, or the banks?  (short proposal, T1)

Model / component: FloodSim river, terrain input (3DEP 1 m DEM in the channel)   Owner (thread): "Improve river flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (diagnosis of inputs; no model change)   Flood type: River

1. **Question.** Every gauge-free bed proxy failed (P7 flight-day flow, P10 hydraulic-geometry depth and BED-3 depth: no skill
   against the surveyed bed deficit). Those proxies all assume the DEM's lowest point in the channel is the water surface on
   the lidar flight day, so the hidden part is the flight-day depth. Three competing readings of the DEM low (z_L):
   **H-W** z_L ≈ flight-day water surface (proxies should have worked; their inputs are the fault);
   **H-B** z_L sits above the flight-day water surface (the 1 m DEM bridges narrow, tree-covered channels from bank points, an
   input artefact that no depth-at-flow proxy can see);
   **H-D** z_L sits below it (the DEM sees a pool or dry bed; nothing hidden, error comes from elsewhere: structure, scorer).
2. **Prediction (before computing).** D = z_L − flight-day stage. H-B predicts D > +0.30 m at the high readers with a positive
   bed deficit (NY, NH, MN, VA, KY); H-W predicts |D| ≤ 0.15 m at most sites; H-D predicts D < −0.30 m at CO, SD, CA.
   I expect a mix: H-B at NY/VA/NH/MN, H-D at CO/SD. Nothing in the model changes.
3. **Test.** T1, CPU, DEV only: the 23 RT-3 intermediate DEV gauges (`bedproxy/rows.csv`). Flight-day stage = straight fit of
   the USGS field measurements' stage on ln Q (low-flow half, `rt2/results/<id>.rt1.json`, as `ratingslope.py` reads them)
   at the flight-day flow (NWM v3.0 retrospective, `q_flight_nwm`; 17 gauges have one, 14 of them exact days). Second form,
   no rating fit: measurements taken within ±60 days of the flight at a flow within ×1.5 of it. z_L = `lidarLow` (estcheck).
   Later, on THE-COW: USGS daily gage height on the flight day replaces the fit.
4. **Pass line.** The hypothesis that explains it is the one whose sign rule holds at ≥ 70 % of the sites it names, with the
   fitted stage's own error (fit RMSE + stage change for a 2× NWM flow error) smaller than |D|. If D tracks the surveyed
   deficit (Spearman ≥ 0.6) H-B is the lead and the next experiment is a gauge-free detector of a bridged channel
   (point-cloud water/ground returns vs DEM, EXP-102). If |D| ≤ 0.15 m at most sites, H-B is dropped and the fault is in the
   proxies' inputs (flow, width). Drop the whole "where does the lidar sit" line if fewer than 10 gauges can be scored.
5. **Cost.** Under 10 CPU minutes in the cloud, no GPU, no downloads (all inputs are committed DEV files). Cheaper test: none.

## Result (append only, never edit the lines above)
11 Dec 2026 ~23:00Z, branch claude/project-thread-cvmrwg, `benchmarks/cycles/c3/flightstage/` (flightstage.py, .json, chart flightstage.png).
16 of 23 gauges scorable (7 have no flight-day flow: PA, AL, KY, MN, ND, CO, and NE's NWM flow is 0). D = DEM low − flight-day
stage; two fit forms, the proposed low-flow fit (D_fit) and, added after the first print and reported beside it, a local fit on
measurements within ×3 of the flight flow (D_loc, no extrapolation). Both agree within 0.3 m except NH (0.29 vs 0.00).
- **H-B (DEM above water):** NY +1.23 (±0.16), VA +0.80 (±0.32) yes; NH 0.00 (±0.28) no. 2 of 3 named = 67 %, under the 70 % line:
  **not met as written**, but it holds at the two biggest misses. MN, KY not scorable.
- **H-W (|D| ≤ 0.15 at most):** 3 of 15 (NH, OK, ID, TN 1060 close). **Not met.**
- **H-D (D < −0.30 at CO, SD, CA):** SD −1.49, CA −0.94 yes; CO not scorable. **Met on 2 of 2.** And D < −0.30 at 10 sites in all.
- |D| exceeds its own uncertainty at 12 of 15. Spearman D vs cycle-2 deficit 0.85 (shared term: deficit = D + flight-day depth,
  so this partly builds itself in). The honest form: across sites D varies more (SD 0.72 m) than the flight-day depth (SD 0.48 m,
  median 0.92 m, positive at all 16, which is the physical sanity check).
**Learned.** The cycle-2 "bed deficit" mixes two things: how deep the water was on the flight day (0.2-1.8 m, positive everywhere)
and where the DEM's section minimum sits against that water (−1.5 to +1.2 m). The second dominates the spread. That is why
depth-at-flow proxies (P7, P10) showed no skill: they were scored against a target whose spread is mostly DEM position.
Two different input faults show in D: NY and VA, the DEM bridges the channel above the water (vegetation or interpolation);
at 10 sites the section minimum sits below the gauge's water, most likely because on a slope it lands downstream of the
gauge (untested). Next most informative: EXP-2026-102, can the flight-day depth alone be predicted without a gauge once the
DEM-position part is taken out (CPU, minutes).
