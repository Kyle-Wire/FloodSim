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
Run 16 Dec 2026 ~02:12-02:17Z, cloud CPU (4 cores; 72 s per box, 1 m check ~90 s). Results
`benchmarks/slr/northeast/results/exp610-{phl-camden,nyc,check1m}.json`, chart `exp610-northeast-screen.png`
(grids in project files `flood-sea-level/northeast/`). Planted check read first: 6/6 PASS (spill levels exact, hollow
behind its 1.50 m rim, sealed basin = bathtub-only).

Land above today's MHHW that the daily high tide reaches, connected (km²; behind a spill / bathtub-only in brackets):

| region | today 2026 | 2050 Int | 2100 Int | 2100 High |
|---|---|---|---|---|
| philadelphia-pa | 0.13 | 0.42 | **6.75** (2.74 / 2.47) | 20.45 |
| camden-nj | 0.51 | 1.25 | **5.24** (0.85 / 1.85) | 13.24 |
| nyc-ny | 4.11 | 10.99 | **35.51** (1.76 / 4.89) | 84.50 |

Levels at 2100 Int: 2.28 m NAVD88 at Philadelphia; 1.90 / 2.27 / 2.03 m at Battery / Kings Point / Sandy Hook.

1 m check of the top hollows (2100 Int; spill 10 m → 1 m):
- philadelphia-pa Eastwick / Tinicum (-75.2425, 39.8975; 1.04 km², PA_17County_D24): 2.083 → 2.083 m (0.000), head 0.20 m, ~2.0 M m³ to fill.
- philadelphia-pa south Delaware front (-75.1273, 39.9297; DE_DelawareValley_HD_2015, PA_17County has no cells there): 1.911 → 1.924 (+0.013), head 0.36 m.
- camden-nj Cooper River mouth (-75.1039, 39.9489; DE 2015): 2.097 → 2.043 (-0.054), head 0.24 m.
- camden-nj Pennsauken creek edge (-75.0522, 39.9863; DE 2015): 2.070 → 2.185 (+0.115), head 0.10 m.
- nyc-ny Staten Island east shore (-74.1023, 40.5597; NY_CMPG_2013): 1.778 → 1.960 (**+0.182**), head 0.065 m (LaPlace-like).
- nyc-ny Broad Channel / Jamaica Bay (-73.8249, 40.6268; NY_CMPG_2013): 1.266 → 1.830 (**+0.564**), head 0.065 m.

**Verdict: PASS for philadelphia-pa and camden-nj; FAIL on the 1 m line for nyc-ny.** Every region has reached patches
far above 0.05 km². Philadelphia and Camden spill levels hold on 1 m (≤ 0.12 m); both NYC places move by more than
0.15 m (the 10 m DEM smooths the berms and boardwalks that hold the water), so in NYC the 10 m screen may find places
but spill levels and heads must come from 1 m lidar. Both NYC places keep a small positive head (6.5 cm) on 1 m: they are
the LaPlace kind (slow fill over a nearly level spill).

Prediction scored: reached land at 2100 Int Philadelphia 6.75 (predicted 3-10, HIT), Camden 5.24 (2-6, HIT), NYC 35.5
(20-50, HIT). Bathtub-only share of bathtub area: 27 / 26 / 12 % (10-30 %, HIT). Behind-spill share of reached land:
41 / 16 / 5 % (10-40 %: Philadelphia just over, NYC under; MISS on two of three). A 1 m spill moved > 0.15 m (HIT, twice).

Limits (stated, not fixed): no levees, tide gates, flap valves, culverts or storm drains beyond what the bare-earth DEM
shows (Cooper River and Newton Creek tide gates and the Staten Island seawall now being built are not in it); 2013-2015
lidar in NJ/NYC; county lines are generalised 1:20m (shore cells within 1.5 km take the nearest county); MHHW is the
1983-2001 epoch, rise from the 2022 Interagency table plus 0.03 m for 1992 → 2000 (rough). A terrain screen, not a flood
run: nothing here says how deep or how long.
