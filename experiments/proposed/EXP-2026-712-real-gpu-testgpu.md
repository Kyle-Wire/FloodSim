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

**16 Dec 2026, 14:13-14:18Z. FAIL (finding).** THE-COW, NVIDIA GeForce RTX 5070 Ti, WebGPU adapter "blackwell", Edge with
`--enable-unsafe-webgpu --ignore-gpu-blocklist`, at main 90a5825 (PR 95 merged). Run id FLOOD-NEUTRAL-20261216-0001, Kyle's
approval (card 13:25Z), queued behind compound EXP-2026-523, won the queue 14:13:27Z after 5/5 free checks. Wall 290 s,
0.08 GPU h of the 1.0 cap. PR 251 gate count of GPU users 60 s into the test: 9 (the gate sees test:gpu).
- PASS: stoker (L1 1.60e-3, steps 314/314), ritter (L1 2.53e-3), sheet flow F26 (GPU/CPU 1.0000, GPU/kinematic 1.014).
- FAIL: bridge loss BR-7 on one check: BR-4 still box vmax 4.5e-6 m/s against the absolute limit 1e-6 (gpu-suite.js).
  Its other checks passed: afflux GPU 0.0774 m = CPU 0.0774 m (hand 0.0926), off identical, LTS and subgrid refused, mass 4.0e-6.
- NOT RUN: every later section (wall friction, stage head, stepEnergy/stageEdge, analytic cases, rain, inlets, GI, tiles):
  the suite stops at its first exception, and results-gpu.json was not written. So there is still no real-GPU verdict on
  EXP-707 or EXP-710; both ports stay "SwiftShader only".
- The tracked tests/results-gpu.json is from 160e518, before the bridge section existed: this was likely BR-7's first
  real-GPU run. The absolute 1e-6 limit differs from the wall-friction section, which judges its still box against its own
  no-term drift. Next: EXP-2026-714 (cloud diagnostic, fp32 floor or band effect), then EXP-2026-715 on THE-COW.
- Closed with `exp.py finish FloodSim/EXP-2026-712 --status failed --gpu-h 0.08` and `runs.py update ... --status failed`.
