# EXP-2026-712: real-GPU test:gpu on THE-COW for stepEnergy (707) and stageEdge (710)  (short proposal, T2)

Model / component: GPU solver (src/kernels.wgsl.js, src/solver-gpu.js)   Owner (thread): Core cycle 5   Date: 2026-12-16   Status: Proposed
Candidate: claude/project-thread-fkopqq (PR 95) at 6a4660b; options `stepEnergy` and `stageEdge`, both off by default.
Region / hazard: region-neutral (shared numerics); no TEST/SEALED data, no real-site run.

1. **Question.** Do the GPU ports of stepEnergy (EXP-707 A3/A5) and stageEdge (EXP-710), passed so far only on cloud
   SwiftShader (fp32 through Dawn on the CPU), give the same results on THE-COW's real GPU, and does the rest of the GPU
   suite still pass there?
2. **Prediction.** Every section of `npm run test:gpu` PASS on the real GPU; the stepenergy section's step-weir rows with
   stageEdge GPU/CPU 0.999-1.001 and the 45-degree scene to 0.1 %, as on SwiftShader; option absent vs false bit-identical.
   Real-GPU vs SwiftShader differences, if any, at fp32 rounding level only (4th digit).
3. **Test.** T2: one `npm run test:gpu` (whole suite, headless Chromium, real WebGPU) on THE-COW through CHI
   tools/gate2/wait_for_gpu.sh behind the flood queue, SPARC Live log Flood--core5-testgpu.log.
4. **Pass line.** All sections PASS and the stepenergy/stageEdge lines meet the prediction. Any FAIL = finding; the port
   stays "SwiftShader only" and the failing section is compared to SwiftShader row by row.
5. **Cost.** est. 0.3-0.6 GPU h, capped at 1 GPU h (stop if over). No data download, nothing deleted.

## Result (append only, never edit the lines above)
