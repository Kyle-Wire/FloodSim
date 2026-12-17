# EXP-2026-135: Where the low-flow fill's wall time goes, on the exact EXP-133 build (short proposal, T2 GPU, coordinator approval)

Model / component: steady-flow fill loop   Owner (thread): pin C   Date: 17 Dec 2026   Status: Approved (coordinator 08:23Z, cap 0.8 GPU h)
Champion commit: main 903cec0   Candidate: branch claude/project-thread-mls5pz (fillTrace=1 counters only; no effect on results)
Flood type: river. Region: camden-nj (Sicklerville 01410784, DEV; nothing scored).

1. **Question.** EXP-133's sized fill on "RT-3 01410784 A peaks rising" averaged ~79 ms per 2 s window with the GPU at 14 % and
   the CPU at 4 %; EXP-134 found one submit per window in the cloud, so not a submit storm there. On THE-COW, is the window time
   spent in advance() (submit + DT readback) or in the exchange (inlet readback), and does it scale with K (compute) or not (a
   fixed round-trip wait)? Kills "round-trip wait" if arm 1's advance time per window is >= 2x arm 2's (it then follows K).
2. **Prediction.** Both arms ~1 submit per window; advance time per window within 1.5x between K 64 and sized (fixed wait),
   exchange 20-50 % of the window; GPU samples mostly < 30 %.
3. **Test.** T2 on THE-COW, `c8/exp135/exp135.sh`: the EXACT project build EXP-133 ran (not rebuilt), fill set in the page to 3 h, no
   settle, `fillTrace=1`; arm 1 fillK 64, arm 2 sized; each stopped when the page logs "Fill trace: hour 3" (no steps, no run
   filed); nvidia-smi every 5 s. One commit. DEV.
4. **Pass line.** Diagnostic, no model verdict: the split is reported per arm and hour. "Fixed wait" if advance ms per window differ
   < 1.5x between arms; "compute" if >= 2x; between = unresolved. Exchange share and GPU samples reported as measured.
5. **Cost and GPU preflight (from THIS build's own timings only).** EXP-133 on this build: open to Run 51 s, Run to fill hour 1
   <= 231 s, sized fill 142 s per hour (22 h in ~3,120 s); K 64 on this build: 173 s/h (EXP-124) to 295 s/h (EXP-125). Arm 1 ~230
   + 3 x 295 = ~1,120 s; arm 2 ~230 + 3 x 270 (worst sized hour seen) = ~1,040 s. Total ~2,160 s = **0.6 GPU h; cap 0.8 GPU h**
   (2,880 s, 75 %). Scored = both arms' "Fill trace" lines in `c8/exp135/out/`. Cheaper test considered: cloud (EXP-134, done; it
   cannot measure THE-COW's round-trip latency).

## Result (append only, never edit the lines above)
17 Dec 2026 12:11-12:27Z, run FLOOD-CAM-20261217-0003 (THE-COW, FloodSim-c7 1c28b32, clean), **679 GPU s = 0.19 GPU h of 0.8**,
the EXP-133 build not rebuilt, `c8/exp135/out/` (b967305). Both arms reached "Fill trace: hour 3".
| hour | K 64 wall / advance / exchange (s) | sized wall / advance / exchange (s) |
|---|---|---|
| 1 | 78.3 / 72.8 / 5.4 | 23.4 / 18.5 / 4.8 |
| 2 | 78.4 / 73.1 / 5.3 | 130.3 / 67.9 / 62.4 |
| 3 | 81.1 / 75.6 / 5.5 | 152.3 / 77.7 / 74.6 |
Both arms: 1,800 windows and 1,800 submits an hour (one per window), the same steps (19,776; 21,600; 21,600), mean dt 0.182/0.167 s.
K asked: 115,200 an hour at K 64; 23,426-25,200 sized. GPU (nvidia-smi every 5 s): K 64 median 66 % busy at 2,205 MHz; sized median
13 % at ~1,080 MHz (hours 2-3), max 56 %.
**Reading against the pass line: hour 1 = "compute" (advance 72.8 vs 18.5 s, 3.9x); hours 2-3 = "fixed wait" (advance 73-76 vs
68-78 s, < 1.5x).** From hour 2 on, the sized fill costs ~38 ms in advance() and ~38 ms in the exchange per window although its GPU
work is ~1/5 of K 64's, and the GPU idles at a low clock: each GPU-to-CPU round trip (one mapAsync in advance, two in the exchange)
pays a ~35-40 ms floor once the load is light. Under K 64 the GPU stays busy and clocked up, and the exchange stays at ~3 ms.
Post hoc reading, not tested: a GPU power-state or driver latency floor under light, bursty load (page throttling flags are already
off in tools/headless.mjs). It explains EXP-127 (it timed fill hour 1 only: 18.1 s, like hour 1 here) and why sized never paid on a
long fill. EXP-133's 142 s/h fits sized hours 2-3 here. K 64 on this build, host idle: ~80 s per fill hour (EXP-124 173, EXP-125 295
s/h on a loaded host).
Decisions: sized is NOT a speed-up for long fills on THE-COW (keep OFF; never use it for a scored fill); estimates for this build use
K 64 at 80 s/h idle with the 295 s/h loaded rate as the bound. Ideas for the floor (not run): one round trip per window (the inlet
copy in the same submit as the DT copy), or batching several 2 s windows per submit with the exchange read on the GPU timeline.
