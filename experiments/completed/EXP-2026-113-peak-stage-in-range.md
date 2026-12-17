# EXP-2026-113: Does the river error at observed flood peaks match the error near bankfull? (short proposal, T1)

Model / component: river level range   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Done (no verdict)
Champion commit: main ea6fae7 (saved RT-3 config A runs, c605000)   Candidate: none   Flood type: river

1. **Question.** H3: does the level error carry from ~Q2 (where the range was measured) to flood peaks? Uses only saved runs:
   USGS annual peaks (EXP-112) whose flow lies inside the flows each RT-3 run already stepped through. Kills H3 for the
   in-range band (up to ~2.6 × Q2) if the errors match; says nothing above the top step.
2. **Prediction (written first; peak flows seen, no model-vs-peak error computed yet).** Peaks used: ≥ 2 × Q2, observed stage,
   no qualifier, flow between the run's lowest and top step. Expect ~8-11 gauges. The peak error (model level interpolated in
   ln Q between steps, minus observed peak stage) differs from the gauge's median scored error by > 0.30 m at only 2-3 of them
   (within-site trends had median ≈ 0, mixed sign). Peak errors should lean a little lower than bankfull errors (crest stages
   carry hysteresis: a rising flood peaks in stage after/before flow; steady model has none).
3. **Test.** T1, cloud CPU, DEV only (no TEST gauge; 14046890 OR excluded, not scorable). Script `benchmarks/cycles/c4/peakerr/peakerr.py`
   reading `rating/rt3/results/<id>.json` levels and `c4/peaks/peaks.json`. One value per gauge (median over its in-range peaks).
4. **Pass line (H3 supported: the range does not carry).** |peak error − median scored error| > 0.30 m at ≥ 1/3 of the gauges
   with an in-range peak (and ≥ 6 such gauges, else no verdict). Otherwise H3 is not supported in that band and the range is
   stated as "checked up to about 2.5 × the typical yearly peak".
5. **Cost.** Seconds of CPU. No GPU. Cheaper test: none left; GPU steps at higher flows only after this.

## Result (append only, never edit the lines above)
12 Dec 2026 ~19:15Z, cloud CPU, `benchmarks/cycles/c4/peakerr/peakerr.py` -> peakerr.json, peakerr.png.
**NO VERDICT: only 3 gauges have a clean ≥ 2 × Q2 peak inside the stepped flow range (needed 6; predicted 8-11, wrong).**
Most peaks sit just above each run's top step (e.g. VA 207 vs 193, NH 42.8 vs 39.1 m³/s). The three that can be read agree:
NE 06836500 peak +0.29 vs bankfull +0.43 (4 peaks up to 9.4 × Q2), WY 09258050 +0.65 vs +0.52 (up to 5.6 ×), CA 10265150
−0.51 vs −0.32. All within 0.30 m, consistent with "the range carries", but 3 gauges decide nothing.
Learned: the saved runs stop just under the flood peaks; reading the range at flood flows needs new steady steps at the
observed peak flows (GPU). Lighter tests for H3 are now exhausted.
