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
