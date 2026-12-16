# EXP-2026-613: Where does the tide reach land in NYC on 1 m lidar?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding for Northeast reports" (cycle 5)   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `nyc-ny`. Capability moved: `nyc-ny.flood-slr` Gate B (data) and C (science plan).   Champion: none (no engine run)   Flood type: sea-level rise

Background. EXP-610 screened tide-on-land with the 10 m DEM: NYC 35.5 km² of land reached at 2100 Intermediate. Its
1 m check failed in NYC (Staten Island east shore +0.18 m, Broad Channel +0.56 m: berms and boardwalks the 10 m DEM
smooths away), so the proposed report rule (`benchmarks/slr/REPORT-RULE.md`, 1) says NYC spill levels come from 1 m only.
Until a 1 m map exists, no NYC address can be classed (open ground / behind a spill / not reached).

1. **Question.** Re-run the connected fill for all of NYC's low ground on 3DEP 1 m lidar (`NY_CMPG_2013`, UTM 18N):
   at today 2026, 2050 Intermediate, 2100 Intermediate and 2100 High, how much NYC land (above today's MHHW) is reached,
   behind a spill, and bathtub-only, and how does each compare with the 10 m screen? Which places change most?
   Domain: every 1 m cell inside 10 m cells at or below 4.0 m NAVD88 (dilated 50 m) in or within 1.5 km of the five
   counties; all other ground is a wall (spill levels above 4.0 m do not matter: High-2100 is ≤ 2.8 m at the NYC gauges).
   Same gauges, levels and seeds as 610 (nearest of The Battery, Kings Point, Sandy Hook; tidal water = 10 m seeds plus
   1 m cells at or below today's MHHW inside them, and 1 m voids inside them). The fill is done on 2 km blocks and
   iterated across block edges until no cell changes (exact for the min-max path, not an edge approximation).
   Script `benchmarks/slr/northeast/nyc1m.py` (numpy, scipy, scikit-image, rasterio; no `src/` import).
2. **Prediction (written before any run).** At 2100 Intermediate NYC land reached on 1 m is 20-32 km² (10-45 % below the
   10 m 35.5 km²), because berms, bulkheads and road embankments hold some 10 m "reached" ground off; the difference is
   concentrated: the 10 places with the biggest loss carry ≥ 60 % of it. Bathtub-only land grows (cut-off ground moves
   from reached to bathtub-only), to 6-15 km². Behind-spill land on 1 m is 1-6 km². At 2050 Intermediate, 1 m reach is
   within ±40 % of 10 m (10.99 km²). Both 610 1 m spot checks are reproduced within 0.03 m (Staten Island east shore
   S ≈ 1.96 m, Broad Channel spill +0.56 m over 10 m) by the iterated fill.
3. **Test.** T0, cloud CPU, estimate 20-50 min (reading ~100-200 km² of 1 m tiles windowed from prd-tnm S3). Planted
   check first, read before the real map: the 610 planted DEM cut into 4 × 4 blocks gives spill levels identical to the
   one-piece fill (to 1e-6 m), and a path that leaves and re-enters a block (a channel snaking across three blocks to a
   hollow) gets its true spill level. Bucket: DEV (terrain and published tidal datums only; no flood observations read).
4. **Pass line.** PASS if the planted check passes, the two 610 spot checks are reproduced within 0.05 m, and the map
   covers ≥ 98 % of the 10 m reached land at High-2100 with 1 m data (no hole where the tiles are missing). Then the map
   is the NYC reach layer for the report rule (an address class can be read from it). FAIL otherwise; the failing part is
   recorded and NYC stays unclassed. The km² numbers are reported against the prediction, not judged.
5. **Cost.** < 1 h cloud CPU, 0 GPU. Standing approval (rule 9: T0-T2, CPU, < 1 h, DEV); proposal pushed before the run.
   No run id: the cloud container cannot reach the THE-COW catalog (`tools/os/runs.py`); stated here instead.

## Result (append only, never edit the lines above)
### Run 1 seen (16 Dec 2026 ~17:00Z): coverage 97.75 %, below the 98 % line
NY_CMPG_2013 alone leaves 1.9 km² of the 10 m reached land (High-2100) without 1 m data, all at the east edge of the
Rockaways and JFK (lon −73.76 to −73.73, five 2 km blocks; the 2013 project stops short there). Run 1 also first counted
coverage over water voids too (77 %; a scripting slip against this proposal's word "land"; fixed before any number was
read against the line). Run 1's km² and spot checks are kept as `results/exp613-nyc-1m-run1-cmpg-only.json`.

## Amendment A1 (16 Dec 2026, written after run 1, before run 2)
Where NY_CMPG_2013 has no cell, fill from `NY_LongIsland_Z18_2014` (3DEP 1 m, 2014, the nearest vintage; tiles x60y450,
x60y451). Nothing else changes; the pass line is the same, judged on run 2. Disclosed: chosen after seeing run 1's gap.
The script is generalized to `reach1m.py --box nyc|phl-camden` for EXP-615 at the same time; run 2 with
`ONLY_FIRST_PROJECT=1` must reproduce run 1 exactly before run 2's numbers are read.
