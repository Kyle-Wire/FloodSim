# EXP-2026-314: stageEdge on vs off on a wall-bounded tide edge (Hamilton Beach, EXP-304 set-up, sides closed)  (short proposal, T3)

Model / component: FloodSim GPU stage edge (Core EXP-710 `stageEdge`, flags bit 16; real-GPU port passed EXP-715, PR 105)   Owner: tidal cycle 4   Date: 16 Dec 2026   Status: Proposed
Champion: main (stageEdge off)   Candidate: stageEdge on   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (15 Nov 2024 tide, Hamilton box, already spent as DEV by EXP-304)
Replaces the rethink of EXP-311 (compound EXP-521: on edgemere's free-outflow sides stageEdge is a no-op, ratio 0.9996).

1. **Question.** Core holds the default flip of stageEdge until tidal, surge and sea level each rerun a saved case on/off.
   Edgemere could not test it (no wall-bounded stage side). On a tidal box whose stage edge meets walls (app "Other
   edges" = closed, walls wherever the run holds a level), does stageEdge remove the GPU edge ghosts without moving
   anything a tidal verdict reads? Kills "stageEdge is safe to flip for tidal" if sensor reads or books move.
2. **Prediction (before running).** Same project as EXP-304 (Hamilton, real NYC drains, stageNet, 15 Nov 2024, Rockaway
   Inlet edge, 1,674 stage cells), sides = closed in both runs, one run off, one on, same commit. (i) Edge cells within 2
   cells of a wall corner: off shows outer-ghost discharge ratios outside 0.98-1.02 in >= 1 % of edge cells (Core's 1.012
   at a step, up to 3.1 at a corner); on puts >= 99 % within 0.98-1.02. (ii) The six scored sensors' A5 peak reads move
   < 0.1 in between off and on (sensors are >= 100 m from the box edge). (iii) Combined books |raw| <= 0.1 % in both.
   (iv) Closing the sides itself moves Hamilton reads vs EXP-304 (free) by < 0.3 in (printed, not part of the verdict).
3. **Test.** T3, two GPU runs on THE-COW through `tools/gate2/wait_for_gpu.sh` (SPARC_EXP=FloodSim/EXP-2026-314,
   SPARC_RUN_ID from tools/os/runs.py, Live log Flood--<run_id>.log), `tools/batch.mjs <project> --check --require utilities`
   before the gate, watch points + first checkpoint kept, exchangeLog off. Ratio table as compound EXP-521 does it
   (per stage cell, saved checkpoint, one 1 s advance, GPU vs CPU) for both runs. Scored by benchmarks/tidal/score.py (A5).
4. **Pass line (fixed now).** PASS (stageEdge safe for tidal) if all hold: on has >= 99 % of stage cells within 0.98-1.02;
   every scored sensor's peak read differs < 0.1 in between on and off; both runs' combined |raw| <= 0.1 %. FAIL if any
   sensor moves >= 0.1 in or books break: report to Core, no flip. If off already has >= 99 % within band, "no ghost on
   this box" is reported and the pass line is read on (ii)-(iii) only.
5. **Cost.** ~0.4 GPU h each (EXP-304 took 0.41 GPU h), cap 1.0 GPU h for both; stop at the cap with no verdict.
   Cheaper test considered: CPU-only ratio from a checkpoint (as 521) answers (i) but not (ii)-(iii); the flip needs (ii).

## Result (append only, never edit the lines above)

16 Dec 2026, run FLOOD-NYC-20261216-0005, FloodSim 0dd24fb, 2709 s GPU (E0 1515 s, E1 1194 s; cap 3600 s). Details:
benchmarks/tidal/c4/exp314/README.md. (i) Off already 100 % of scored stage cells within 0.98-1.02 at the first
checkpoint (on identical): "no ghost on this box", pass line read on (ii)-(iii). (ii) All 5 scored sensors' A5 peak
reads E1 - E0 = 0.00 in. (iii) Combined books -0.020 % both runs. (iv) Closed vs free (EXP-304 TR2): <= 0.03 in.
Reading by the written rule: PASS. Caveat: stageEdge changed nothing measurable (max depth identical in every cell;
ghost ratios identical in every cell at 4 states incl. near high water, where off has 94 % of edge cells in band);
Core to check the branch acts on this box's stage cells before citing it as a ghost fix.

Owner's reading (tidal cycle 4, 16 Dec ~23:15Z): PASS by the written rule, on (ii)-(iii). Prediction (i) was wrong: off
showed no ghost at low tide (I expected >= 1 % out of band). The ghost ratios are SwiftShader WebGPU against the fp64 CPU
on saved checkpoints, as in EXP-521, not the RTX card. Near high water 6 % of edge cells sit out of band with the flag
off AND on, identically, so that spread is not the outer-ghost case stageEdge treats. stageEdge is safe for tidal on
this box (reads and books unchanged), and this run says nothing about whether it fixes ghosts. Chart: project files
flood-tidal/17-exp314-stageedge-walled-hamilton.png.
