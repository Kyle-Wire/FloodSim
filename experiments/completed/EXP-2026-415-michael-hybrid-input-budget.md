# EXP-2026-415: Michael hybrid surge, inputs before physics (wind level, drag, grid)  (short proposal, T2)

Model / component: regional storm-surge solve, forcing inputs   Owner (thread): storm surge (next cycle)   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate branch/commit: claude/project-thread-216y9a   Flood type (FloodSim only): storm surge

1. **Question.** EXP-414's hybrid is 0.51 m low at the core four gauges. Before any new physics (waves, steric level),
   do the dominant inputs, moved within their stated uncertainty with the engine fixed, explain it?
   (a) ERA5 10 m wind scaled x1.1 and x1.2 (its known low bias in strong-wind environments; scale on the background
   only); (b) drag cap 0.003 instead of 0.0025 (the spread of published high-wind caps); (c) 1/192 deg grid (H3: bay
   passes a few cells wide at 1 km).
2. **Prediction** (written 16 Dec before any run). (a) x1.2 lifts the 10 Oct 06Z forerunner by 0.10-0.20 m at every
   gauge and the core-four median miss to 0.35-0.45 m; (b) adds 0.05-0.15 m at the bay peaks; (c) changes Panama City
   and Apalachicola by > 0.15 m and removes most of the eye-passage drawdown at Panama City. None alone reaches 0.30 m;
   (a)+(b)+(c) together 0.25-0.35 m.
3. **Test.** T2, CPU, DEV gauges, as EXP-414 H with one input changed per run, then the combination.
4. **Pass line.** An input "explains" a part if it moves the core-four median miss by >= 2 in toward zero. The
   combination passes the 412 line (<= 0.30 m and beats the leave-one-out gauge by 2 in). If it passes, ask Kyle for
   the one TEST look (EXP-413, his hard stop). If no input explains >= 2 in, the next step is a wave-setup term.
5. **Cost.** CPU: 5 runs of ~40 min (1 km), the 1/192 deg run ~5 h on one core: split rows across worker threads
   first (no number may change; check against EXP-414 H to the last printed digit).

## Result (append only, never edit the lines above)

## Amendment A1 (16 Dec 2026, new owner thread "Improve storm surge for the Northeast", before any 415 variant ran)
- Region: validation domain (Gulf, Michael); groundwork for `nyc-ny.flood-surge`, `camden-nj.flood-surge`,
  `philadelphia-pa.flood-surge` (the same solver and forcing go to Sandy in EXP-2026-416).
- Step 0 done first: `src/regional-surge-parallel.js` (row bands on worker threads, four barriered phases). Bit-for-bit
  equal to the serial solver at 1, 3 and 4 workers on a vortex and a hybrid case (tests/run-regional-surge-tests.mjs).
  Real check before any variant: H at x1 / cap 0.0025 through the new runner `regional/run-regional.mjs` must print
  EXP-414 H's gauge numbers to the last digit.
- (c) 1/192 deg is deferred out of this cycle: ~8x the cells x steps of 1 km is ~1.6-2 h on this container's 4 cores,
  over the standing CPU approval (< 1 h). It comes back as its own proposal (panhandle sub-box) if (a)+(b) leave the
  bay peaks short. The combination run is (a) best scale + (b).
- Runs from the cloud container (no THE-COW), so no run id from tools/os/runs.py and no Live card; recorded by hand
  here and in REGISTRY.csv (AGENT-BRIEF: follow the rules by hand until THE-COW has the tools).
16 Dec 2026, commit 77f08ca, 1/96 deg, 4 workers, ~1000 s each. Step 0: the parallel runner reproduced EXP-414 H at all
7 gauges to the last printed digit (peaks, times, misses, backgrounds). results/regional/michael-regional-415{a11,a12,b3,ab}.json,
chart results/23-surge-415-michael-inputs.png. Miss = model peak minus observed, m.

| Gauge | 414 H | (a) x1.1 | (a) x1.2 | (b) cap 0.003 | x1.2 + cap |
|---|---|---|---|---|---|
| Cedar Key | +0.06 | +0.25 | +0.47 | +0.06 | +0.47 |
| Apalachicola | -0.68 | -0.57 | -0.45 | -0.58 | -0.35 |
| Panama City | -0.62 | -0.57 | -0.51 | -0.58 | -0.47 |
| Panama City Beach | -0.41 | -0.37 | -0.33 | -0.35 | -0.28 |
| core median abs / lean | 0.510 / -0.51 | 0.467 / -0.47 | 0.457 / -0.39 | 0.461 / -0.46 | **0.407 / -0.31** |
| far: Pensacola, Clearwater, St. Pete | -0.13, -0.47, -0.15 | | -0.15, -0.28, +0.04 | -0.07, -0.47, -0.15 | -0.10, -0.28, +0.04 |

Against line 4: (a) x1.2 moves the median 0.053 m (2.1 in) toward zero = "explains" a part, just; x1.1 1.7 in, does
not. (b) moves it 0.049 m (1.9 in), just under 2 in = does not. The combination (a best + b) is **0.407 m: FAILS** the
0.30 m line (it beats the leave-one-out gauge by 0.18 m). (c) 1/192 deg not run (A1).
Predictions: (a) x1.2 forerunner +0.10-0.20 m at every gauge: held at the core (10 Oct 06Z +0.08-0.15 m), median
0.35-0.45: missed (0.457). (b) +0.05-0.15 m at the bay peaks: held (Apalachicola +0.10, Panama City +0.04, low end).
"None alone reaches 0.30": held.
What was learned: stronger background wind and drag lift everything about equally, so the open shelf (Cedar Key) goes
0.5 m HIGH before the bays get within 0.35 m: wind level is not the bay miss. Panama City and Panama City Beach show a
1.3-1.5 m drawdown at the eye's passage that the gauges never saw, in every variant, the same signature Sandy shows in
the Delaware (EXP-416). The common term across both storms is the vortex core sitting on a gauge, not the background.
Next: EXP-2026-418 (proposed for the next cycle): blend weight set by what ERA5 resolves plus a check of the vortex's
offshore-wind drawdown in narrow bays (1 km cells), both storms, line first. No TEST look (EXP-413) yet.
