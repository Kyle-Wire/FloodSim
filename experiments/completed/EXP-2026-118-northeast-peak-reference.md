# EXP-2026-118: Can annual-peak stages stand in for near-bankfull measurements on Northeast rivers? (short proposal, T1, CPU)

Model / component: river level range (test reference)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Done (NO-GO)
Champion commit: main ea6fae7   Candidate: none   Flood type: river   Region: northeast-1 + vd-river-ne
Moves: Gate B/C of philadelphia-pa.flood-river and camden-nj.flood-river. Approval: standing (T1, CPU, DEV, < 1 h).

1. **Question.** EXP-117 found the Northeast's limit is the measurement record: 5 of the 7 sites that passed metadata but failed the
   screen did so only on "fewer than 3 direct measurements at or above Q2/2" (Cobbs 01475548, Pennypack 01467048, Neshaminy 01465500,
   Saddle at Paramus 01391102, Rahway 01395000). EXP-112 showed USGS annual peaks carry an observed stage. If peaks with no qualifier on
   flow or stage at 0.5-2 × Q2 (the band the stated range was measured in) are counted alongside direct measurements, how many of these 5
   reach 3 high-flow points, pass the structure rule and P1? Kills "peaks rescue the region's test set" if fewer than 2 reach P1.
2. **Prediction (written first).** Unqualified peaks with stage since 1990 at 0.5-2 × Q2: 4-12 per site; all 5 reach 3 high-flow points;
   structures drop 1-2 (Cobbs runs through weirs below Mt Moriah; Neshaminy at Langhorne has a dam downstream); P1 passes 2-3, with Pennypack
   among them; each passer 0.3-1.0 GPU h at 2 m.
3. **Test.** T1 CPU on THE-COW. `benchmarks/cycles/c5/screen/peakref.mjs`: for the 5 ids only, the same USGS peak read as
   `cycles/c4/peaks/peaks.py` (stage to NAVD88 with the site datum; drop any qualifier on 00060 or 00065), count peaks with
   0.5 <= Q/Q2 <= 2; then (c) and (d) exactly as EXP-117 (rt4 site() on local extracts, rt3 P1, nothing registered written). The
   reference scatter rule is not applied to peaks (their flows come from the rating, so scatter would be the rating's own); this is
   stated beside every result. Writes `peakref.json` / `peakref.md` (counts, stage reached, P1 cells, GPU estimate). DEV only;
   no model level compared with anything; no measured stage printed outside the json.
4. **Pass line.** GO to an EXP-119 GPU probe proposal (P2 + P3, Sicklerville plus up to 2 sites from here, <= 2 GPU h, coordinator) if
   >= 2 of the 5 pass P1 and at least one is in Philadelphia or within 5 km of it. Else the region's river test is Sicklerville/Folsom
   only, and the scorecard keeps philadelphia-pa.flood-river at "range from out-of-region rivers".
5. **Cost.** CPU, ~5-15 min on THE-COW. Cheaper test: none (peaks and NLDI need the USGS API).

## Result (append only, never edit the lines above)
16 Dec 2026 ~03:30Z, THE-COW CPU (~1 min), commit 5769bd4 (`c5/screen/peakref.*`; screen.mjs refactored to export structuresAndP1(),
EXP-117 rerun byte-identical apart from its timestamp). **NO-GO: >= 3 high-flow points 3 of 5, structures 1, P1 0 (needed 2).**
- Cobbs 15 peaks -> fails (c) weir 2.3 km below. Saddle at Paramus 12 peaks + 2 direct -> fails (c) dam 62 m below.
- Pennypack 27 of 33 peaks + 1 direct = 28 points, passes (c); fails (d) inside planSite itself, which sizes and steps the reach from
  direct measurements only ("1 direct at or above Q2/2, 3 needed"). Peaks cannot get a site through P1 without a builder option.
- Neshaminy and Rahway: 0 usable peaks: every peak carries a flow qualifier (UNKNOWNREGULATION 30 of 34; URBAN 33 of 37). Those code
  the basin, not the reading; whether to keep them is a rule question for a new proposal, not changed after seeing this.
Prediction: "all 5 reach 3 points" wrong (3); structures dropped 2 as predicted but not the ones named (Neshaminy never got there);
"P1 2-3 with Pennypack" wrong (0), for a reason the proposal missed (the builder reads direct measurements itself).
Learned: Pennypack is the one Philadelphia river that survives every rule except the builder's direct-measurement step. Next: EXP-2026-119,
an opt-in builder option that steps and sizes from the peak reference, P1 for Pennypack only.
