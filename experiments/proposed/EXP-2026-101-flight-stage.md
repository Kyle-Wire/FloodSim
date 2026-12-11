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
