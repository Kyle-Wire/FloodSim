# P8 G36 at K 0.4 (11 Dec 2026, 03:46Z): no 4-site verdict; misses on 3 sites
Chart g36.png. Signed high-flow error, m (model − measured). Results fast/results/20261211_034618.

| | G3 | K 0.4 | K 1 | K 0.4 forecast |
|---|---|---|---|---|
| MN | +0.477 | +0.381 | +0.321 | +0.41 |
| NH | +0.738 | +0.639 | +0.561 | +0.67 |
| NY | +1.121 | no valid score | −0.505 | +0.47 |
| PA | −0.042 | −0.094 | −0.164 | −0.09 |
| median \|error\|, MN NH PA | 0.477 | 0.381 | 0.321 | |

- Rule (gain ≥ 0.10, no site grows > 0.30) was set for 4 sites. report.mjs scored 3 and says DROP: gain 0.096, worst growth 0.052 (PA). On the same 3 sites K 1 gains 0.156.
- **NY refused by the scorer** ("1 of 3 steps not steady"): its level rises 66.79 → 67.03 m as flow falls 30 → 19 m³/s. This is the reading, not the water: the level is the median of the cells wet within 50 m, the creek falls 1.8 %, and cells dry out (47, 45, 41 of 48). On the 41 cells that stay wet it falls 67.55, 67.27, 67.03 and no cell rises. Its leftover +0.279 (2 measurements) is not used.
- **K 1 has the same weakness at NY** (40, 34, 30 cells wet). On the 30 cells wet in all three runs the top-step change from G3 is −1.78 m, not −1.42, so NY would be about −0.66 (an estimate, not a score). K 1's 4-site median would be about 0.44 instead of 0.413; KEEP still holds. MN, NH and PA lose no cells in any run (shared-cells.mjs).
- At MN the change also depends on which cells are read: the median change per cell is −0.15 (K 0.4) and −0.25 (K 1), against −0.10 and −0.19 in the scored median.
- delta_screen: with 3 sites it screens no inputs (family p 1.0); it names nothing. Median gain 0.096, 2 of 3 helped.
- bo_loop on MN, NH, PA only (K 0 = G3, 0.4, 1; bounds 0 to 1.5): {"next": [0.895831231960263], "tried": 3, "best_so_far": [1]}. Not run. Error still falls as K grows and MN's carve has a break, so K is soaking up something else (carve length and line): P9.
- Suggestion, not applied: on steep creeks score only cells wet in every run being compared.
