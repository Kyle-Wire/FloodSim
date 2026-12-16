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

### Run 2 result (16 Dec 2026 ~17:25Z, after A1): **PASS**
Cloud CPU, 3.4 min per run (read 263 blocks of 2 km, 1.05 G domain cells; priority flood 37 s in `pflood.cpp`, bucket queue
on integer centimetres, after Barnes et al. 2014; the first block-iterated design was ~2 h and was replaced before any
result). Results `benchmarks/slr/northeast/results/exp613-nyc-1m.json` (run 1: `exp613-nyc-1m-run1-cmpg-only.json`), chart
`results/exp613-615-tide-reach-1m.png`. Run 2 with only the first project reproduced run 1 exactly (all km², both spot
checks) before run 2 was read.

| check | line | result |
|---|---|---|
| planted: 610 DEM, flood = reconstruction | 1e-6 m | 1.1e-16: pass |
| planted: snaking channel 1.20 m, walled basin = cap | exact | exact: pass |
| 610 spot checks reproduced | 0.05 m | Staten Island east shore 1.96 = 1.96, Broad Channel 1.83 = 1.83: pass |
| 1 m data on 10 m reached land at High-2100 | ≥ 98 % | 100.0 % (run 1, CMPG alone: 97.75 %): pass |

NYC land above today's MHHW that the daily high tide reaches (km²; 10 m EXP-610 in brackets), against the prediction:

| level | reached | behind a spill | bathtub-only |
|---|---|---|---|
| today 2026 | 3.10 (4.11) | 0.02 | 0.99 |
| 2050 Int | 7.54 (10.99): −31 %, predicted ±40 % ✓ | 0.13 | 2.33 |
| 2100 Int | **26.76 (35.51): −25 %**, predicted 20-32 ✓ | 3.97 (1.76), predicted 1-6 ✓ | 6.19 (4.89), predicted 6-15 ✓ |
| 2100 High | 70.91 (84.50) | 13.49 | 11.69 |

Not checked: the prediction that 10 places carry ≥ 60 % of the loss (no per-place breakdown was computed; left open).
Most of the 10 m "reached" land that the 1 m map drops is higher ground on 1 m (above W), not cut off: bathtub-only grew
only 1.3 km² while reach fell 8.8 km². What it means: the 1 m map is the NYC reach layer the report rule asks for
(`<scratch>/reach1m-nyc-cls8.npz` 8 m classes for charts; the full 1 m fill is rebuilt in ~3.5 min, no need to keep 5 GB).
The 10 m screen overstates NYC tide reach by about a quarter at every level.
