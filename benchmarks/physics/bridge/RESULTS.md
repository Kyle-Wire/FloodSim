# Bridge face loss: sandbox results

Record run: `results/2026-12-05T15-45-50-608Z.json`, CPU, code 611d947 (clean `src`), 16 min. Rules in CASES.md
(fixed before the term was built; amendment A1 before this run). Chart: `results/chart-2026-12-05.png`.

| Case | Rule | Result | |
|---|---|---|---|
| BR-1 K 0.05 | afflux 0.85–1.15× hand | 0.0098 m vs 0.0110 m, **0.89×** | pass |
| BR-1 K 0.42 | afflux 0.85–1.15× hand | 0.0774 m vs 0.0926 m, **0.84×** | **fail** (by 0.014) |
| BR-2 | off bit-identical | none = zeros = dry-only | pass |
| BR-3 | books ≤ 0.01 % | −1.9e-15 | pass |
| BR-4 | still water < 1e-9 m/s | 1.6e-14 m/s | pass |
| BR-5 | every path within 10 % of K/2 | 1 and 2 m cells: 0.94–1.05 at 0°, 30°, 45°; 4 m: 0.93–1.06 at 30°, **0.82–1.16 at 45°** (mean 0.996) | **fail** (4 m, 45° only) |
| BR-6 | refusals throw | lts refused (CPU) | pass |
| BR-7 | GPU = CPU within 2 % or 2 mm | see below | |

Reported only (cannot change a verdict):
- Afflux by distance upstream, over hand: K 0.05: 0.97× at 10 m, 0.94× at 50 m, 0.89× at 100 m, 0.73× at 300 m.
  K 0.42: 0.91×, 0.88×, 0.84×, 0.69×. The rise decays upstream, as a backwater does, and the hand formula is the
  rise just behind the bridge at the upstream speed before the rise; at K 0.42 the rise is 9 cm on 3.4 m, which
  slows the water and so the loss itself by about 5 %. The audit read at 50 m (0.88× there). The rule read at 100 m
  and stays a fail.
- K 0.42 with implicitFriction: 0.0765 m (0.83×), within 1 mm of the explicit form.
- BR-5's 4 m failure is per path: a 2-cell-wide band at 45° on 4 m cells is a staircase whatever the field does; the
  mean over paths is 0.996. RT-3 runs on 2 m cells, where every angle passes.

Earlier runs, kept: `2026-12-05T15-18-09-304Z.json` (run 1: BR-2 harness fault, BR-5 disc field 0.71–1.02 at 45°),
`15-28-25-099Z` and `15-28-41-341Z` (the BR-2 and BR-5 fixes, partial reruns).

## BR-7 (GPU)

Run on a software WebGPU adapter (SwiftShader in headless Chromium, `npm run test:gpu -- --only bridge`), in the cloud,
not on a real GPU, 39 min. Log: `results/2026-12-05T16-08-gpu-swiftshader.log`.

| Part | Rule | Result | |
|---|---|---|---|
| afflux K 0.42, GPU vs CPU | within 2 % or 2 mm | 0.0774 m vs 0.0774 m | pass |
| off identical (GPU) | bit-identical | identical | pass |
| still water (GPU) | under 1e-6 m/s | 6.4e-6 m/s | **fail** |
| refusals (GPU) | lts and subgrid throw | both throw | pass |

Reported only: the same still-water basin on the GPU with no loss at all drifts to 6.28e-6 m/s (with the loss
6.37e-6), so the drift is the GPU solver's own fp32 lake-at-rest error on this bumpy bed, and the 1e-6 rule was set
below it. The rule was fixed before the run and stays a fail.

## Outcome

The flood thread ruled (5 Dec, its commit ccf1cf2) that A+bridge does not run in RT-3, since Revision 3 required a full
pass. The term stays in the code, off by default. Any later bridge configuration needs the deck case (K 0.42) taken
back to research and sandbox, and a new registration on fresh sites.
