# EXP-2026-121: Does the stated river range hold at Great Egg Harbor near Sicklerville, on a shorter box? (short proposal, T3 GPU, coordinator approval)

Model / component: river level range   Owner: Run the Northeast river level probe   Date: 16 Dec 2026   Status: Proposed
Champion commit: main (app as EXP-120, with the osm_local fix a2f857c)   Candidate: none   Flood type: river
Region: camden-nj (Great Egg Harbor River near Sicklerville 01410784, DEV by the EXP-116 rule).
Moves: Gate C/D of camden-nj.flood-river. Second site of EXP-120's consistency probe (EXP-120 closed NO VERDICT with Pennypack only).

1. **Question.** Is the model's level error at the region's Coastal Plain river inside the adopted range (band80 [-0.359, +2.134] m)?
   Together with Pennypack (+1.43 m, inside band80, outside band50), it gives EXP-120's two-site read. Kills "the range carries to
   northeast-1 unchanged" if Sicklerville's median falls outside band80.
2. **Prediction (written before any Sicklerville run; unchanged from EXP-120).** Steps hold water (outlet within 5 % of inflow) and
   settle. Median e = model - observed between +0.2 and +1.0 m (flat sand, low banks, smaller bed deficit than Pennypack's
   Piedmont gorge). Inside band80, and inside band50 [+0.24, +1.22].
3. **Test.** Same as EXP-120 with two cost changes, both fixed before any run:
   - downstream length 3 D/S (1838 m) instead of RT-2's 5 D/S (3063 m). With a backwater e-folding length of about D/S, a
     boundary depth error decays to about e^-3 = 5 % at the gauge, against 0.7 % at 5 D/S; a 0.3 m boundary error then moves the
     gauge level about 1.5 cm. The registered P1 checks (edgeLow 0, crossings) are rerun on the new box before the GPU.
   - 2 steps: the top and bottom of the 7 direct measurements at or above Q2/2 (14.6 and 3.5 m³/s), same 6-travel-time hold.
   - No separate P2: the single 2 m run is checked first on P2's rules (entry placed, gauge section >= 90 % of inflow, >= 1 gauge
     cell over 10 cm at every step, every step steady), from tool fields only, before any level is compared. A P2 fail = not scored.
   Not scored also if: outlet share outside 0.95-1.05 at a step (that step), "Land cover unavailable", 0 buildings or roads, missing
   frames or 429s, the gauge cell is a wall. Scored once by an independent verifier subagent (fresh code), e at every direct
   measurement >= Q2/2 inside the scorable steps' flow range, linear in ln q, no extrapolation; residual table + sidecar (DEV, group = site).
4. **Pass line.** Sicklerville median inside band80 (and >= 3 readable points) -> the range holds at both northeast-1 probe sites
   (EXP-120 + 121 read together: consistent). Outside -> the range is not adopted for camden-nj without a new look; reports keep the
   out-of-region label. Fewer than 3 readable points -> no verdict. Two sites decide nothing about the region's distribution;
   the release test needs the TEST gauges and Kyle.
5. **Cost.** Measured EXP-120 rate at 2 m: 26.1 s per M cell per simulated hour. Box about 6.5 M cells (1 m), 19.0 h simulated:
   about 1.06 GPU h (0.8-1.4). Cap 2.0 GPU h; the runner stops a job whose estimate would cross it. Cheaper test considered: the
   filed 5 D/S plan (~3.9 GPU h, Kyle) and a 1-step run (no rating slope, one point) — rejected.

## Result (append only, never edit the lines above)

**16 Dec 2026, closed. NOT SCORED -> NO VERDICT. 0.76 GPU h of 2.0** (run FLOOD-CAM-20261216-0001, THE-COW, outputs `benchmarks/cycles/c5/exp121/01410784/`, bf1767e on 9tf52h).
- P1 on the new box PASS: 6.92 M cells (rt3/build.mjs keeps its registered 2000 m downstream minimum, so 2000 m, not 1838 m), edgeLow 0, 20.0 h simulated. Opt-in `RT_BACKWATER_DS`; unset = byte-identical (`exp121/switchoff.json`).
- Data OK (NJ extract, 133 buildings, 93 roads, NLCD, no 429s), gauge not a wall (48 deep cells), books 0.00017 %.
- Step 1 (14.6 m³/s): steady, outlet share 0.999. **Step 2 (3.5 m³/s): not steady** after its 300 min hold (level still falling 3 mm per 10 min; outlet 237 % and gauge section 119 % of inflow): the floodplain wetted at the top step was still draining. P2 rule fails -> not scored. No side loss (0 wet side-rim cells): the shorter box held water.
- Reading: the cost changes worked (0.76 h vs 1.17 estimated); the fixed 6-travel-time hold is too short for a falling step on a flat, wide floodplain. Next: EXP-2026-122 (steps in rising order).
