# EXP-2026-123: A missing-frames rule tied to the read windows (short proposal, T1 CPU, standing approval)

Model / component: river level test tools (not-scored triggers)   Owner: Score the Sicklerville river test   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 226a38b   Candidate: tool rule only, `benchmarks/cycles/c6/frames.mjs` (no app or solver change)   Flood type: river
Region: camden-nj (01410784, DEV). Approval: standing approval 12 Dec (T1, CPU only, < 1 h, DEV).

**Why (written before anything is run).** EXP-2026-122-r2 (Sicklerville, rising steps) settled at both steps, but its whole-run
missing-frames trigger (largest gap <= 3 x median spacing, anywhere in the run) fired on three gaps of 356-540 s, all away from the
two read windows. That run stays NOT SCORED: this amendment does not apply to it. It is registered now, before any new run, and
applies from EXP-2026-124 on. The scorer (rt2/score.mjs) reads each step only in its last STEADY_MIN = 10 min (level drift, flow
change, >= 5 readings), so what frames must protect is (a) the read windows and (b) that the recorder kept working through the run.
The run log shows the gaps line up with wall-clock stalls of the app (e.g. 4:45:05 -> 4:48:36 and 4:57:15 -> 5:00:50 with the model
clock jumping), so gaps outside the windows are expected on long runs and say nothing about the level read.

1. **Question.** Does a frames rule in two parts (R1 read windows, R2 recorder health) catch every planted fault that can spoil a
   level read, while passing a series whose only gaps sit outside the read windows? Kills the amendment if any planted spoiling
   fault passes, or if the rule is looser than the old one inside a read window.
2. **The rule (fixed now; replaces the whole-run frames trigger for the river runs from EXP-2026-124 on).**
   Median spacing m = median of gauge-reading intervals after the first (start-up interval recorded, not judged, as since EXP-120).
   - **R1 read windows.** For each step, window = its last 20 min (two scorer windows, so the readings that set the step's drift and
     the 10 min before them): >= 5 readings in the last 10 min, and no interval that overlaps the window longer than 3 x m.
   - **R2 recorder health.** >= 10 readings in the run; no interval anywhere longer than 1800 s of model time (a 30 min hole is
     longer than the 10 min read window, so a hold can't be judged steady across it); missing time, the sum over intervals of
     max(0, interval - 3 x m), at most 5 % of the simulated time.
   - Pass = R1 and R2. Every interval over 3 x m is listed with its place (in a read window or not) in `frames-gaps.json`.
3. **Prediction.** On planted series (T1, `c6/exp123/test-frames.mjs`): pass on a clean 90 s series and on the same series with
   540 s gaps mid-hold; fail on a 540 s gap inside a read window, on < 5 readings in a last 10 min, on a 2000 s hole mid-hold, on many
   small gaps that add up to > 5 % missing time, and on < 10 readings. The new rule fails every series the old rule fails when the
   gap is in a window (never looser there). On the filed runs (records only, no level read): EXP-120 Pennypack and EXP-121
   Sicklerville give the same frames answer as the old rule; EXP-122-r2 would pass R1 and R2 (stated for the record only, it is not
   rescored).
4. **Pass line.** All planted cases as predicted and the window equivalence holds -> the rule is adopted for EXP-2026-124. Any planted
   spoiling fault passing -> rule not adopted, and EXP-124 keeps the old whole-run rule.
5. **Cost.** Seconds on the cloud CPU. Cheaper test considered: none (this is the cheap test). No GPU.

## Result (append only, never edit the lines above)
