# EXP-2026-112: Are there observed flood-flow stages to test the river range above bankfull? (short proposal, T0/T1)

Model / component: river level range (test data)   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate: none   Flood type: river

1. **Question.** H3 (c4/STAGES-1-4.md, D2): the adopted range (−0.36..+2.13 m) was measured at 0.5-2 × Q2, but reports use it at
   flood flows. Direct USGS measurements at the 23 DEV gauges reach ≥ 2 × Q2 at only 9 (committed rt1 files). Do the USGS
   annual peaks (observed peak gage height, rated discharge) give enough flood-flow points to test the range above bankfull?
   Kills the "test the range at flood flows with gauge peaks" route if too few.
2. **Prediction (written first).** Water years 2010 on: 6-10 of the 23 gauges have ≥ 1 annual peak ≥ 2 × Q2 with an observed
   gage height (Q2 is the median annual peak, so ≥ 2 × Q2 is roughly a 10-25-year flood; ~14 years each). ND, NE, WY, SD, VA,
   IA likely; few in the East. Some peaks will carry estimated or extrapolated-rating codes.
3. **Test.** T0/T1, CPU on THE-COW (USGS is not reachable from the cloud), DEV bucket only, no model run.
   `py -3 benchmarks/cycles/c4/peaks/peaks.py` -> peaks.json, summary.json.
4. **Pass line (GO).** ≥ 8 of the 23 gauges have ≥ 1 peak ≥ 2 × Q2 with observed stage → design a steady-step test at those
   peak flows (a separate proposal, GPU estimated from RT-3 run times). Fewer → STOP: the range stays labelled "checked near
   bankfull flows" and the flood-flow transfer is stated as untested.
5. **Cost.** ~10 min CPU, ~50 API calls. No GPU. Cheaper test considered: committed direct measurements (done: 9 of 23 reach 2 × Q2,
   mostly at one or two points; too few alone).

## Result (append only, never edit the lines above)
