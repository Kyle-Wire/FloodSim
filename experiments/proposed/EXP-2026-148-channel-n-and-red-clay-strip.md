# FloodSim/EXP-2026-148: where the model's channel n comes from, and what the Red Clay strip is (T0-T1, CPU, DEV)

Proposed 19 Dec 2026 from EXP-2026-147's two post hoc finds. Standing approval applies (CPU, < 1 h, DEV only).
1. **Question.** (A) In each of the four DEV runs, which n do the channel cells at the gauge section get, and from which
   input: NLCD class → table (src/terrain.js) or a channel rule? (B) What is Red Clay's raised strip about 1.2 km below the gauge:
   an OSM bridge or road, lidar bridge-deck points, or fill? Does FloodSim's stream-crossing/culvert handling see it?
2. **Prediction.** (A) Channel cells take the forest or woody-wetland table n, because the channel is under canopy in NLCD.
   That gives 0.06-0.10, about 2x a natural channel. (B) It is a road bridge whose deck stayed in the DEM; OSM has the road
   but it is not tagged bridge=yes or the crossing finder missed it.
3. **Test.** (A) Read the n grid and NLCD class at the gauge-section cells, and trace the code path. Then a T1 Manning
   recompute with channel cells (inside W_bf from EXP-146) set to 0.035 and 0.045 (WSP 2339 gravel/cobble), floodplain
   unchanged. (B) OSM ways crossing the strip (Geofabrik DE/PA extract on THE-COW), the lidar point classes if the tiles are
   cached, the build log's crossing list, and an aerial/terrain picture of the spot.
4. **Pass line.** (A) Lead if channel cells' n comes from land cover AND the T1 recompute with 0.035-0.045 lowers the level at
   the gauge by >= 50 % of e at >= 2 of Pennypack/Red Clay/Manasquan without going below -0.3 m. (B) Lead if the strip is an
   identified crossing with an opening the model lacks. Leads go through residuals.gate and then to a GPU card (DEV, Kyle).
5. **Cost.** CPU, < 1 h. No fresh gauge is read.
- **Code read, 19 Dec ~18:00Z (before the T1 recompute):** src/terrain.js MANNING gives NLCD 41/42/43 forest 0.120, 90 woody
  wetland 0.100 and 95 0.070, with no channel rule. A channel n exists only through steadyTest.channelN ('bankfull' = cycle 2 G3,
  n 0.035 or channelNValue on the BED-3 bankfull footprint; 'jarrett'), app/map.js ~4017-4113. None of the four scored
  summaries sets channelN, so these runs' channel cells carry the land-cover n. (A)'s first clause is met by code. The T1
  recompute is still owed. Any GPU test would use the existing channelN 'bankfull' switch (no new code), with the cycle 2 caveat
  that G3 n partly stood in for the missing bed.
- **Correction, 19 Dec ~17:40Z:** the Red Clay "raised strip" (EXP-147 post hoc find 2) was an artifact of the profile path.
  The route cut straight across a flooded bend, over the water-works land, so the 2 m "strip" is the bank between two parts of
  the creek. OSM has no bridge, dam or weir there, and the build's crossing list doesn't flag it. Find (2) is withdrawn and (B)
  closes with no lead. Only find (1), channel n from land cover, remains.

## Result (19 Dec 2026, CPU, runs -0028..-0033, 749c9c4 + 8648364; DEV only)
- (A) The gauge-section channel cells already carry low n: 0.040-0.05 at Pennypack, Red Clay and Sicklerville (NLCD
  developed classes, likely the road bridge at each gauge), and 0.10 at Manasquan (woody wetland). Setting them to 0.035 removes
  8-16 % of e at the first three. At Manasquan, 0.045 covers e. The pass line needed >= 2 of Pennypack/Red Clay/Manasquan:
  **(A) FAILS as written.**
- (B) Withdrawn (path artifact). The flat reach 0.5-1 km below the Red Clay gauge is real (bed drop 0.69 m over ~20 m), and
  OSM maps a weir about 2 km down.
- **New lead (post hoc, from the map layers):** the reach below each gauge mostly carries forest or wetland n (0.07-0.12).
  The share is 76 % of the mapped stretches at Pennypack, 61 % at Red Clay, 90 % at Manasquan and 100 % at Sicklerville. A
  gauge level depends on the friction of the whole reach below it, so a one-section T1 can't test this; it needs the 2D model.
  The existing switch steadyTest.channelN 'bankfull' (n 0.035 on the BED-3 bankfull footprint) is the test, with no new code.
- Cross-check map for Kyle (aerial USGS USGSImageryOnly, public domain): artifact "River gauge cross-check map", files in
  project files flood-river/crosscheck-map/.
