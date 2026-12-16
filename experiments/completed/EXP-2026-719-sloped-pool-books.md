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

## Result (append only; 16 Dec 2026 ~20:45Z, cloud CPU < 1 s; `benchmarks/core/exp719/run719.{mjs,jsonl}`)
**H1 kept (PASS).** 15 runs on three unseen pipes: loss = 0.723 x wedge gives **R2 0.999**; the free fit is k = 0.724
(R2 0.999); the sign agrees at every fill with |wedge| > 0.05 m3 (0 of 15 disagree). Raw SWMM error runs from -15.4 %
(P1 10 % full) through 0 at half full to +5.9 % (P1 90 %), and the term explains it. So on a gate-free, unsurcharged
sloped pipe, SWMM's continuity error is a geometric reading term of its L (a1 + a2) / 2 storage formula, of several
per cent on short sloped pipes and ~0 at half full. It is not a gate fault and not a time-step fault (EXP-718 post hoc).
- Limits: still pools only (1 h settle); circular pipes only; the surcharged case (shaft term over-reads by ~0.4 m3 on
  EXP-718's base) is not covered; why k is 0.72 and not 1 is not explained (likely SWMM's node surface-area
  integration sits between the two volumes).
- Next (proposals first): EXP-720 surcharged gate-free fills (does the shaft term or the near-crown MIN_SURFAREA floor
  hold the held-tide ~0.37 m3?); a `wedgeM3` reading in SWMM.continuity (reading only, like 717, owners amend their own
  lines); EXP-708 A11 held-tide gated cases scored against a dead-end control in the same coupled scene.
