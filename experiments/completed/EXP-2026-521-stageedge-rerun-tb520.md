# EXP-2026-521: Core's stageEdge on the compound tide-only run TB520 (Beach 35 St, 30 Oct 2025)  (short proposal, T3)

Model / component: GPU solver stage edge (Core EXP-2026-710 `stageEdge`, off by default)   Owner: compound (cycle 3), for Core   Date: 16 Dec 2026   Status: Approved (coordinator 16 Dec 03:21Z, ref "coordinator approval 16 Dec 03:21Z, <=0.5 GPU h"; queue only after EXP-520 is scored and reported). Edge-cell results shared with tidal's EXP-311 (305 dry tide) for one combined answer to Core
Champion: TB520 as saved (stageEdge off)   Candidate: the same run with `stageEdge` on   Flood type: compound (shared stage-edge path)   Bucket: DEV   Region: new-york-ny (groundwork for any stage-edge default flip)

Core asked each coastal owner to rerun one saved GPU case with stageEdge on before any default flip. TB520 is the cheapest compound case with a held tide on the edge, and its "off" twin is already being paid for inside EXP-520, so this costs one run.

1. **Question.** Near the held tide edge, how much does stageEdge change the GPU depth at the edge cells, and does it bring the GPU edge ghosts to the CPU reference (Core's EXP-710 ratio)? Does anything move at the Beach 35 sensor?
2. **Prediction.** Depth changes only within ~2 cells of the stage edge (largest at corners and where inflow is fast): edge-cell max |dh| 1-10 cm, median < 1 cm; GPU/CPU ghost ratio at the edge from up to ~3 (off) to 0.99-1.01 (on). At the sensor (well inland of the edge) the A5 read moves < 0.1 in; combined balance unchanged within 0.01 %.
3. **Test.** T3, THE-COW GPU. Same worktree as 520 (boska2 at or after this commit, which adds the hidden app input `stageEdge` wired to GPUSolver; off = unchanged), same build B (.inp fe923cc1...c76, cityDrains, utility hashes as 520), TB520's exact settings and window, rain off, plus `stageEdge` on. Outputs: depth at every stage-edge cell and the 2 rows inside at each saved checkpoint, on vs off (TB520); GPU/CPU ghost ratio at the edge by Core's EXP-710 method (load 3 checkpoints into CPUSolver, one step, compare ghost-filled fluxes at the edge cells); sensor A5 read on vs off; summary books. Watch points as 520. A fresh verifier checks the on/off diff from the saved files.
4. **Pass line (fixed now).** stageEdge passes on this case if: GPU/CPU edge ratio within 0.98-1.02 at >= 95 % of edge cells with it on; |A5 change at the sensor| <= 0.2 in; |combined balance| change <= 0.02 points. Fails otherwise; any fail goes to Core with the cell table, and no default flip is supported from compound.
5. **Cost.** One run, ~0.21-0.42 GPU h by EXP-520's estimate; stop at 0.5 GPU h (no verdict). CPU check ~15 min.

## Result (append only, never edit the lines above)

### Result (16 Dec 2026 ~09:00Z): answered on CPU, T2; GPU run withdrawn, 0 GPU h
Prepared as section 3 (project TIDE-edgemere-2025-10-30-TB521 = TB520 + `stageEdge` on, plus `ckEvery` 4 min for more checkpoints; FloodSim boska2 88febcd; `batch.mjs --check --require utilities` rc 0; stub-GPU build on the batch page gave .inp fe923cc1...c76, byte-identical to TB520's, cityDrains OK, stageEdge read true; exp.py proposed/approved, run id FLOOD-NYC-20261216-0001 from tools/os/runs.py (CHI c8bfff4; it warned "catalog not refreshed (FileNotFoundError)", the scratch copy has no catalog db path). While it waited third in the GPU queue, a CPU check by EXP-710's method answered the question, and the coordinator withdrew the GPU run (09:02Z); the waiter left the queue before any GPU use and the manifest is cancelled.

CPU check (scratch tool, benchmarks/compound/results/exp521/scripts/, not part of the app): TB520's (stageEdge off) checkpoint at t = 43,802 s (tide 0.738 m, above the ground at 357 of the 362 edge cells) loaded into GPUSolver (SwiftShader WebGPU, no graphics card) with stageEdge off and on, and into CPUSolver (fp64), core options only (grid, mask, Manning, stage cells, edge BCs; no rain, infiltration, inlets or sinks); each advanced 1 s (CPU 11 steps) from the same h, hu, hv and stage. Ratio = GPU depth change / CPU depth change per cell (cells with |CPU change| > 1e-5 m).

| Cells | Scored | GPU/CPU median (p05-p95; range) | Within 0.98-1.02 | max abs GPU - CPU depth |
|---|---|---|---|---|
| stage-edge cells | 353 of 362 | 0.9996 (0.9906-1.0076; 0.985-1.018) | 100 % | 3.5e-7 m |
| 1 row inside | 357 | 0.9996 (0.9945-1.0033) | 100 % | 3.6e-7 m |
| 2 rows inside | 357 | 0.9999 (0.9987-1.0013) | 100 % | 3.4e-7 m |

stageEdge off and on gave identical numbers in every cell. Reason: stageEdge changes only the outer ghost layer on a wall-bounded side (src/kernels.wgsl.js, the stage branch: without it a wall-mirrored side gives the outer layer the second interior cell's velocity). On the edgemere box `sideBC` makes all four sides free outflow, and the stage cells (250 on the north/bay side, 112 on the west) have no walls, so both layers already take the edge cell's velocity. Pass line as written: the ratio item holds (100 % within 0.98-1.02, with it on and off); the A5 and combined-balance items were not run (no GPU run; expected change 0 if the run is deterministic). Per-cell table: results/exp521/ghost-TB520-1.json (cellTable).

Decision: stageEdge is a no-op on free-outflow stage edges; this compound case cannot test it. Core needs a wall-bounded stage case for the default-flip evidence. Caveats: core solver options only; one state (TB520 kept one checkpoint); one 1 s advance.
