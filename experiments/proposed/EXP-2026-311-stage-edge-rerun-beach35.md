# EXP-2026-311: stageEdge on vs off on the saved Beach 35 tide run (EXP-305), for Core's default decision  (short proposal, T3)

Model / component: GPU stage-edge ghost cells (Core EXP-2026-710 `stageEdge`, GPU only, off by default; Core branch claude/project-thread-uuzfjw, FloodSim PR 93)   Owner: tidal cycle 3   Date: 16 Dec 2026   Status: Proposed (send to coordinator for approval; queue after EXP-305, river EXP-120 and compound EXP-520)
Champion: EXP-305 as run (stageEdge off, build B fe923cc1, this branch 9ea1102)   Candidate: the same run with stageEdge on   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (19 Apr 2026, already scored by 305; nothing tuned on it)

Why this case: Core's EXP-710 says stageEdge stays off until the tidal, surge, sea-level and compound owners each rerun
one saved GPU case with it. EXP-305 is the tidal case with the most edge in play (Inwood stage held on the whole bay
edge, corner cells at the box ends), it is on the current build, and its first checkpoint is kept, so the off path on
the new code can be proved bit-identical before any GPU hour is spent on the on run. A CPU twin of the whole box is not
affordable (EXP-300: ~2.4 h CPU for a smaller window), so the CPU reference is the cut below.

1. **Question.** Does stageEdge change what the tidal model reports at the edge and at the sensor? Kills: "the GPU
   edge ghost fault (up to 3x GPU/CPU at a corner cell, EXP-710) matters for tidal runs".
2. **Prediction.** Edge-cell depths move by < 1 cm except at the 2-4 box-corner cells (up to 3-6 cm); the A5 read at the
   Beach 35 sensor moves by < 0.1 in and its onset by < 2 min, because the sensor is fed through the pipes ~150 m in from
   the edge; the box tide inflow moves by < 1 %; combined balance unchanged within 0.01 %.
3. **Test.** (i) T0 on THE-COW: merge uuzfjw into this branch; with stageEdge absent, run to EXP-305's first checkpoint
   and compare bit for bit (h, hu, hv) with the kept checkpoint; any difference = stop, no GPU. (ii) T3: EXP-305 rerun
   with stageEdge true, nothing else changed, through wait_for_gpu.sh with its own SPARC_EXP. (iii) CPU reference: the
   CPU solver on a 60 x 60 m cut at the worst corner cell and at one straight-edge cell, 30 sim-min around high water,
   with the same imposed stage. Report for every stage-edge cell: depth off/on, and at the reference cells GPU-off/CPU and
   GPU-on/CPU ratios; plus the sensor's A5 read, onset, box inflow and books, off vs on.
4. **Pass line (fixed now).** stageEdge is SAFE FOR TIDAL if (a) the off path is bit-identical at the checkpoint;
   (b) GPU-on/CPU at the reference cells is within 0.98-1.02; (c) the sensor's A5 peak moves by <= 0.3 in and onset by
   <= 5 min. If (b) holds and (c) fails, the edge fault was in the 305 verdict: 305 is reported both ways and the
   finding goes to Core. If (b) fails, Core's fix does not carry to this box: report to Core, no default change.
   No verdict on H3 changes from this experiment alone; 305's own line is not re-applied.
5. **Cost.** T0 minutes; one GPU run ~0.75 h (EXP-305's actual time decides; cap 1 GPU h); CPU cut ~20 min. Coordinator
   approval needed (GPU). Independent verifier: a fresh subagent reads the two summary.json files and the cut output.

## A1 (16 Dec 2026 ~03:25Z, before any run; approved by the coordinator 03:21Z, cap 1 GPU h)
- Outputs aligned with compound's EXP-521 (TB520 rerun) so Core gets one combined answer: depth at every stage-edge cell
  and the 2 rows in, off vs on, at each checkpoint; GPU/CPU edge ratio by EXP-710's method from 3 checkpoints (added to the
  CPU cut of section 3); sensor A5 change; books. Compound's line (ratio 0.98-1.02 at >= 95 % of edge cells, sensor
  <= 0.2 in, balance change <= 0.02 points) is printed beside ours; the verdict uses section 4 as written.
- stageEdge has no app input on this branch: take compound's off-by-default checkbox (boska2 405c7be, id stageEdge) or
  the same wiring, and show in the T0 that absent and unchecked are bit-identical.

## Result (append only, never edit the lines above)
