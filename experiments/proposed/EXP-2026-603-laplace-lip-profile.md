# EXP-2026-603: How sharp is the LaPlace lip on the 1 m DEM, and how much of L1's slow fill is FLD-E6?  (short proposal, T0)

Model / component: FloodSim, terrain input at a spill point (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 2"   Date: 12 Dec 2026   Status: Proposed
Champion commit: `main` ea6fae7   Candidate: none (a terrain measurement)   Flood type: sea-level rise

Background. EXP-2026-602 showed two things slowing a 5 cm overflow: friction across a long shallow crest (physics) and
a one-cell bed step in front of the lip (numerics, FLD-E6: the model passes 0.95 of the ideal weir at step/head 1, 0.69
at 5, 0.57 at 20). Which one dominates EXP-2026-601 L1 (lake 1.91 m; the site's hollow filled at ~110 m³/h, 1.2 cm/h, at
12 h) depends on the lip's shape on the 1 m DEM. The DEM is reachable from the cloud (USGS 3DEP 1 m,
LA_2021FloridaParishes_C24 tile x74y334, windowed reads); the saved L1 run is not (THE-COW).

1. **Question.** Where is the lip into the site's hollow, how wide and how long is it at 1.91 m, and how tall is the
   steepest one-cell step on the approach compared with the head over it (Δz/H)? Kills "FLD-E6 explains L1" if Δz/H ≤ 1.
2. **Prediction.** Identification check first: the hollow found (cells around the place centre that join the lake's
   water only above the lip level) has an area within ±30 % of the 30,578 m² patch L1 left dry and a still-water volume
   at 1.91 m within ±30 % of the 19,750 m³ readout. If not, I have the wrong hollow (box or site differ) and stop.
   Then: lip level 1.84-1.88 m; I expect gentle ground, Δz/H ≤ 2 on the approach, so FLD-E6 costs under 15 % there and
   friction over a long shallow crest is most of the slowness; the friction reference for the measured width and crest
   length should give an inflow of the same order as 110 m³/h (within a factor of 3).
3. **Test.** T0, `python3 benchmarks/slr/lip_profile.py` (new): 3DEP 1 m window, connected fills at 5 mm steps with
   4-neighbour connectivity (as the solver's faces), seeded from the lake's entry at the Belle Terre Blvd / I-10 ramps
   (FASTLOOP A7 correction); site = the place centre (configs/places/tract-la-0703.json in CHI), an assumption since the
   run's site point is not in the cloud. Data bucket: DEV (terrain only, no observations).
4. **Pass line.** This is a measurement, not a model change: "pass" = the identification check holds. The decision
   rule: Δz/H ≤ 1 at the lip → FLD-E6 is not what kept L1 dry (physics, slow fill); Δz/H ≥ 5 → FLD-E6 is a material
   share, and a step-aware face becomes the SLR thread's top request to Core; in between → reported as partial.
5. **Cost.** Minutes of cloud CPU, a few MB of windowed reads. 0 GPU.

## Result (append only, never edit the lines above)
