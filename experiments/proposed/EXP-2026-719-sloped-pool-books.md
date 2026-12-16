# EXP-2026-719: does SWMM's books error on a gate-free pipe follow the sloped-pool term on pipes it has not seen?  (short proposal, T1)

Model / component: SWMM books reading (src/swmm.js SWMM.continuity)   Owner: Core cycle 9   Date: 2026-12-16
Status: Proposed   Champion: vendored wasm   Seen: EXP-718's 44 m x 0.6 m pipe (fit there: loss = 0.723 x wedge, R2 0.995)

1. **Question.** SWMM books each conduit as L (a1 + a2) / 2 from its end depths; a level pool in a sloped pipe holds
   the integral of a(y(x)). On EXP-718's pipe the books loss followed that gap ("wedge") at six fills. Does the same
   law, with k = 0.723 fixed from that pipe, hold on pipes it has not seen? H1 yes (a geometric reading term, the size
   of a few per cent on short sloped pipes, explains why small-pipe sandbox books cannot meet 1 %). H2 no (the 718 match
   was that pipe's coincidence).
2. **Unseen pipes (fixed now):** P1 100 m x 0.9 m, inverts 0.0 -> -0.5 m; P2 60 m x 0.45 m, 0.0 -> -0.1 m; P3 30 m x
   1.2 m, 0.0 -> -0.6 m. Each a dead end to a junction, no gate, SLOT, MIN_SURFAREA 1.2, filled at a steady 0.02 m3/s
   (P3 0.05) to 10 %, 25 %, 50 %, 75 % and 90 % of full volume, then 1 h still.
3. **Prediction (H1).** At every fill the loss has the wedge's sign where |wedge| > 0.05 m3; over all 15 runs,
   loss ~ 0.723 x wedge with R2 >= 0.8 and the fitted k within 0.5-1.0. H2: R2 < 0.5 or signs disagree at >= 3 fills.
4. **Pass line.** H1 kept = the term becomes a candidate reading (like EXP-717's bookedPct: reported beside raw, the
   owners' own lines change only by their own amendments). Neither = report and stop.
5. **Cost.** Seconds of CPU; no GPU. Standing approval 12 Dec (T0-T2, CPU, DEV).
