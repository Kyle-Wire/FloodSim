# EXP-2026-109: River level range on fresh TEST gauges, second attempt (full proposal, T5)

Model / component: FloodSim river level   Owner: Improve river flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000 (all switches default)   Candidate: none (no model change)   Flood type: river
Verifier (T5): independent subagent of the river thread, reads levels once after all P3 runs have filed.

## 1. Question
Does the adopted 8-in-10 river range (band80 = model − observed in [−0.36, +2.13] m, from 23 DEV gauges) hold on fresh gauges?
Same question as EXP-2026-107, which gave no verdict (3 of 8 passed P2, pool exhausted).

## 2. Sites (fixed now, before any P2 or P3 of these)
- The 3 EXP-107 P2 passers, never level-read: 01408000, 04072076, 06102500 (P2 already done; go straight to P3).
- The 10 EXP-108 passers, in EXP-108 draw order: 04155500, 01410784, 05345000, 04087070, 06871500, 01031510, 07375000,
  06339100, 05502000, 07215500. All go through P2. Every P2 passer goes to P3 (no cap at 8, so no choice is made after P2).
- No oversized gauge is added; FloodSim's 20 M cell limit (MAX_FINE) is unchanged.
- OSM from the one state's Geofabrik extract in its own folder (Overpass bans THE-COW). Source noted per site.

## 3. Runs
P2: rt3/run-dry.mjs at 4 m (with the gauge_cells skip). P3: rt3/build.mjs configuration A at 2 m, champion. Tool-field
check after each run; one rerun for a tool failure; a site failing on map data only is deferred, not failed.

## 4. Read
After all P3 runs have filed, the verifier reads levels once with rt2/score.mjs default options, writes the counts here,
then the owner sees per-site numbers.

## 5. Acceptance (fixed now; same rule as EXP-107 A2)
n = scorable P3 sites. Pass if count inside band80 >= k(n), the largest k with P(>= k | 80 % coverage) >= 0.79
(n 6: 4; 7: 5; 8: 6; 9: 6; 10: 7; 11: 8; 12: 9; 13: 9). Fewer than 6 scorable: no verdict. Fail: widen the stated range to
the pooled DEV + TEST 10-90 % order statistics and say so in the report text; no second look.

## 6. Prediction
About 80 % inside band80; model reads high at ~85 %. P2 passes 5-8 of 10, so n = 8-11.

## 7. Compute
P2 on 10 sites: ~6.5 GPU h by the RT-3 time/cell relation, ~8.5 h at EXP-107's observed pace. P3 on 8-11 sites at 2 m
(all under 20 M cells): ~1-2 h typical each, up to ~7 h; ~10-15 h. Total ~17-24 GPU h, run as two stages:
stage 1 = P2 (Kyle approves); stage 2 = P3, only if >= 6 sites can be scored (asked again with the real count and cost).
Overnight only, behind short flood jobs, through wait_for_gpu with SPARC_EXP=FloodSim/EXP-2026-109 and SPARC_LIVE_LOG
Flood--river-exp109.log. Probe browsers must not use the floodsim-batch profile name.

## Withdrawn (12 Dec 2026 16:06Z)
Kyle chose "Stop the held-out check" on his card. No run started. The range stays in reports, labelled as checked on 23 test
rivers only. The 13 pool sites (3 EXP-107 P2 passers + 10 EXP-108 passers) were never level-read and stay TEST.
