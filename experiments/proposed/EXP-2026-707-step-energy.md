# EXP-2026-707: Keep discharge and head on a bed step's top (FLD-E6)  (short proposal, T2)

Model / component: shared numerics, hydrostatic reconstruction (src/solver-cpu.js; GPU after a CPU pass)   Owner (thread): Core   Date: 12 Dec 2026   Status: Proposed
Champion commit: main (after PR 81's base)   Candidate branch/commit: claude/core-step-energy-*   Flood type (FloodSim only): shared (sea level, ponding, tidal, surge)

FLD-E6 (sea level, EXP-2026-602, PR 83): 5 cm of head over a lip passes 0.95 of the ideal weir at step/head 1, 0.69 at
5, 0.57 at 20; a 10 m ramp of the same rise is within 3 %; halving dx barely helps.

Diagnosis: hydrostatic reconstruction (Audusse et al. 2004) lifts the face to the step's top and carries the cell's
SPEED onto it, so a deep slow approach of depth h hands the face hs·u = q·hs/h, a fraction of its discharge q that falls
as the step grows; the face then sees nearly still water and passes about a dam-break flux. Morales de Luna, Castro &
Parés (arXiv:1210.6265) show HR's answer stops depending on a large step and recommend reconstructions that keep moving
steady states (subsonic reconstruction, Bouchut & Morales de Luna). Valiani & Caleffi (arXiv:1912.05465) recommend total
head conservation across a step with the step force from the momentum balance. Chen & Noelle (IGPM 440, 2015) fix HR
for thin films running DOWN slopes, not this.

Candidate `stepEnergy` (CPU option, default false; off = identical): where the bed rises from a cell to the face and
the cell's flow is a subcritical approach toward the face, the state on the step's top keeps the cell's discharge and
total head (subcritical Bernoulli root, critical when the head cannot carry q; never deeper than the still surface
carried over); the step force on that side is the momentum-flux difference between the cell and the step state (at rest
it equals HR's hydrostatic term, so still water stays still); and a cell beside a step taller than the thinner column is
reconstructed first order (MUSCL slopes across a step otherwise lose the head).

Disclosure: the candidate was built by looking at H = 0.05 m, dz in {0.05, 0.25, 1.0}, ramp 1 m and 10 m, dx 1 and
0.5, crest 3 m frictionless (benchmarks/core/exp707/step-weir.mjs --quick). Exploratory numbers (stepEnergy on):
0.97-1.01 of the ideal weir on all 9 (off: 0.57-0.98). Those cases are spent for the verdict.

1. **Question.** Does stepEnergy give the weir discharge over steps it was not tuned on, without breaking still water or
   the mass books? Kills the candidate if it only fits the tuning heads.
2. **Prediction.** Held-out (H 0.02 / 0.1 / 0.2 m x dz 0.1 / 0.5 / 2.0 m, ramp 1 m and 10 m, dx 1, crest 3 m):
   0.96-1.03 of the ideal weir, ramp cases within 2 % of off. Still water over random steps: |hu| below 1e-12.
   Books below 1e-10. npm test unchanged (default off).
3. **Test.** T2 CPU, benchmarks/core/exp707/step-weir.mjs --heldout (cloud). DEV only (synthetic).
4. **Pass line.** Every held-out step case (ramp 1 m) within 0.95-1.05 of the ideal weir; every ramp case (10 m) within
   2 % of off or closer to 1; still water max |hu| < 1e-12; |books| < 1e-10; npm test passes. Any miss = FAIL as built.
5. **Cost.** CPU minutes in the cloud. GPU port and an independent check of the port only after a CPU pass.

## Result (append only, never edit the lines above)
12 Dec 2026 ~20:05Z, cloud CPU, `node benchmarks/core/exp707/step-weir.mjs --heldout` (results/step-weir-*-heldout.json).
**FAIL as built, on one case of 18.** Held-out step cases (ramp 1 m), ratio to the ideal weir, off → on:

| H (m) | dz 0.1 | dz 0.5 | dz 2.0 |
|---|---|---|---|
| 0.02 | 0.686 → 1.006 | 0.558 → 1.000 | 0.534 → 1.000 |
| 0.10 | 0.949 → 1.005 | 0.686 → 1.006 | 0.566 → 1.001 |
| 0.20 | 1.040 → **1.072** | 0.797 → 1.019 | 0.609 → 1.002 |

Ramp cases (10 m): all within 2 % of off or closer to 1 (worst 0.917 → 0.966; 1.000 → 0.997). Still water over random
steps 2.1e-17; books |rel| <= 2e-12. Pass line: every step case within 0.95-1.05: 8 of 9 pass; H 0.2 / dz 0.1 gives
1.072 (off already 1.040). npm test 63/63 suites pass (default off).

What was learned: the defect is the speed carried onto the step (plain HR keeps u, so hs·u = q·hs/h) plus MUSCL slopes
across the step; keeping discharge and head and going first order beside a step removes the starvation at every
step/head ratio tried (0.53-0.80 → 1.000-1.019 for dz/H >= 2.5). Post hoc, not a result: the one miss is the only case
where the step is lower than the head (dz/H 0.5, lake 0.3 m deep), where the lake's approach speed adds velocity head and
the from-rest weir reference itself under-states q (off is also above 1). Next: amendment A1, written before any rerun,
scoring each case against a reference that includes the approach velocity head (Bernoulli from the held stage at the
lake's own speed), the same 18 cases plus 9 new ones with dz/H < 1; then the GPU port with an independent check.


## A1 (16 Dec 2026, Core, written before any rerun; candidate unchanged, d0c40cd)
- Reference. The from-rest weir q0 = sqrt(g) (2H/3)^1.5 leaves out the lake's approach velocity head. A1 scores each case
  against the ideal broad-crested weir on the TOTAL head at the held stage: q* solves q = sqrt(g) (2E/3)^1.5 with
  E = H + q^2 / (2 g (H + dz)^2) (fixed point; the lake's own depth H + dz, frictionless, so the held stage carries that
  head to the crest). q* depends only on H and dz, never on the model's q. The from-rest ratio stays printed beside it.
- Cases. The 18 held-out cases of the result above (spent; rescored, no new run needed for them beyond the rerun) plus 18
  new ones not seen before: H 0.05 / 0.1 / 0.3 m x dz/H 0.25 / 0.5 / 0.75, ramp 1 m and 10 m, dx 1, crest 3 m, on and off.
- Pass line (same form as line 4): every step case (ramp 1 m), old and new, within 0.95-1.05 of q*; every ramp case
  (10 m) within 2 % of off or closer to 1 (against q*); still water max |hu| < 1e-12; |books| < 1e-10; npm test passes.
  Any miss = FAIL as built.
- Prediction. H 0.2 / dz 0.1: q*/q0 about 1.05, so 1.072 -> about 1.02 (pass). New dz/H < 1 cases: 0.98-1.03 on,
  off 0.97-1.05 (a small step starves little). Risk: the shallowest new steps (dz 0.0125 m) sit near the first-order
  switch (step taller than the thinner column), where on and off may differ by the reconstruction alone.

## A1 result (16 Dec 2026 ~01:39Z, cloud CPU, `step-weir.mjs --a1`, results/step-weir-*-a1.json)
**FAIL against the A1 pass line**, and the miss is the reference, not stepEnergy. Ratio to q* (total head), off -> on:

| Step cases (ramp 1 m) | dz/H 0.25 | 0.5 | 0.75 | 1 | >= 2.5 |
|---|---|---|---|---|---|
| on | 0.933-0.934 | 0.944-0.952 | 0.948-0.957 | 0.945 | 1.000 (all six) |
| off | 0.919-0.920 | 0.914-0.925 | 0.908-0.917 | 0.892 | 0.534-0.782 |

Ramp cases (10 m): off and on agree within 0.2 % at every dz/H <= 1 (0.905-0.949 of q*), so a smooth 10 m ramp, where
stepEnergy does nothing, also sits 5-10 % under q*. Still water 2.1e-17; books <= 2.5e-12. 12 of 18 step cases miss
0.95 (all with dz/H <= 1). Prediction for H 0.2 / dz 0.1 (1.072 -> ~1.02) was wrong: q*/q0 there is 1.13, not 1.05.
Why: the held stage ghost carries the edge cell's speed (src/solver-cpu.js stage ghosts, zero-gradient velocity), so the
head the model feeds in is neither H (from rest, q0) nor H + u^2/2g (q*), but between; at dz/H >= 2.5 u is tiny and both
references agree, which is where on gives 1.000. The existing switch `stageHead` (surge P6) makes the stage still water
outside (Bernoulli from rest), which makes q0 the exact reference.

## A2 (16 Dec 2026, Core, written before the A2 run; candidate unchanged)
- Same 36 cases (18 spent held-out + 18 A1 cases, all now spent for tuning nothing; stepEnergy is not changed), each run
  with `stageHead: true` on both sides, scored against q0 (from rest, the reservoir the boundary now is). Also printed:
  the head the model carries mid-lake (eta + u^2/2g at x = 6 m) and q against the weir on that measured head.
- Pass line: every step case (ramp 1 m) within 0.95-1.05 of q0; every ramp case (10 m) within 2 % of off or closer to 1;
  still water max |hu| < 1e-12; |books| < 1e-10. Any miss = FAIL as built.
- Prediction: on 0.98-1.02 at every dz/H; off 0.53-0.80 at dz/H >= 2.5 as before, 0.90-1.00 at dz/H <= 1; mid-lake head
  within 1 % of H.

## A2 result (16 Dec 2026 ~01:44Z, cloud CPU, `step-weir.mjs --a2`, results/step-weir-*-a2.json)
**PASS against the A2 pass line.** With the boundary a reservoir at rest (`stageHead`), ratio to q0, off -> on:
- Step cases (ramp 1 m), all 18: on 0.987-1.035 (dz/H >= 2.5: 1.000-1.035; dz/H <= 1: 0.987-1.029). Off 0.534-0.812 at
  dz/H >= 2.5, 0.937-1.027 at dz/H <= 1.
- Ramp cases (10 m), all 18: each within 2 % of off or closer to 1 (dz/H <= 1: off 1.029-1.045, on 1.031-1.045;
  dz/H >= 2.5: off 0.608-0.996 -> on 0.979-1.012).
- Still water 2.1e-17; books |rel| <= 3.8e-12.
Prediction: on 0.98-1.02 everywhere; got up to 1.035 (H 0.2 / dz 0.5) and 1.029 (dz/H 0.25), so slightly wide but inside
the line. Disclosures: the "mid-lake head" column printed NaN (index bug in the script: interior z indexed with a padded
index); it is not in the pass line and was not used. Open, not a stepEnergy question: smooth 10 m ramps run 3-4.5 % ABOVE
the from-rest ideal at dz/H <= 1 with stepEnergy off too (approach-flow numerics or the stageHead cap), worth a T1 look.
Next (cycle 4): GPU port of stepEnergy (src/kernels.wgsl.js) + test:gpu parity on THE-COW + an independent check of the
port; sea level's FLD-E6 boxes only after that.

## A3 (16 Dec 2026, Core cycle 4, written before the port is built or run): GPU port
- What. Port `stepEnergy` line for line to `src/kernels.wgsl.js` (Params.flags bit 8; `onStep` in fp32 with the same
  Newton and critical branch; first order beside a step taller than the thinner column in `recon`; the step state and the
  step force in `face`), `GPUSolver` option `stepEnergy` (default false). CPU untouched.
- Where it runs. Cloud container, Chromium WebGPU on SwiftShader (CPU, fp32, the real WGSL through Dawn), CPU only, under
  1 h: standing approval. A real-GPU `test:gpu` on THE-COW repeats it later; until then the port is "SwiftShader only".
- Cases (all spent for tuning: nothing in stepEnergy changes). GPU against CPU on the A2 scene (stageHead, ramp 1 m):
  H 0.05 / dz 0.5, H 0.05 / dz 2.0, H 0.1 / dz 0.5, H 0.2 / dz 0.1, H 0.2 / dz 2.0, and one 10 m ramp (H 0.05 / dz 0.5),
  each on and off; still water over steps (the CPU atRest scene) on the GPU; option absent vs false on the GPU.
- Pass line: every case GPU q within 1 % of CPU q with stepEnergy on (and off, as the control); on/off GPU ratio within
  2 % of the CPU's; still water on the GPU no more than 1e-6 m/s above its own drift with stepEnergy off; absent vs false
  bit-identical; GPU books |rel| < 1e-5 (fp32); the whole GPU suite passes on SwiftShader; npm test passes. Any miss =
  FAIL as built.
- Prediction: GPU/CPU 0.995-1.005 on and off; still-water drift on = off (the state at rest is untouched); fp32 Newton
  converges in under 10 steps.
- Independent check: a one-off reviewer reads the WGSL against the CPU code with no access to this result, and a second
  path, CPU `stepEnergy` on a 2D scene (step at 45 degrees to the grid), is compared with the GPU.

## A4 (16 Dec 2026, Core cycle 4, written before the run): sea level's FLD-E6 boxes with stepEnergy (CPU)
- What. Sea level's EXP-2026-602 line as registered (lip scene: lake bed 0.5 m below a crest, one-cell 1 m step, crest S
  3 m n 0.03 and L 60 m n 0.035, heads 0.02 / 0.05 / 0.1 / 0.2 m, dx 1, the held stage as in 602 with NO stageHead,
  steady when q changes <= 0.2 % over 10 min, max 3 h), its gradually-varied-flow reference and its tolerances
  (S 10 %, L 15 %, books 1e-9), run off (must reproduce 602: S 0.70-0.83, L 0.90-0.92) and on. The scene and reference
  are re-written in `benchmarks/core/exp707/slr-boxes.mjs` from 602's `lip.mjs` (branch cs2476, not merged); a check
  that off reproduces 602's numbers within 0.5 % guards the copy.
- Pass line: with stepEnergy on, all 8 cases pass 602's own verdict; off reproduces 602 (else the copy is wrong and
  nothing is scored). Any miss = FAIL.
- Prediction: S 0.93-1.05 on (the step starvation gone; friction left), L 0.95-1.02 on. Risk: the held stage carries
  the edge speed (A1), which may lift S above 1 at H 0.2.
- Not tested here: the LaPlace hollow (EXP-605/606, ~1 h CPU per case on real lidar). 603 says FLD-E6 costs ~4 % there,
  so a hollow run with stepEnergy is predicted to move the 2 h fill by under 5 %; it is left for the sea-level owner.

## A4 result (16 Dec 2026 ~02:12Z, cloud CPU 40 s, `slr-boxes.mjs`, results/slr-boxes-2026-12-16T02-12-12-893Z.json)
**PASS.** Off reproduces 602 (S 0.703-0.831, L 0.896-0.920; 602 reported 0.70-0.83 and 0.90-0.92), so the copy holds.
With stepEnergy on all 8 cases pass 602's own verdict: crest S (3 m, n 0.03) 0.948 / 0.989 / 1.008 / 1.026 at H 0.02 /
0.05 / 0.1 / 0.2 m (off 0.711 / 0.703 / 0.745 / 0.831, all FAIL); crest L (60 m grass) 0.990-1.005 (off 0.896-0.920).
Steady in 12-48 min, books <= 4e-15. Prediction (S 0.93-1.05, L 0.95-1.02) held. Sea level's 602 short-crest FAIL is
therefore numerics (FLD-E6) and stepEnergy removes it; the long-crest physics (a 5 cm sheet over 60 m of grass passes
far less than a weir) is unchanged, as it should be.

## A3 result (16 Dec 2026 ~02:30Z, cloud, Chromium 158 WebGPU on SwiftShader, `run-gpu-browser.mjs --only stepenergy`, 444 s)
**FAIL as written, and the misses are not stepEnergy's.** GPU/CPU with stepEnergy on: 1.0002, 0.9991, 1.0001, 1.0119,
1.0000, 1.0000 (H 0.05/dz 0.5, 0.05/2.0, 0.1/0.5, 0.2/0.1, 0.2/2.0, 10 m ramp). Misses: H 0.2 / dz 0.1 on 1.0119 AND
off 1.0115 (the control fails the same way); the 45-degree scene off: GPU/CPU 3.10 at cell (3,3) while on = 1.0000.
On/off ratios agree everywhere stepEnergy is the only change (H 0.2 / dz 0.1: GPU 1.0234, CPU 1.0232). Still water
3.1e-7 off vs 2.3e-7 on; absent = false bit-identical; GPU books <= 2.3e-6. Prediction (0.995-1.005 everywhere) was
wrong at the two stage-edge cases.
Cause (diagnosed after, `--only sediag`, not kept): the GPU stage ghosts on a wall-bounded edge mirror, so the outer ghost
layer takes the SECOND interior cell's velocity; the CPU's take the edge cell's (src/solver-cpu.js stageGhosts). With the
GPU ghost made the CPU's (EXP-2026-710 `stageEdge`), the 45-degree scene matches to 4 digits off and on, at every cell
printed. stepEnergy itself is ported faithfully: with it on, the step faces go first order and hide the ghost gap.

## A5 (16 Dec 2026, written before the rerun): A3 again with the GPU's stage ghosts as the CPU's
- Same cases, scene, T and pass line as A3, the GPU runs with `stageEdge: true` (EXP-2026-710); plus stageEdge absent vs
  false bit-identical. Cases are spent (A3 ran them); nothing in stepEnergy or stageEdge is tuned on them.
- Prediction: every GPU/CPU within 0.999-1.001 on and off, the 45-degree scene included; A3 is then passed by A5.

## A5 result (16 Dec 2026 ~02:50Z, cloud SwiftShader WebGPU, `--only stepenergy`, 417 s): **PASS**
GPU/CPU with stepEnergy on 0.9992-1.0001 on all six step-weir cases, off 0.9997-1.0000 (H 0.2 / dz 0.1 off 0.9930 vs
0.9930, was 1.0115 in A3); 45-degree scene off 0.9997, on 1.0000, on/off GPU 1.392 vs CPU 1.391; volume 1.0000. Still
water 3.1e-7 off / 2.3e-7 on; absent = false bit-identical for both stepEnergy and stageEdge; GPU books <= 3.0e-6.
Prediction (0.999-1.001) held except H 0.05 / dz 2.0 on, 0.9992 (fp32 Newton near the critical branch), inside the 1 %
line. The port is faithful on SwiftShader; a real-GPU `test:gpu` on THE-COW is still owed. The independent read of the
WGSL (A3's second check) is below when done.

## Independent check (16 Dec 2026, one-off reviewer subagent, read-only, given the code and not the results)
Verdict: **faithful.** recon/face/onStep match the CPU line for line (precedence weir > stepFlux > stepEnergy, gates,
step-force formula; wall zeroing order differs but cannot matter since the branch needs both cells wet-capable); off path
unchanged with the flag clear; stage ghosts with stageEdge = the CPU's set and source cell. Findings acted on: (1) stageEdge
dropped the implicitFriction predictor factor in stage 2 (the CPU's ghosts see the edge velocity after friction) -> the
factor is now applied to the edge cell's velocity; (2) fp32 Newton could divide by a slope rounded to 0 next to critical
-> guarded (`d > 1e-6`, else bisect toward hc); (6) README section added. Noted, not changed: (3) tolerance 1e-6 vs
1e-12 (fp32 floor); (4) on second-order sloping beds zL != zR, so the stepEnergy branch also acts at faces of uphill
subcritical flow on smooth slopes, not only at steps (same on CPU; ramps in A2 moved <= 2 %, worth a T1 look); (5) GPU
hdry 1e-5 vs CPU 1e-6 default (tests pass hdry). The A5 numbers were run before (1)-(2); neither case is in A5's scenes
(no friction, no near-critical Newton), and the whole GPU suite reruns after them.
