# BED-3 results, 8 Dec 2026 (00:52 UTC). Fast loop, CPU only

Scripts: `../../fetch.py` (USGS API, cached), `../../build.py` (measurement table), `../../model.py` (check B, CV, DEV,
charts), `../../sens.py` (sensitivity). Pass lines are from `../../PROTOCOL.md`, unchanged.

**Data.** HYDRoSWOT (CC0) stream-site ADCP measurements, joined to USGS API drainage area, altitude, state and Q2 (the median
annual peak since water year 1990, at least 10 peaks). After the holdouts were dropped (1,547 RT-2, RT-3 and RT-4-pool gauges,
removed as the file was read), the table has **119,952 measurements at 5,747 gauges in 55 states and territories**.
Of those gauges, 4,101 have measurements at 0.5–1.5 × Q2 and are scored.

**Skipped.** Reach slope: the NLDI characteristics endpoints return 404, so phase 1 runs without slope, as the protocol allows.
Channel-measurements from the API were used only for the 23 DEV gauges, not for training.

| Check | Result | Line | Verdict |
|---|---|---|---|
| B1: Spearman ρ(error, D_m), 23 DEV | **0.265** (ρ with W_m 0.394) | ≥ 0.4 | **Fail, inconclusive** (falls between 0.2 and 0.4) |
| P1: state-held-out R² (ln D), bias | **0.724**, −0.010 (linear R² 0.702) | ≥ 0.5, \|bias\| ≤ 0.1 | **Pass** |
| P2: median \|ln ratio\|, vs BED-1 | **0.209** vs 0.324 (−35 %); Bieger 0.551 | ≥ 25 % lower | **Pass** |
| P3: DEV median \|ln ratio\|, vs BED-1 | **0.101** vs 0.306 (n 23) | below BED-1 | **Pass** |
| P4: p10–p90 coverage | **72.0 %** | 70–90 % | **Pass** (close to the lower edge) |

**Sensitivity (reported, no pass line), `sensitivity.json`.**
- Without channel material: R² 0.709, median |ln ratio| 0.217.
- Also with Q2 scattered by exp(N(0, 0.5)), as a stand-in for an ungauged river's regression Q2: R² 0.665, median |ln ratio| 0.236, coverage 69.4 %.

The skill mostly holds without a gauge. The band then reads slightly narrow.

**Caveats.**
- HYDRoSWOT covers ADCP sites, which lean toward larger rivers than FloodSim's small urban streams.
- Check B's D_m is the in-bank median as written (flow ≤ 0.8 × Q2), so it is mostly low-flow depth.
- The DEV gauges' channel material comes from their own visit records.
