# EXP-2026-102: Is the flight-day water depth predictable without a gauge?  (short proposal, T1)

Model / component: FloodSim river, channel bed input   Owner (thread): "Improve river flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (input diagnosis)   Flood type: River

1. **Question.** EXP-101 split the cycle-2 bed deficit into flight-day depth (stage on the lidar day − surveyed bed) and DEM
   position. P10's proxies were scored on the mixed target. Scored on the flight-day depth alone, does a gauge-free depth have
   skill? If yes, the carve's depth part is solvable and the open problem narrows to DEM position. If no, the bed stays a
   measured-only input (P10 decision stands) for depth too.
2. **Prediction (before computing).** Gauge-free candidates at the flight-day flow Q_F (NWM): (a) 1.45 × BED-3 mean depth
   interpolated in ln(Q/Q2) between D3_05, D3_10, D3_20 and D3_qmean (c2 triage/c2-sites.json), (b) Manning depth
   (0.04 Q_F / (W3_10 √S))^0.6 × 1.45. I expect (a) Spearman ≥ 0.5 with the flight-day depth and leave-one-out RMSE ≥ 20 % under the
   plain mean's, and (b) weaker. Side check: D (DEM position) is more negative on steeper reaches (Spearman with reach slope ≤ −0.4),
   which would support the "section minimum lands downstream" reading.
3. **Test.** T1, CPU, DEV only, the 16 gauges scored in EXP-101 (`c3/flightdepth/`). Caveat fixed now: BED-3 was trained on
   HYDRoSWOT, which may include these gauges' own surveys, so a pass here is an upper bound until checked on held-out states.
4. **Pass line.** Candidate (a) or (b) passes if Spearman ≥ 0.5 AND its LOO RMSE (straight fit) is ≥ 20 % under the mean's AND its
   raw bias is under 0.3 m. Drop the depth-proxy line if neither passes. Side check passes at Spearman ≤ −0.4.
5. **Cost.** Seconds of CPU in the cloud, no GPU, no downloads.

## Result (append only, never edit the lines above)
11 Dec 2026 ~23:30Z, `benchmarks/cycles/c3/flightdepth/` (flightdepth.py, flightdepth.json). n 16, flight-day depth mean 0.88 m,
plain-mean LOO RMSE 0.508 m.
- (a) 1.45 × BED-3 depth at Q_F: Spearman 0.61, LOO 0.392 (−23 %), bias −0.004 → **PASS**.
- (b) Manning depth at Q_F: Spearman 0.70, LOO 0.346 (−32 %), bias −0.28 → **PASS** (bias just inside 0.3).
- Side check, D vs reach slope: Spearman −0.05 (lidar water-surface slope −0.20) → **not met**: the "section minimum lands
  downstream on a slope" reading of the negative D is not supported.
- Post hoc only (not a test): D vs NWM Q_F/Q2 Spearman −0.43. The most negative D sit where NWM says the flight was at a high
  flow (CA 1.22 × Q2, SD 0.76, WI 0.61), which is unlikely for a lidar flight. Lead: NWM overstates the flight-day flow there, so
  the fitted flight-day stage is too high; USGS daily flow on the flight day (THE-COW) tests it.
**Learned.** Scored on the clean target, gauge-free depth has skill (both forms), unlike P7/P10 on the mixed deficit. Upper
bound caveat stands for (a) (BED-3 may have seen these surveys); (b) uses BED-3's width. So the open problem narrows to the
DEM-position part D: where the DEM's channel sits against the flight-day water. Next: EXP-2026-103 on THE-COW (CPU).
