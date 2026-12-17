# EXP-2026-714: is the bridge-loss still-water fail on THE-COW an fp32 floor or a port bug?  (short proposal, T2)

Model / component: GPU solver form-loss band (BR-4 check in tests/gpu-suite.js)   Owner (thread): Core cycle 5   Date: 2026-12-16   Status: Proposed (standing approval: T2, cloud CPU, DEV, < 1 h)
Trigger: EXP-2026-712 FAIL. On the RTX 5070 Ti the BR-4 still box (20 x 20, 2 m, sin/cos bed, K 0.42 band at i = 10, 1,800 s)
gave vmax 4.5e-6 m/s against the suite's absolute limit 1e-6; every other bridge check passed (afflux GPU = CPU 0.0774 m).
Region / hazard: region-neutral; no TEST/SEALED data.

1. **Question.** Does the K 0.42 band itself move still water on fp32, or is 4.5e-6 m/s the fp32 well-balanced floor of
   this bed with no band at all? (The wall-friction section already judges its still box against its own no-term drift.)
2. **Prediction.** On cloud SwiftShader: drift with the band and with formLoss absent within a factor 1.5 of each other,
   difference < 1e-6 m/s; CPU fp64 both < 1e-9. (Prediction made before running; real-GPU magnitude unknown.)
3. **Test.** New diagnostic section `--only stillband` in tests/gpu-suite.js: the BR-4 box run three ways (band, formLoss
   absent, all-zero formLoss) on the GPU, plus the band on the CPU; vmax at 600 s and 1,800 s. Cloud Chromium on SwiftShader.
4. **Pass line (fixed now).** "fp32 floor" if |vmax_band - vmax_absent| <= 1e-6 m/s at 1,800 s on SwiftShader; then the
   BR-4 check changes to the wall-friction form (band drift no more than 1e-6 m/s above its own no-band drift) as 712 A1,
   disclosed as a check change after a fail, and must be confirmed on the real GPU (EXP-2026-715, `--only bridge` then the
   whole suite, needs approval). "Port bug" if the band adds > 1e-6 m/s: the absolute check stays and the band kernel is
   read against the CPU. If SwiftShader shows < 1e-6 both ways, NO VERDICT on mechanism (real-GPU-specific rounding):
   715 then measures the same three ways on THE-COW.
5. **Cost.** Cloud CPU only, ~10 min. No GPU on THE-COW, nothing downloaded or deleted.

## Result (append only, never edit the lines above)

**16 Dec 2026, ~15:35Z. Verdict: fp32 floor (pass line met).** Cloud Chromium 1243, WebGPU adapter swiftshader, branch
fkopqq at b4085fb. GPU vmax (m/s) at 600 / 1,800 s: band 6.30e-6 / 6.25e-6, formLoss absent 6.05e-6 / 6.47e-6, all-zero
formLoss 6.05e-6 / 6.47e-6 (identical to absent); CPU fp64 with the band 1.39e-14. |band - absent| at 1,800 s = 2.2e-7
<= 1e-6. The bed alone drifts ~6e-6 m/s on fp32 with no band, so the absolute 1e-6 limit could not pass on any fp32
device; it was never run on one before 712 (tracked results-gpu.json predates the section). Prediction (within x1.5,
difference < 1e-6) held. As written in line 4, the BR-4 check now follows the wall-friction form (band drift <= no-band
drift + 1e-6 m/s), recorded as 712 A1: a check change after a fail, disclosed here. Real-GPU confirmation = EXP-2026-715.
- 16 Dec ~16:05Z: `--only bridge` on SwiftShader with the 712 A1 check PASS (2,072 s): afflux GPU 0.0774 = CPU 0.0774 m,
  still vmax 6.4e-6 vs no band 6.3e-6 m/s, off identical, refusals true, mass 4.2e-6. Real GPU = EXP-2026-715 (run
  FLOOD-NEUTRAL-20261216-0002, queued 16 Dec ~15:55Z at aaaf246).
