# EXP-2026-120: Sicklerville 01410784 sizing (CPU, plan fields only; nothing run, the registered plan unchanged)

Written 16 Dec 2026 while the Pennypack P2 rerun was on the GPU. Source: the filed P1 plan (`../screen/screen.json`) and the
`rt1.json` that `build.mjs` wrote from it (`RT-3 01410784 A dry`); no level is printed here. GPU estimates use 30 s per million
1 m box cells per simulated hour (EXP-114's two 2 m runs: 26.7 and 31.1; the stopped Pennypack 4 m P2: about 25), plus 600 s set-up.

## Why the plan is 9.3 M cells and 34.2 h

- **Length.** 1000 m above the gauge (structure rule) + 3063 m below it. The downstream length is RT-2's backwater rule, 5 D / S:
  bankfull depth D 0.66 m (Bieger, 15.1 mi²) over a slope of 0.00107 (flat Coastal Plain). Reach 4063 m.
- **Width.** The corridor is widened until no side cell the river can reach lies below the level it must hold (`edgeLow` 0). On this
  flat sand it took **119 widenings**: 82 sections, median full width 1460 m, 90th percentile 1940 m, widest half-width 1198 m.
  Corridor 5.75 km². (Pennypack, a gorge: widest half 340 m, 15 widenings, 0.97 km².)
- **Box.** The ring's bounding rectangle on the app grid is 2956 × 5759 m = **9.29 M cells at 1 m** (2.32 M at 2 m, 0.58 M at 4 m).
  The river runs north to south and bends, so 38 % of the box is outside the corridor ring.
- **Time.** 3 steps (14.6 / 7.2 / 3.5 m³/s, log-spaced over the 7 direct measurements at or above Q2/2 = 3.2 m³/s), each held
  6 travel times at 1 m/s over the 4063 m reach = 406 → **410 min**, plus a fill of 2 holds at the top flow:
  5 × 410 min = **34.2 h** simulated.
- **Cost.** 9.29 × 34.2 × 30 s = 9520 s + 600 = **2.81 GPU h per run**, for P2 and P3 alike (below), so about 5.6 h for both.

## Does P2 at dxSel 4 really cost the same as P3 at 2 m?

On paper a 4 m run has 1/4 of the 2 m cells and a time step about twice as long, so about 1/8 of the work. Measured, it is not
cheaper per box cell. The first Pennypack P2 ran about 60 s of wall time per simulated hour on 2.38 M box cells (about 25 s per
M cell-h), and EXP-114's 2 m runs ran 27-31. So on grids this small the cost per step is not set by the cell count. The likely
reason is fixed per-step work in the app (gauge sampling, section flows, the steady test, frame capture, browser round trips);
it is not measured here. The Pennypack P2 and P3 walls below answer this for one site.

| Pennypack 01467048 | wall (s) | s per M 1 m cell-h |
|---|---|---|
| P2 at 4 m | 1596 (incl. a ~5 min map-file read) | 14.4 (wall less 600 s set-up) |
| P3 at 2 m | 2408 | 26.1 |

So at Pennypack's size a 4 m dry run cost about 0.55 of the 2 m run per cell, not the 1/8 the cell count and time step suggest: fixed per-step work dominates. The stopped first P2's ~25 s per M cell-h above was taken during its early fill and is superseded. At 14.4 (P2) and 26.1 (P3), Sicklerville as filed is about 1.4 + 2.5 = 3.9 GPU h for both runs.

## Cheaper variants (sized, not run; each would be a new registration before use)

| variant | what changes | M cells (1 m box) | simulated h | GPU h per run at 30 s |
|---|---|---|---|---|
| as filed | none | 9.29 | 34.2 | 2.81 |
| 2 steps | top and bottom of the 7 direct >= Q2/2 only (14.6, 3.5); same hold | 9.29 | 27.3 | 2.28 |
| 1 step | top only (14.6) | 9.29 | 20.5 | 1.75 |
| reach-own hold | travel time at a Manning velocity for this reach instead of 1 m/s (n 0.04, bankfull D 0.66 m, S 0.00107: about 0.62 m/s) -> 655 min | 9.29 | 54.6 | 4.39 (dearer) |
| corridor trimmed to edgeLow 0 | already at edgeLow 0 after 119 widenings: nothing to trim without leaving side cells low | 9.29 | 34.2 | 2.81 |
| cost on the corridor, not the box | only if the solver skipped masked cells (it is not known to) | 5.75 | 34.2 | 1.80 |
| 3 D / S downstream instead of 5 D / S | backwater length 1838 m, reach 2838 m, hold 285 min; cells scaled by reach length (rough) | about 6.5 | 23.8 | about 1.45 |
| 3 D / S and 2 steps | both | about 6.5 | 19.0 | about 1.20 |

Notes:
- The step rule (3 log-spaced steps over the high-flow set) and the hold rule (6 travel times at 1 m/s, at least 120 min) are
  rt3/REGISTRATION.md items 2 and 5; the 5 D / S length is RT-2's. Changing any of them is a new registration, not a revision of
  EXP-120.
- A reach-specific velocity makes the hold longer, not shorter, on this flat river. The cheaper levers are the step count and
  the backwater length.
- Even the cheapest variant here (about 1.2 h per run, 2.4 h for P2 + P3) is over what is left of EXP-120's 2.0 h cap after
  Pennypack. Sicklerville needs Kyle's OK for more GPU time in any of these forms.
