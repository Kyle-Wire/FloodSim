# EXP-2026-215: Wallabout valley static screen: do the valley's wet and dry sensors differ in ground or drains? (short proposal, T0)

Model / component: street ponding, real-basin inlets (ground + inlet layer only, no solver)   Owner (thread): Model the whole Wallabout valley   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 1c83f7c   Candidate: none   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** Cycles 1-4 found that with real NYC basins as free sinks the Wallabout/Throop box reads ~0 in against
   18.1 in measured (EXP-201, 211), and that six FloodNet sensors on the same valley floor were wet that night while
   three were dry (DEV storm 30 Oct 2025, peaks already printed in EXP-209/214). Before a valley-wide model box
   (EXP-216) is built, a static screen asks what the inputs alone say at all nine: (a) is each sensor's local low in a
   closed hollow on the model's own ground (3DEP 2013 1 m, NY_CMPG_2013, buildings as walls), and how deep; (b) does the
   storm fill it with no drains; (c) how fast can the real basins in its catchment take water (nominal intake at 2 cm
   head, FloodSim's own grate law, as mm/h over the catchment). It decides whether the valley box should be run with
   free-sink basins (cheap) or must carry the pipe network to a far outlet to say anything new. Kills "the valley's
   wet sites are wet because their ground holds water the drains can't reach" if wet and dry sites do not differ.
2. **Prediction (before any number is computed).** (P1) All nine sit in hollows; static fill depth at the low >= 4 in
   at >= 7 of 9, and the no-drain storm fills them (rain volume / hollow volume >= 1) at >= 7 of 9, so ground alone
   does NOT separate wet from dry (a single threshold classifies <= 7 of 9). (P2) Nominal basin intake at 2 cm head
   exceeds the storm's peak-hour rain (25.7-30 mm/h, MRMS as in the Linden runs) at >= 5 of the 6 wet sites: free-sink
   basins dry the valley everywhere, as they dry Wallabout. Confidence 65 %.
3. **Test.** T0, cloud, static. Inputs: USGS 3DEP 1 m tile x58y451 NY_CMPG_2013 (the model's ground source); NYC
   building footprints (NYC Open Data 5zhs-2jue, tests only) raised 10 m; NYC DEP catch basins (2w2g-fk3i, tests
   only); FloodNet sensor positions and FloodNet H (low_point_offset) as listed in EXP-209's rows. Box E 586800-590006,
   N 4504800-4507400 (UTM 18N). Priority-flood fill, D8 on the filled surface, each sensor's z_low = lowest ground cell
   within 15 m. Data bucket DEV (30 Oct 2025, already read). Groups: the nine sensors are ONE valley and one storm, so
   any wet/dry split is a description, not a chance-tested lead; the residual gate is run on the EXP-216 table, not here.
4. **Pass line.** Fixed now. "Ground separates" if one threshold on fill depth or on fill ratio classifies >= 8 of 9
   wet/dry. "Drains separate" if one threshold on intake margin (intake mm/h minus peak-hour mm/h) does. Outcome ->
   step: if neither separates and P2 holds (free sinks out-drain the rain at >= 5 of 6 wet sites), EXP-216 must carry
   the pipe network to the valley's own outlet (free-sink run would only repeat EXP-201); if drains separate (wet sites
   have little intake), EXP-216 runs free-sink basins on the valley box first (cheap) and should read the wet sites wet.
   If ground separates, the box cut (600 m) is the suspect and EXP-216 tests it directly.
5. **Cost.** Minutes on the cloud CPU, 0 GPU. Standing approval (T0, CPU, DEV, < 1 h).

## Result (append only, never edit the lines above)
### Result (16 Dec 2026 ~18:40Z, cloud CPU, ~1 min of compute; chart `benchmarks/pluvial/figures/19-exp215-valley-catchments.png`)
Files: `benchmarks/pluvial/diag/exp215/` (exp215.py, exp215_catch.py, chart_exp215.py, exp215.json, exp215_catch.json,
saddles.json). 14,616 building footprints, 2,516 real basins in the window. All values STATIC (no solver); peaks OBSERVED.

**Deviation, stated first.** The box holds ten FloodNet sensors, not nine. FloodNet's deployment table (kb2e-tjy3), read
after the static numbers were computed, shows two of the "dry" rows were not deployed on 30 Oct 2025: Marcy/Flushing
(removed 19 Dec 2024, replaced 20 m away by Marcy/Hopkins) and Marcy/Ellery (removed 9 Mar 2023). Their 0 in is "no
sensor", not "dry". They are dropped on measurement grounds; Vanderbilt/Flushing (installed Aug 2024, never one event,
its low reaches the Navy Yard waterfront) is kept but noted. That leaves 8 rows: 6 wet, 2 dry (Harrison, Vanderbilt).
The same zero-for-removed rows sit in EXP-209's citywide table (only its DEV-10 verdict is unaffected).

