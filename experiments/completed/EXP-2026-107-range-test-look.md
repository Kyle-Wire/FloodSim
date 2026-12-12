# Experiment Proposal: EXP-2026-107, held-out (TEST) check of the stated river-level range

Model: FloodSim (river)   Owner: thread "Improve river flooding under the new standard"   Date: 12 Dec 2026   Tier: T5 (held-out look)
Status: Proposed. Asked for by Kyle (decision card 12 Dec 2026 22:13Z, "Check held-out gauges first").
Champion: main c605000, every switch at its default (RT-3 configuration A, no carve, no G3). Independent verifier: required (T5).

## 1. Problem
`benchmarks/cycles/c3/range/PROPOSAL.md` states a river-level range for unsurveyed rivers from 23 DEV gauges (RT-3 look,
already read by us): 8 in 10 between −0.36 and +2.13 m (model minus measured, high-flow step); half between +0.24 and +1.22 m.
A range built and judged on the same gauges overstates its own coverage. Before any buyer sees it, it needs one look at
gauges nobody has read.

## 2. Baseline
The range itself (fixed now, not refit after the look): band80 = [−0.36, +2.13] m, band50 = [+0.24, +1.22] m.

## 3. Diagnosis / 4. Research / 5. Hypotheses
See `benchmarks/cycles/c3/STAGES-1-4.md` and `CONTROLS-RESEARCH.md`. The hypothesis here is narrow: H-R, the DEV error
distribution is representative of fresh gauges of the same kind (13-60 m wide rivers, structure rule applied). Rival: H-R'
the 23 DEV gauges were easier or harder than fresh ones (draw order, state caps), so coverage on fresh gauges is off by more
than chance.

## 6. Predicted outcomes (before any run)
About 80 % of fresh gauges inside band80, about 50 % inside band50; the model reads high at ~85 %. Nothing in the model changes.

## 7. Historical residual screening
Not applicable (no model change). The 23 DEV rows are the residual table already (c2 `bedproxy/rows.csv`, `error_rt3a_m`).

## 8. Test plan
- Sites: RT-4's TEST pool, the RT-3 reserves (`rating/rt3/sites.json` role `reserve`, never built), in draw order, through
  RT-3's P1 paper check and P2 dry run (tool fields only). The first **8** that pass P2 go to P3. RT-3 batch-4 sites are NOT
  used: they carry committed RT-2 run files with score rows, so their held-out status is uncertain.
- Runs: `rt3/build.mjs` exactly as RT-3 ran configuration A (2 m, RT-3's hold and steps), champion commit. Tool-field check
  after each run (land cover loaded, steady, no missing frames). One rerun for a tool failure.
- Read: levels once, after all 8 have filed, with `rt2/score.mjs` default options, by the independent verifier, who writes
  the counts into this file before the owner sees per-site numbers.
- Cost to the TEST set: these 8 become DEV after the look and leave RT-4's pool (22 reserves → 14 + the continued draw).

## 9. Compute requirements
GPU on THE-COW: ~8 P3 runs at 2 m plus ~10 P2 dry runs at 4 m; estimate 3-4 GPU h (cycle 2 fast-loop runs took ~20-25 min each
at the same size). Above the coordinator's 2 GPU h, so Kyle approves. Queue through `wait_for_gpu.sh` with
`SPARC_EXP=FloodSim/EXP-2026-107` and SPARC Live log `Flood--river-exp107.log`; flood GPU priority rules apply.

## 10. Acceptance criteria (one line, fixed now)
**The range is supported if at least 6 of 8 fresh gauges fall inside band80** (P ≈ 0.80 under true 80 % coverage). 5 or fewer:
the range is too narrow; widen it to the pooled 31-gauge 10-90 % order statistics and say so in the report text, with no second
look. Fewer than 6 scorable P3 sites: no verdict. Band50 and the high/low share are reported, not judged.

## 11. Results / 12. Decision / 13. Findings
(append only, after the look)

## Amendment A1 (11 Dec 2026 ~22:40Z, before any P2/P3 run and before any level was read)
Seen: RT-3's P1 file (`rt3/p1.json`, 5 Dec, tool fields only) passes 9 of 22 reserves; 2 are batch-4 sites (excluded above),
leaving 7 (03080000, 01408000, 04072076, 01607500, 06102500, 03173000, 06625000). The other 13 fail on plan size or inflow
cut, not tool faults. So the reserves alone cannot give 8.
Change: (1) continue RT-3's draw (`draw.mjs`, same seed and rules, rows after 134) and take the next sites in draw order
through P1/P2 until 8 pass P2, as section 8 already foresaw ("continued draw"). (2) If the continued draw cannot be run
(tool or data failure, one retry), judge on 7 with **at least 5 of 7 inside band80** (P = 0.85 under true 80 % coverage, the
closest to the 8-site rule's 0.80; 6 of 7 would be 0.58). Fewer than 6 scorable: no verdict, unchanged. Everything else stands.
Note: the approval must be recorded by Kyle or the coordinator; the owner thread cannot record it (`exp.py approve` refused).

## Amendment A2 (12 Dec 2026 ~01:35Z, before any P3 run and before any level was read)
Seen: 03080000 failed P2 twice with the same tool fault (app ends after step 1 at model 20.25 h and never writes
gauge_cells.json; files in `benchmarks/cycles/c3/exp107/hang-03080000/`). 7 candidates remain, no spares.
Change: one rule for any scorable count n >= 6: pass if the count inside band80 is at least k(n), the largest k with
P(>= k | 80 % coverage) >= 0.79 (n = 8: 6, P 0.797; n = 7: 5, P 0.85; n = 6: 4, P 0.90). Fewer than 6 scorable: no verdict.
The failed site is reported as a tool fault, not as outside the band. The hang goes to the core section as a finding.
A2 correction (12 Dec ~01:40Z, still before any look): core thread (EXP-2026-700) reads the code: the run did NOT end early.
Model time restarts after the fill, so 20.25 h is the planned end of step 3. No gauge_cells.json was written because the app
drops a steady-test gauge whose 4 m cell is a wall / outside the ring / off the grid, and run-dry.mjs waited for that file.
So 03080000 fails P2 on RT-3's own rule (no gauge cell read), not a tool fault. The A2 count rule is unchanged.

### 11. Results (12 Dec 2026, 07:28Z)
NO VERDICT. P2 screen (tool fields only) passed 3 of 8: 01408000, 04072076, 06102500. Failed: 03080000 (gauge's 4 m cell is a
wall, app drops it), 01607500 and 03173000 (no water at the gauge at the top step). With 2 left, at most 5 could pass, below
A2's minimum of 6, so the run was closed before 06625000 and 01487000 and before any P3 run. No level was read; the 3 passers
stay TEST. GPU 5.5 h (cap 3.5; Kyle approved 12-16 h). Details: `benchmarks/cycles/c3/exp107/CLOSE.md`.
### 12. Decision
The range stays unconfirmed on held-out data. RT-3's reserve pool is exhausted, so a retry needs a new pool (Kyle's call).
### 13. Findings
- The 4 m dry-run screen rejects 3 of 6 fresh sites; at that rate a held-out set of 8 needs ~16 candidates.
- The app silently drops a gauge whose cell is a wall (core EXP-2026-700 adds a warning and an off-by-default gaugeSnap).
- My GPU estimate (3.5 h) was ~4x low: RT-3 2 m runs take ~1 h typical, up to 7 h. exp.py gate does not check hours against the cap.
