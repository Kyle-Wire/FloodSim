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
