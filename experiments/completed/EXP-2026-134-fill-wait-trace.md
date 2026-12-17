# EXP-2026-134: What does the low-flow steady fill wait on? (short proposal, T2, cloud CPU, standing approval)

Model / component: steady-flow fill loop (app/map.js warmUp, src/solver-gpu.js advance)   Owner (thread): pin C   Date: 17 Dec 2026
Status: Running under the standing approval (T2, CPU-only, < 1 h, DEV; coordinator 08:05Z: cloud only, no THE-COW GPU until the cause is found)
Champion commit: main 903cec0   Candidate: branch claude/project-thread-mls5pz (fillTrace=1 diagnostic counters, no effect on results)

1. **Question.** EXP-133's sized fill on "RT-3 01410784 A peaks rising" ran 210-270 s per fill hour in hours 1-12 and <= 30 s per
   hour in hours 13-22 (page log, 30 s resolution), with the GPU at 14 % and the CPU at 4 %. Is the slow phase many advance()
   submits per 2 s window (each a GPU-to-CPU round trip) while the wet front advances, because fillBatchK sizes K from a dtAvg that
   lags a falling dt? Kills it if the windows during an advancing front still take one submit each.
2. **Prediction.** On a synthetic reach whose upper half starts dry, sized windows during the front take > 1 submit on average
   (dtAvg from the last batch > the next batch's dt), dropping to 1 per window once the reach is wet; K 64 takes 1 submit per window
   throughout. Wall times on SwiftShader are not evidence about THE-COW's latency; counts are.
3. **Test.** `benchmarks/cycles/c8/exp134/case.js` through the c7 harness (Chromium + SwiftShader), 150 x 60 cells at 2 m, bed slope
   0.01, 25 m3/s, 1,200 s of fill, both arms; per window K asked, submits, steps, dtAvg before/after. Plus the `fillTrace=1` page
   log (hour by hour: windows, submits, steps, ms in advance and exchange) for the later GPU check.
4. **Pass line.** "Submit storm" supported if sized windows with > 1 submit are >= 10 % of the front's windows and the sized arm's
   submits per window during the front are >= 2x those after it. Otherwise the cause is elsewhere (latency per round trip, page
   pacing) and the GPU check measures the split directly with fillTrace.
5. **Cost.** Cloud CPU, minutes. Then a GPU proposal sized from EXP-133's own measured rates on the exact build (no borrowed rates).

## Result (append only, never edit the lines above)
17 Dec 2026 ~08:40Z, cloud (Chromium + SwiftShader, this container), 860 s wall, `c8/exp134/result.json`. **"Submit storm" NOT
supported (killed as written):** both arms took exactly 1 submit in every one of 600 windows (0 windows with > 1; max 1). Sized asked
13,230 steps for 11,988 run (K 21 for 19 steps a window); K 64 asked 38,400 for the same 11,988. Same steps, same state. dt was steady
(0.105 s) from window 2 on, so this reach never showed a falling dt; the test did not reproduce an advancing front (wet cells 1,500 =
the channel), which weakens the kill: a front on the real build could still behave differently. Wall on SwiftShader: K 64 640 s,
sized 220 s (2.9x; dispatches, not round trips, dominate on a CPU device).
Also found reading EXP-133's page log: its timestamps are when the runner collected the lines, not when they happened ("Opened
project" and "Fill: 1" share 2:05:52; lines come in 30 s batches), so the "slow hours 1-12, fast hours 13-22" split is not
evidence; only the total stands (22 fill hours in ~3,000 s, ~142 s/h, = ~79 ms per 2 s window, vs EXP-127's ~10 ms on another build).
Next: the split has to be measured on the GPU on the exact build: EXP-2026-135 (fillTrace=1, in-page clocks per hour: advance vs
exchange ms, submits, steps; nvidia-smi every 5 s), proposed, not run.
