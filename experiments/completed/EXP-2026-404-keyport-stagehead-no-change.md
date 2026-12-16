# Experiment Proposal

Experiment ID: FloodSim/EXP-2026-404
Model: FloodSim
Feature: held water-level edge (`stageHead`), storm surge: no-change check where the edge is slow
Owner: thread "Improve storm surge flooding under the new standard"
Date: 11 Dec 2026
Status: Proposed

Flood type (FloodSim only): Storm surge
Champion commit: main c605000 (every switch off)
Candidate branch/commit: claude/project-thread-f9f6rh (stageHead as in EXP-2026-402/403; builder variant S8 = S5 + stageHead)
Data buckets used: DEV only (Sandy marks at Keyport NJ-1348--1856: 6162, 6160, 6159 scored; all already read).
Approval: needed, ~1.4 GPU h (coordinator range)
Independent verifier: a separate subagent reads code, raw summary.json extracts and score files before the result is recorded.
SPARC Live log or card: `Flood--surge-exp404.log`

## 1. Problem
EXP-2026-403 showed `stageHead` removes Westport's +0.15 m overshoot (fast inflow at the held edge). Before it can be
a default it must not change boxes where the edge inflow is slow. FASTLOOP P6 set the rule in advance: neither Keyport
site's surge marks move by more than 0.03 m. The verifier of 403 added a risk: stageHead can read low where marks sit
in fast inflow.

## 2. Baseline
Keyport bay box NJ-1348--1856, variant S5 (probe 4, commit def2fd7): 6162 4.135 m (+0.17), 6160 2.660 m (-1.76,
behind a 4.02 m wall), 6159 2.724 m (-1.70), edge peak 4.133 m. Held edge cells changed between commits (2047 -> 2062),
so the baseline is re-run at the current commit (S5) beside S8 rather than reused.

## 3. Diagnosis
Confirmed (403): the held edge adds the inflow's velocity head. Unknown: the edge speed at Keyport; the wall is
inside the box, so stageHead acts only at the box edge and should not change wall overtopping directly.

## 4. Scientific Research
As EXP-2026-403 (Bernoulli from still water, capped at critical depth; Dazzi et al. 2020 on level vs discharge edges).
A slow surge (hours) through a wide open edge gives small un, so un²/2g is millimetres.

## 5. Competing Hypotheses
- H-quiet: Keyport's edge inflow is slow; stageHead changes every scored mark by < 0.03 m. Falsified by any > 0.03 m.
- H-low: stageHead lowers water where inflow is fast (verifier caveat); would show as 6162 or 6160 dropping > 0.03 m.
- H-wall: stageHead changes how much water tops the wall (6160) through the edge's timing; would show at 6160 only.

## 6. Predicted Outcomes (written before running)
- S8 minus S5 at 6162, 6160, 6159: each within ±0.03 m. Edge peak, held cells, rain identical. Mass books within 0.3 %.
- Unchanged: dry marks stay dry; edge gaps report identical.

## 7. Historical Residual Screening
Keyport bay marks 6159/6160 are the largest transfer misses in the Stage 2 split (wall, waves untested). This check does
not try to fix them; it only asks whether stageHead leaves them alone.

## 8. Test Plan
T4 on THE-COW, two runs at one commit: "Surge NJ-1348--1856 S5" (rebuilt at the current commit) then
"Surge NJ-1348--1856 S8", scored by `score.mjs`, rain-match each against S4. One at a time through wait_for_gpu.
River entries: as S5 (no replayInflow), so the pair differs only by stageHead.

## 9. Compute Requirements
About 40 min GPU per run, ~1.4 GPU h with slack. Cheaper tests done: CPU sandbox P6 (closed basin on a slow tide
moves 5 mm), EXP-2026-402.

## 10. Acceptance Criteria
PASS = every scored Keyport mark moves by ≤ 0.03 m between S5 and S8 (and S5 and S8 are like-for-like). On PASS,
stageHead can be proposed as default in the pin, with Westport (403) and this as its evidence, plus a note on the
outer-ghost CPU/GPU difference. On FAIL, stageHead stays a switch and the cause is diagnosed before any Michael run.

## 11. Results
12 Dec 2026 (UTC), THE-COW, FloodSim 5399275 for both runs, log `Flood--surge-exp404.log` ALL_DONE rc=0.
S5b (stageHead off) 01:31-02:16 UTC, 2690 s GPU; S8 (on) 02:20-03:02 UTC, 2528 s GPU. 1.45 GPU h in all; the
coordinator raised the cap from 1.4 to 1.7 GPU h at 02:16 UTC (relay; the ledger tool has no raise command).
Rain 32.766 mm in both (= S4). S5b reproduces the old S5 run (def2fd7) to the mm on every mark and in the books.

| Mark | observed | S5b (off) | S8 (on) | S8 - S5b |
|---|---|---|---|---|
| 6162 (wet) | 3.962 | 4.135 (+0.173) | 4.135 | -0.0001 |
| 6160 (wet, behind wall) | 4.420 | 2.660 (-1.760) | 2.660 | +0.0001 |
| 6159 (wet, behind wall) | 4.420 | 2.724 (-1.695) | 2.724 | 0.0000 |
| 6173, 6116 (cannot be wet) | 3.962 | 4.134 | 4.134 | 0.0000 |

Edge peak 4.133 m on 2062 held cells, gaps identical. Whole map max depth S8 - S5b over 372,315 wet cells: max |diff|
1.0 mm. Books close to -0.006 % in both; S8 takes 1,335 m3 (0.13 % of storage) less in over the edge.
- Forecast (every scored mark within ±0.03 m): **HELD**.

**Independent verifier (subagent; read the proposal, build.mjs, the stageHead diff, score.mjs and the raw extracts):
PASS WITH CAVEATS.** Like-for-like apart from stageHead; criterion met, mass recomputed; physically plausible (map
change ≤ 1 mm means edge speeds ≈ 0.15 m/s or less) and stageHead did act (edge inflow and storage both down 1,335 m3).
Caveats: (1) FASTLOOP P6's keep rule says "neither Keyport site"; only the bay box ran, the creek box NJ-1348--1857
(tidal river, where the low-reading risk and the still-sea limit bite) is untested; (2) this null says nothing about
fast-inflow boxes (H-low); (3) the outer-ghost CPU/GPU difference from 403 is still open; (4) one storm, one box, DEV.

Confirmed after the note (device read, 12 Dec): S8 summary `tide.stageHead` true and `settings.inputs.stageHead` true;
infiltration 43,623.9 vs 43,624.5 m3; log "rain matches S4 ... 32.766 mm against ... 32.766 mm". Verifier gap (2) closed.

## 12. Decision
Criterion met. **Not yet enough to propose `stageHead` as the default.** Before a pin: the Keyport creek no-change pair
(S5 vs S8 on NJ-1348--1857, completes P6 as written), a fix or `test:gpu` bound for the outer-ghost difference, and a
per-box note on the still-sea limit at tidal river mouths; better, one fast-inflow box with a mark away from the edge.

## 13. Findings
- At a slow, wide bay edge, stageHead changes nothing measurable (≤ 1 mm anywhere).
- Nothing merged between def2fd7 and 5399275 changed Keyport with stageHead off.
