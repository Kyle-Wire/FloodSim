# EXP-2026-217: does the box cut explain the baseline's misses across the 10 DEV sensors? (short proposal, T0, residual gate)

Model / component: street ponding fast-loop box (600 m) as an input   Owner (thread): Model the whole Wallabout valley   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 1c83f7c   Candidate: none   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** EXP-215 found Wallabout/Throop's 1 m fill-and-spill catchment mostly outside its 600 m box. If the box
   cut is a general cause, the sites whose catchments the box cuts most should be the ones the model reads too dry.
   Kills "box cut as a fleet-wide lever" if the gate finds nothing; Wallabout alone would then be a site fact.
2. **Prediction (before the input is computed).** Input `cut_share` = share of each sensor's catchment (1 m 3DEP
   NY_CMPG_2013 or the borough's 3DEP 1 m tile, NYC buildings as walls, marker = open cells below z_low + H, H from
   FloodNet metadata, NOT the event reading) that lies outside its 600 m box. Sign: higher cut_share, more negative
   residual. Rank correlation with the residual -0.3 to -0.6; gate names it a lead: 30 % (10 rows, one storm; Wallabout
   is the one strong row, so a leave-one-group-out check decides). Gain forecast capped at the physical limit: no site
   can gain more than its measured depth (under-read sites: Wallabout 18.1 - 4.4, Ocean, Bell).
3. **Test.** T0, cloud CPU. Rows: the 10 DEV sensors, storm 30 Oct 2025, baseline residual = A4-rescored model minus
   FloodNet peak, in (gridzip-lab physics/pluvial_round2/rows.csv, DEV). Table + physlib sidecar written in FloodSim
   (`benchmarks/pluvial/diag/exp217/`, own writer); groups = sensor (each a separate event at a place); inputs
   cut_share and catch_km2 (uses_obs false), model_in (shown, never a lead). Gate = gridzip-lab `physlib.residuals.gate`
   (group-aware chance check, gain forecast, planted test), run from a gridzip-lab checkout, no code copied.
4. **Pass line.** Lead = the gate passes all three parts for cut_share AND the sign is as predicted AND the sign holds
   with Wallabout left out. Dropped = gate fails the chance check or the sign flips without Wallabout. A failed planted
   test (the table could not have seen a planted effect of the forecast size) = no power, no verdict.
5. **Cost.** ~15 min cloud CPU (10 tile windows from the USGS S3 bucket, footprints and basins from NYC Open Data, tests
   only). Standing approval (T0, CPU, DEV).

## Result (append only, never edit the lines above)
