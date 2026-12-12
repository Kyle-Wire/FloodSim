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
12 Dec 2026, ~2:50 PM ET. `benchmarks/slr/lip_profile.py` (cloud CPU, 17 s, windowed reads of the 3DEP tile), results
`benchmarks/slr/results/lip-profile.json`, `lip-profile-crop.npz`, chart `lip-profile.png` (`lip_profile_chart.py`).

Identification check. The site's lowest cell within 60 m of the place centre is the NE pond/canal at 0.46 m, so the
script's "site" is the pond, not the L1 site point (ground ~1.60 m). The hollow it finds is the same basin: still water at
1.91 m holds **20,391 m³ (readout 19,750: +3 %, pass)** over **46,466 m² (patch 30,578: +52 %, FAIL as written)**.
Post hoc: L1 left its pond at ~0.56 m wet, and the hollow's area above 0.564 m is 36,988 m² (+21 %). That is consistent
with the dry patch being the hollow minus the model's pool, but it was not the stated check, so identification stands as
"volume matches, area explained post hoc".

Measurements (lake 1.91 m):
- Lowest way in 1.866 m (head 4.4 cm; the previous cycle's "~1.86 lip" confirmed). The steepest one-cell rise on the
  lake-side approach there is 1.8 cm: **Δz/H 0.4**.
- The lip is not a notch. **355 rim faces** lie under the lake (crests 1.861-1.909 m, median 1.868), in two long segments
  along the ring's canals plus the low point. Post-hoc extension of the question to every rim face: Δz/H median 0.7,
  90th percentile 1.8; weighting each face by its ideal weir discharge and applying EXP-602's step curve, **FLD-E6 costs
  about 4 %** (factor 0.957). Faces with Δz/H ≥ 5 carry 1.3 % of the discharge.
- Behind the rim, the hollow is a flat field at 1.75-1.82 m for ~130 m, then a steep bank to the pond.

Decision rule: Δz/H ≤ 1 at the lip → **FLD-E6 is not what kept L1 dry.**
Prediction scored: lip level 1.84-1.88 (hit, 1.866); Δz/H ≤ 2 and FLD-E6 under 15 % (hit, 0.4 and ~4 %); friction
reference within a factor of 3 of 110 m³/h (MISS): the ideal weir over the whole rim is 4.9 m³/s (17,700 m³/h); even
with EXP-602's long-crest friction (0.0027 m²/s per metre at 5 cm over 60 m of grass) across ~250 m of rim the inflow is
~0.4-0.7 m³/s, which would fill the hollow in roughly 8-14 h, not a week. The model's late fill (~0.03 m³/s) is 10-20 times
slower than both physics and FLD-E6 allow.

What it leaves. Neither friction at the rim nor the step error explains L1. The open explanation (H-d) is that the head
was not there. The "lake" side of this rim is the ring's own canals and streets, which have to fill from the box edge
first; if their level near the rim stayed below ~1.87 m for most of the 12 h, the rim passed little or nothing whatever
its shape. Testable from L1's saved first-wet times: when the rim cells (1.861-1.87 m) first got wet. Assumptions:
entry seeded at the Belle Terre ramps, where the run seeded every low box edge cell; site taken from the place centre.
Next: EXP-2026-604 (T0 readout on THE-COW, saved L1 outputs only, no run).
