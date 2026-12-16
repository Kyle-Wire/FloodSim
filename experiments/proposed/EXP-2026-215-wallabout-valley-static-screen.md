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
