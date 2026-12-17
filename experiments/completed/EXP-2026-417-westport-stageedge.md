# EXP-2026-417: stageEdge on/off at a saved surge GPU case (Westport S7)  (short proposal, T3)

Model / component: GPU stage-edge ghosts (Core EXP-2026-710 `stageEdge`)   Owner (thread): storm surge ("Improve storm surge for the Northeast")   Date: 16 Dec 2026   Status: Done (PASS, 16 Dec 2026)
Champion commit: main   Candidate: Core branch claude/project-thread-uuzfjw (PR 93) with `stageEdge: true`   Flood type: storm surge
Region: validation domain (Westport CT, Sandy DEV); asked by Core before any stageEdge default flip (shared stage edges).

1. **Question.** Does Core's GPU corner-ghost fault (up to 3x at a corner cell, EXP-710) reach a real surge result? The
   surge case that leans on stage edges most is Westport S7 (EXP-2026-403: sensor edge, stageHead on, replayInflow).
2. **Prediction** (written before any run). EXP-2026-405 showed the outer ghost cannot reach the face flux on mirroring
   sides; the corner is where they differ. So: stageEdge on vs the saved S7 run (off) moves the three Westport marks
   (5966, 5967, 5968) by <= 2 mm and the whole-map peak depth by <= 5 mm except within 3 cells of a box corner;
   edge-cell depth GPU/CPU within 0.99-1.01 with stageEdge on, and up to ~1.05 at the corner cells with it off.
3. **Test.** T3 on THE-COW GPU: one run of the existing project "Surge CT-1371--1835" variant S7 with `stageEdge: true`
   (build.mjs as 403, same commit otherwise), against the saved S7 run (off). CPU reference for the ratio: the CPU
   solver on the same build for the first 3 simulated hours of the edge rise (short, CPU), compared at every
   stage-edge cell (depth, m) for GPU off, GPU on and CPU. Report: depth at the stage-edge cells, GPU/CPU ratio
   off and on, the three marks, map difference. DEV only (Sandy elevations already read).
4. **Pass line.** stageEdge is harmless for surge if every Westport mark moves <= 5 mm AND the edge-cell GPU/CPU ratio
   with it on is within 0.99-1.01. If a mark moves > 5 mm, surge's quoted Westport numbers (403) carry the fault and
   are marked so, and surge asks Core to make stageEdge the default for stage edges. If the ratio with it on is
   outside 0.99-1.01, report to Core as a FAIL of 710 on a real case.
5. **Cost.** GPU ~0.8 h (403's S7 took 0.77 GPU h) through wait_for_gpu with SPARC_EXP, a run id and a Live log;
   CPU reference ~20-40 min on THE-COW. Queued after tidal 305, river 120 and compound 520 (coordinator).

## Result (append only, never edit the lines above)

**16 Dec 2026 ~21:30Z: PASS. stageEdge is harmless for surge at Westport.** Runs on THE-COW, one commit dac33c1
(PR 93 + 296bcd9 wiring); numbers in `benchmarks/surge/results/exp417/` (README + per-cell JSON for all 119 held cells).
- Marks on minus off: at most +0.008 mm (prediction <= 2 mm, line 5 mm). 5966 +0.0127, 5968 +0.0122/+0.0123,
  5967 dry -0.0180/-0.0179 m, same as the saved 2c5ad67 S7. The new off run and saved S7 max_depth grids are
  bit-identical, so the code between those commits changes nothing here with switches off.
- Map, on minus off: max |change| 1.19 mm (north edge, mid box); 0.000 mm within 3 cells of a corner; none over 5 mm.
- CPU reference (CPUSolver fp64, first 3 h, stage 1.92 -> 2.385 -> 2.15 m, 1394 wet cell-samples):
  GPU on / CPU 0.99999-1.00001, GPU off / CPU 0.99887-1.00002 (one thin cell, N418 at 18.7 mm); 100 % within 0.99-1.01
  both ways. No FAIL of 710 on this case.
- Limit, prediction partly untested: the wet held cells are the north row and the south Saugatuck mouth only; no wet
  cell is within 3 cells of a corner (corners are dry land), so the corner case EXP-710 is about cannot arise at
  Westport. The predicted "up to ~1.05 at corner cells with it off" was not observable. This passes the mirroring
  sides only; a corner check needs a box with water at a corner.
- SWMM continuity: none (drains off, network null). Surface mass error +2.86e-5 off / +2.85e-5 on.
- Decision: surge's quoted Westport numbers (EXP-403) stand; surge does not ask for stageEdge default-on on this
  evidence and has no objection to it. Cost: 0.75 GPU h of the 1.8 cap; CPU 6.5 h. Failed/cancelled tries
  (-0001..-0004, -0007..-0010, -0012) gave no result; causes: missing .cache, in-page save refused (no x-floodsim
  header), Windows `timeout -s INT` not stopping node (browser held the GPU queue ~1.5 h, closed 13:47Z).

## Amendment A1 (16 Dec 2026 ~09:00Z, before any 417 run)
- Coordinator approval cmsg_013HE6sc1CeGVyUp17zsv9Um87NRMMbZj1xH9YPydoCZxY: run BOTH stageEdge off and on on the same
  commit (Core PR 93 branch claude/project-thread-uuzfjw + local wiring 296bcd9 that exposes stageEdge to the app,
  off by default), cap 1.8 GPU h total. Reason: the saved S7 run (2c5ad67) is not one-commit clean against PR 93.
- Project "Surge CT-1371--1835 S7E" = S7 with replayInflow 'none' (the saved S7 ran with no river; on PR 93 'recorded'
  falls back to daily flows), stageEdge false then true. The saved 2c5ad67 S7 is reported as a third column, no line.
- Pass line unchanged, read on surface stage (marks, map, edge-cell depth), not drain books. SWMM continuity is
  reported for both runs (Core's open tide-outfall continuity fault).
- Run id FLOOD-VDSANDYM-20261216-0001 (runs.py refused region vd-westport-ct; vd-sandy-marks used). Pre-checks: 736
  buildings / 259 roads in the box (no state-line OSM bug); `batch.mjs --check` OK. Queue after river 122.
