# EXP-2026-216: one model box over the whole Wallabout valley: does Wallabout/Throop read wet once its catchment is inside? (short proposal, T3, GPU)

Model / component: street ponding, real NYC basins, 2D surface + SWMM (app defaults)   Owner (thread): Model the whole Wallabout valley   Date: 16 Dec 2026   Status: Proposed (needs coordinator approval, GPU <= 2 h)
Champion commit: main 1c83f7c (run from a worktree at this branch's head; the engine is not changed)   Candidate: none (input test)   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** Every Wallabout run so far used a 600 m box centred on the Throop sensor. With real basins it reads
   ~0 in against 18.1 in measured (EXP-201, 211). EXP-215 found that on 1 m ground with buildings as walls 84 % of
   Throop's (upper-bound) catchment lies outside that box, and that the 600 m view's basins only just keep up with the
   peak-hour rain (29.7 vs 29.3 mm/h) while the full catchment's basins could not (10-13 mm/h). Lead H8 "box cut": the
   box edge removes the street runoff that fills Throop's sub-hollow. This test kills H8 if Throop stays dry with the
   whole valley in one box. It also reads the valley's other deployed FloodNet sensors (6 wet, 2 dry) in one model, the
   coordinator's question: do the flooded neighbours read dry too?
2. **Prediction (before any run).** Throop's official read (listed cell, A4 rule) rises from 0 (EXP-211 w-free) to 6-15
   in (central 9 in; P(>= 6 in) = 55 %), capped by its saddle (3.72 m, ~19 in on FloodNet's datum). Harrison (dry)
   stays under 3 in (70 %). Of the 6 wet sensors, >= 4 read >= 2 in (50 %). Book closure unchanged (< 0.1 %).
   Nothing else changes: same engine, same storm, same inlet source; only the box grows.
3. **Test.** T3, one GPU run on THE-COW. Project built with benchmarks/pluvial/build.mjs `--bbox -73.960895,40.689141,
   -73.929754,40.712841 --dates 2025-10-30 --prefix PLUVV --set downspout=100` (2.6 x 2.6 km, dx 2 m, ~1.7 M cells,
   19x the 600 m box), real NYC basins through the EXP-210 route (cityDrains proof must pass, or the run is void),
   storm 30 Oct 2025 (DEV), app default network and outlets. Step 0: build, then a 1 h storm-time probe to time the
   GPU; the full run goes ahead only if the probe projects <= 1.8 GPU h, otherwise it stops and goes to Kyle. Readings
   at the 8 deployed sensors by the A4 rule (official) and the FloodNet-datum read (second). Residual table with a
   physlib sidecar (groups = sensor, bucket DEV) goes to the residual gate together with EXP-217's 10-site table.
4. **Pass line.** "Box cut kept" = Throop >= 6 in (official read) AND Harrison < 6 in AND >= 4 of the 6 wet sensors
   >= 2 in. "Dropped" = Throop < 2 in (then the valley's water does not reach it in the model either, and the
   remaining suspects are the sensor's own surface and the trunk). Between = no verdict. Void if the summary does not
   name the real basins or the books close worse than 0.1 %.
5. **Cost.** Build ~10 min CPU; probe ~5 GPU min; full run estimated 1-2 GPU h (600 m runs take 6-10 min, scaled by
   area). Cheaper test considered: re-running the 600 m box with inflow imposed at its edges needs the outside model
   anyway, and a CPU replay of the valley would take ~4 CPU days. Needs: coordinator approval (exp.py inbox), a run id
   (tools/os/runs.py new), wait_for_gpu.sh with SPARC_EXP and SPARC_RUN_ID, Live log Flood--<run_id>.log.

## Result (append only, never edit the lines above)
### A1 (16 Dec 2026 ~19:05Z, before any build or run). Seen: EXP-217's gate result (no power; across the DEV sites a
larger box cut goes with a too-WET read, the opposite of H8's sign, Wallabout the exception). Prediction revised:
P(Throop >= 6 in) 55 % -> 40 %; central value 9 -> 6 in. Pass line, cost and stop rule unchanged.