| sensor (deployed) | peak in | z_low m | measured level m | saddle to next pool m | fill depth at low in | fill-and-spill catchment km2 | in 600 m box | basins take mm/h (2 cm head) |
|---|---|---|---|---|---|---|---|---|
| Wallabout/Throop | 18.1 | 3.00 | 3.69 | 3.72 | 37.8 | 1.33 | 16 % | 13 |
| Lee/Middleton | 16.8 | 2.60 | 3.28 | 3.74 | 53.5 | 1.61 | 0 % | 11 |
| Walton/Marcy | 12.6 | 2.61 | 3.21 | 3.72 | 53.1 | 0.08 | 6 % | 10 |
| Kent/Wallabout | 8.2 | 2.79 | 3.26 | 3.28 | 19.3 | 2.74 (with Wythe) | 0 % | 10 |
| Marcy/Hopkins | 7.2 | 3.22 | 3.60 | 3.74 | 29.1 | 0.44 | 2 % | 10 |
| Wythe/Wallabout | 6.3 | 2.87 | 3.17 | 3.28 | 16.1 | (with Kent) | 0 % | 10 |
| Wallabout/Harrison | dry | 2.77 | < 3.06 | 3.72 | 46.8 | 0.18 | 71 % | 11 |
| Vanderbilt/Flushing | dry | 3.10 | < 3.51 | waterfront | 10.6 | (with Kent) | 0 % | 10 |

Measured level = z_low + H + peak (FloodNet's datum). Catchments: marker watershed on 1 m ground with buildings as
walls, every other hollow full and spilling (UPPER bound), clipped at the 3.2 x 2.6 km window (Throop's and Lee's touch
its edges). Lower bound (only the sensor's own pits, nothing spills in): 2,000-4,000 m2 each.

**Against the prediction and pass line.**
- P1: all deployed sensors sit in hollows (fill depth 10-54 in) — held. But the no-drain storm does NOT fill them to
  spill (the valley floor is ONE 13.3 ha bowl, spill 3.96 m, 45,800 m3; 59 mm on its own catchment fills 28 %) — wrong.
  The measured pools are separate sub-hollows, each standing 3-50 cm below its saddle; Throop's stood 3 cm under its
  saddle (3.69 vs 3.72 m): full to the brim.
- "Ground separates": one fill-depth threshold (12 in) classifies 7 of 8 — met by the letter, but with no power (two dry
  rows, one of them a never-wet waterfront sensor). Harrison is the only informative row and ground does not explain it:
  150 m from Throop, lower low (2.77 vs 3.00 m), same bowl, dry.
- P2: on the local bowl catchment (0.21 km2, the 600 m box's view) the 141 basins take 29.7 mm/h at 2 cm head against
  29.3 mm in the peak hour: met by 0.4 mm/h, a knife edge. On the fill-and-spill catchments the basins take 10-13 mm/h
  everywhere: free sinks cannot keep up. Which catchment is right decides the answer.
- Outcome -> step, as written: ground "separates" by the letter, so the box cut is the suspect and EXP-216 tests it
  directly. The catchment result points the same way and is the real finding: **84 % of Throop's upper-bound catchment
  lies outside the 600 m box the model ran for Throop** (the neighbours sit outside that box anyway). EXP-208 put 95 % of Throop's
  catchment inside the box; it used 3DEP 10 m without buildings. On 1 m ground with buildings as walls the water routes
  along streets from much farther (north and east of Throop). The two estimates bracket the truth; only a run settles it.

**Learned.** (1) A 600 m box centred on a valley-floor sensor can cut off most of the water that reaches it; the
"inflow cut by the box edge" lead listed in FASTLOOP (A5 notes) is now the leading suspect for Wallabout's dry read.
(2) FloodNet rows for removed sensors must be dropped before any wet/dry count. (3) Throop's measured pond is a full
sub-hollow, so its depth is capped by the saddle at 3.72 m (~19 in on its datum): a fix cannot buy more than that.
Next: EXP-216 (valley box, free-sink real basins, size probe first) and EXP-217 (T0 compressor check: does the
box-cut share explain the baseline's misses across the 10 DEV sites?).
