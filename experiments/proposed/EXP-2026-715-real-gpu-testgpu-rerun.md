# EXP-2026-715: real-GPU test:gpu rerun on THE-COW after the BR-4 check fix  (short proposal, T2)

Model / component: GPU solver (whole test:gpu suite)   Owner (thread): Core cycle 5   Date: 2026-12-16   Status: Proposed (needs approval: GPU)
Candidate: claude/project-thread-fkopqq with 712 A1 (BR-4 still box judged against its own no-band drift, EXP-2026-714).
Region / hazard: region-neutral; no TEST/SEALED data, no real-site run.

1. **Question.** With the BR-4 check fixed, does the whole suite pass on the RTX 5070 Ti, and do the stepEnergy (707) and
   stageEdge (710) GPU ports match SwiftShader there?
2. **Prediction.** Bridge: band drift ~4.5e-6 m/s, no-band drift within 1e-6 of it, PASS. Every other section PASS, the
   stepenergy lines GPU/CPU 0.999-1.001 and absent vs false bit-identical, as on SwiftShader.
3. **Test.** First `npm run test:gpu -- --only stillband` and `--only bridge` (minutes), then the whole suite, all through
   CHI tools/gate2/wait_for_gpu.sh with a run id, SPARC Live log Flood--core5-testgpu2.log.
4. **Pass line.** All sections PASS and the stepenergy/stageEdge lines meet the prediction. Any other FAIL = finding; the
   failing section is compared to SwiftShader row by row; 707/710 stay "SwiftShader only".
5. **Cost.** est. 0.3-0.6 GPU h, capped at 1 GPU h (712 used 0.08 h before stopping). Nothing downloaded or deleted.

## Result (append only, never edit the lines above)

**16 Dec 2026, 15:57-16:16Z. PASS.** THE-COW, NVIDIA RTX 5070 Ti (WebGPU adapter "blackwell"), Edge, FloodSim aaaf246,
run FLOOD-NEUTRAL-20261216-0002, coordinator approval via inbox (CHI a01661d). Wall 1,114 s = 0.31 GPU h of the 1.0 cap.
GPU-user count 60 s into the suite: 9.
- stillband: GPU vmax 600/1,800 s band 4.74e-6/4.59e-6, absent 4.74e-6/4.59e-6, zero identical; CPU 1.39e-14 m/s.
  The real-GPU fp32 floor of this bed is ~4.6e-6 m/s with or without the band (confirms EXP-714 on real hardware).
- bridge: afflux GPU 0.0774 = CPU 0.0774 m (hand 0.0926), still 4.5e-6 (no band 4.5e-6), off identical, refusals true. PASS.
- whole suite PASS in 752 s, results-gpu.json written on THE-COW (not committed here). stepEnergy with stageEdge on,
  GPU/CPU: H0.05 dz0.5 0.9999, H0.05 dz2 0.9996, H0.1 dz0.5 1.0000, H0.2 dz0.1 1.0000 (was 1.0115 before stageEdge),
  H0.2 dz2 1.0001, ramp 10 1.0001; still off 1.28e-7 / on 1.47e-7; absent = false; 45-degree q 0.9997 off / 1.0000 on;
  volume 1.0000. Stage head edge 0.689 / head 0.999 / stagnation 0.836 = CPU, off identical. Wall friction 1.1500 m = CPU.
  stoker, ritter, sheet flow, thacker, rain, inlets, GI, tiles, LTS and the rest: no failures.
- Prediction held (GPU/CPU 0.999-1.001, absent vs false identical). EXP-707 stepEnergy and EXP-710 stageEdge GPU ports
  now PASS on a real GPU as well as SwiftShader. Default flips still wait on the owners' saved-case reruns (710) and Kyle.
- Closed: `exp.py finish FloodSim/EXP-2026-715 --status done --gpu-h 0.31`; `runs.py update ... --status completed --validation passed`.
