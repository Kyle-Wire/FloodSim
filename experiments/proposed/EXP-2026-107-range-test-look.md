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
