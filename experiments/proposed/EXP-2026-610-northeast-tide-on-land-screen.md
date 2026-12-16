# EXP-2026-610: Where does the tide reach land in northeast-1, and how much of it sits behind a spill?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding for the Northeast"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1 (`philadelphia-pa`, `camden-nj`, `nyc-ny`). Capabilities moved: `<region>.flood-slr` Gate B (data) and C (science plan): which places a tide-on-land run and the report rule must cover.   Champion: none (no engine run)   Flood type: sea-level rise

Background. Cycle 3 closed with the LaPlace verdict: a hollow behind a long, nearly level rim fills in days, so a bathtub
is an upper bound for short holds. Nothing is known yet about where tide water reaches land in the release region. The
Philadelphia sample blocks are not reached (F8, edgeCells 0); Camden and NYC have no SLR place at all.

1. **Question.** On the 3DEP 1/3 arc-second (~10 m) DEM, with water levels W = local MHHW (NOAA CO-OPS, NAVD88) plus the
   2022 Interagency rise at the gauge (today 2026, 2050 Intermediate, 2100 Intermediate-Low / Intermediate /
   Intermediate-High / High), how much land above today's MHHW does the tide reach *connected* to tidal water (spill level
   from morphological reconstruction seeded on the tidal water body), how much of that is *behind a spill* (cell at
   least 0.10 m below its spill level, so it fills only by overtopping, the LaPlace kind), and how much would a plain
   bathtub (z ≤ W) wet that is not connected? Then the largest reached patches per region, with spill level, head and
   hollow volume; and for the top candidates, the spill level re-measured on 1 m 3DEP lidar.
   Gauges: Philadelphia 8545240 (Philadelphia and Camden County), The Battery 8518750, Kings Point 8516945, Sandy Hook
   8531680 (NYC, nearest gauge per cell). Script `benchmarks/slr/northeast/screen.py` (numpy, scipy, scikit-image,
   rasterio; no `src/` import).
2. **Prediction (written before any run).** Reached land above today's MHHW at 2100 Intermediate: Philadelphia 3-10 km²
   (Eastwick / Tinicum and the lower Schuylkill, Navy Yard edges; the bulkheaded Delaware front mostly stays dry);
   Camden County 2-6 km² (Delaware, Cooper River, Newton and Big Timber Creek edges, Gloucester City); NYC 20-50 km²
   (Jamaica Bay edges, Coney Island, Red Hook / Gowanus, Staten Island east shore, Bronx and Queens marsh edges).
   Bathtub-only area (z ≤ W but not connected) is 10-30 % of bathtub area in each region; behind-spill land is 10-40 % of
   reached land. On 1 m lidar, at least one of the top candidates moves its spill level by more than 0.15 m (as the
   I-10 gap did at LaPlace).
3. **Test.** T0, cloud CPU, estimate 10-30 min. Planted check first (must pass before the real screen is read): a made-up
   DEM with a sea, an open slope, a hollow behind a 1.50 m rim and a sealed low basin (rim 3.0 m): spill levels exact to
   1e-6 m, bathtub-only = the sealed basin at W 2.0, behind-spill = the hollow. Bucket: DEV (terrain and published tidal
   datums only; no flood observations are read).
4. **Pass line.** PASS if each of the three regions has at least one reached patch ≥ 0.05 km² at 2100 Intermediate and the
   1 m spill level of each chosen place is within 0.15 m of the 10 m one (then the 10 m screen may pick places; a place
   that misses is kept, measured on 1 m, and flagged). FAIL for a region with no reached patch (then that region's SLR
   record is gauge-only, F8, and the report rule is not needed there yet).
5. **Cost.** < 1 h cloud CPU, 0 GPU. Standing approval (rule 9: T0-T2, CPU, < 1 h, DEV); proposal pushed before the run.

## Result (append only, never edit the lines above)
