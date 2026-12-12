# EXP-2026-204: a full sewer at the too-dry sensors, on the CPU dip replay  (short proposal, T0-T3)

Model / component: FloodSim, pipes and downstream state (shared drain settings)   Owner (thread): Improve street ponding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate: inputs only (pipe sizes, outfall head), no source edit   Flood type: Street ponding

1. **Question.** EXP-201 to 203 show surface water cannot reach Bell's and Wallabout's sensors (listed points 15-17 in above
   the nearest low) while the drains take water, but can with drains off. Was the real sewer full or backing up (H4)? Our
   synthetic pipes start empty and are sized for a 10-yr design storm. Kills H4 at a site if even a held-full network
   leaves the sensor cell more than 6 in short.
2. **Prediction** (Oct storm, real basins x1, sensor-cell peak, in; EXP-201 real in brackets). Arm P (every synthetic pipe
   diameter x0.5): Bell [dry] 0-6, Wallabout [dry] 0-4, Linden [5.5] 5.5-8. Arm O (every outfall in the window held at a
   fixed head 0.5 m below the street at that outfall, a trunk already near full): Bell 4-14, Wallabout 2-15, Linden 6-11.
   Books close < 0.3 %; backflow through grates appears in the grate books (backVol) in arm O.
3. **Test.** T3, the EXP-201/202 replay, real basins, 6 runs: {Bell, Wallabout, Linden} x {P, O}, DEV storm 30 Oct 2025.
   Before launch, the device confirms both arms build without editing FloodSim source (SWMM INP pipe sizes; outfall
   FIXED stage), and probes 10 min that books close and heads are as set. Otherwise it stops and reports.
4. **Pass line.** H4 earns a full proposal (GPU, 2-3 sites, and a measured-or-stated sewer state) if one arm brings BOTH
   Bell and Wallabout within 4 in of their sensors (11.1, 18.1) while Linden stays <= 8.0 in. Dropped at a site if neither
   arm gets it within 6 in. Anything between is reported as partial, with no follow-up without a new proposal.
5. **Cost.** ~3.5-5 h CPU on THE-COW (6 runs at once), 0 GPU; needs exp.py approval (CPU > 1 h). Cheaper option: none
   that shows backflow at the sensor; EXP-203 already took the static route.

## Result (append only, never edit the lines above)

### Note before any run (12 Dec 2026, ~08:30Z): the replay must first get pipes
Prep found the EXP-201 replay has no pipes (free-inflow grates), so arms P and O cannot act there. Before any arm runs:
step 0 (T2, short CPU, no approval needed) builds a pipe-coupled CPU replay as a diag script, with no FloodSim source edit:
src/swmm.js + Coupler on each run's own network.inp, plus a shim giving the CPU solver readInlets/setInletRates.
Its check, fixed now: on the ASSUMED network it must reproduce the GPU run's sensor-cell peak within 1.5 in and the
surcharge of J103 at Bell (max head within 0.1 m, surcharged >= 1,000 s), and Linden within 1.5 in of 12.2. If it fails,
204 stops there and the failure is reported. The pass line above is unchanged; real basins attach to synthetic nodes
by S1's rule.
