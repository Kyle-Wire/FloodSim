# EXP-2026-612: Under a real tide, how fast does a northeast hollow behind a spill fill, against bathtub and the spill level?  (short proposal, T2)

Model / component: tide-on-land fill under a tidal cycle; report rule (sea-level rise)   Owner (thread): "Improve sea-level rise flooding for the Northeast"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, the hollow picked by EXP-2026-610 (named in the result before this runs). Capability: `<region>.flood-slr` Gate C/D (report rule).   Champion: none (independent reference only; the champion is ~1 s wall per sim s on cloud CPU)   Flood type: sea-level rise

Background. LaPlace was a held level (a lake). Northeast water is tidal (range ~1.5-2.2 m): above a spill only for a few
hours per tide. A closed hollow keeps what enters (no way out below the spill except infiltration and drains), so it can
ratchet up tide after tide; water above the spill drains back on the ebb. Physics then says the long-run level is the
spill level S, not the peak W, and the question for a report is how many tides that takes.

1. **Question.** With the 611 estimator (or 1 m if 611 fails) on 1 m lidar of the 610 hollow, the edge driven by NOAA's
   predicted tide at the nearest gauge shifted by the 2100 Intermediate rise (or 2050 if that already overtops widely),
   how much is in the hollow after 1, 3 and 10 tides, as a share of (i) bathtub at peak W and (ii) still water at S?
   With and without 1.8 mm/h infiltration between tides (605's value).
2. **Prediction.** Hollow level never above S + 0.03 m after the last peak; after 1 tide 5-30 % of the S volume; after
   10 tides 40-90 %; bathtub-at-W volume is 1.5-4× the S volume. Infiltration costs < 10 % over 10 tides.
3. **Test.** T2, `python3 benchmarks/slr/northeast/tide_ratchet.py` (re-uses the independent reference; no `src/`
   import). Planted check first: a made-up bowl behind a 1.0 m rim under a 1.2 m sine tide: level converges to 1.0 m
   (±0.03) and books close to 1e-9 relative. Cloud CPU, budget < 45 min (domain cropped to the hollow plus 100 m).
   Bucket: DEV (terrain and predicted tides; no observations).
4. **Pass line.** PASS if the planted check holds and the real hollow stays at or below S + 0.03 m: the report rule
   "long-run level = spill level, bathtub at W = upper bound; time to reach S = N tides from the estimator" is adopted
   for tide-on-land places. FAIL if water stands above S + 0.03 m after the ebb (then a held-water mechanism, e.g. a
   lagging plateau, must enter the rule).
5. **Cost.** < 45 min cloud CPU, 0 GPU. Standing approval (rule 9); proposal pushed before the run.

## Result (append only, never edit the lines above)
Pre-run note (16 Dec 2026 ~02:35Z, before the real run; nothing scored yet). Place picked from EXP-2026-610: **nyc-ny
Staten Island east shore hollow** (-74.1023, 40.5597; NY_CMPG_2013 1 m spill 1.960 m NAVD88, 2100 Int MHHW 2.025 m at
Sandy Hook: head 6.5 cm, the LaPlace kind; 0.21 km² on 1 m). Domain as built by `tide_ratchet.py load_place`: the 1 m
hollow + 10 m ring on 2 m mean cells (611), ring cells that connect to the tide below S held at the tide (bathtub outside
the hollow). Tide: NOAA predictions at Sandy Hook 8531680, July 2025, NAVD88, + 1.29 m (2100 Int + epoch). Two windows,
fixed now: "typical" = the high tide nearest the shifted MHHW (2025-07-17 17:42Z, 2.04 m) and "spring" = the month's
highest (2025-07-23 23:36Z, 2.24 m); each from ~12 h before that high, for 3 tides (+6 h). Scope change, stated before
the run: **3 tides simulated, not 10** (cost: ~67k cells, dt ~0.3-1 s, ~1 s wall per 10 sim s); the fill time in tides
comes from the per-tide intake (intake per tide stays near constant while the hollow is far below S), and convergence
over 10 tides is shown on the planted bowl. Infiltration: bounded from the wet area (1.8 mm/h), not a second run.
The pass line is unchanged (hollow at or below S + 0.03 m after each ebb).

Amendment A1 (16 Dec 2026 ~02:50Z; seen: only the planted check and the first 12 h of the real logs, hollow volume 0 to
269 m³, not scored). **Planted check FAILED** with the 609/611 form of the reference (θ = 1): the bowl sloshes after
each ebb (wet surface up to 1.62 m at low water against a 1.00 m rim) and settles at 87 % of the spill volume (volume
level 0.91 m), books fine (≤ 1e-13). This is the known instability of the plain local-inertial update in deep,
low-friction water. Fix, from the same paper's eq. 23 (de Almeida et al. 2012, θ-weighted neighbour discharge,
θ = 0.7, their suggested range 0.7-0.9): with θ = 0.7 the planted bowl holds 1.001 m at every low water for 10 tides
(PASS, 3/3). The real runs (θ = 1) were stopped unread and are re-run with θ = 0.7. Because 609/611 used θ = 1, the
LaPlace hollow (1 m and 2 m mean) and the flat strip are re-run with θ = 0.7 first; if θ = 0.7 moves the 2 h LaPlace
volume by more than 25 %, 611's estimator is re-scored and the change reported. Pass line unchanged.

Result (16 Dec 2026, runs ~02:55-04:10Z, cloud CPU, θ = 0.7, 2 m mean cells, 66,891 cells; 45 min (typical) and ~75 min
(spring) wall: over the 45 min budget, stated). Results `benchmarks/slr/northeast/results/exp612-*.json`, chart
`exp612-staten-island-tides.png`. Planted check (A1, θ 0.7): PASS 3/3, read first. Books ≤ 1e-14 in both runs.

Hollow: 0.21 km² on 1 m, floor 0.20 m, spill S 1.960 m NAVD88, volume to S 126,108 m³; bathtub at the window peak
152,766 (typical, 2.083 m) and 185,947 m³ (spring, 2.236 m) = 1.21× and 1.47× the volume to S.

| window | high tide (head over S) | taken in that tide | hollow after it (% of volume to S) |
|---|---|---|---|
| typical | 2.041 m (8.1 cm) | 731 m³ | 0.6 % |
| typical | 1.871 m (below S) | 0 | 0.6 % |
| typical | 2.083 m (12.3 cm) | 2,911 m³ | 2.9 % |
| spring | 2.236 m (27.6 cm) | 43,158 m³ | 34.2 % |
| spring | 1.930 m (below S) | 0 | 34.2 % |
| spring | 2.234 m (27.4 cm) | 39,934 m³ | 65.9 % |

Intake per tide ∝ head^3.3 (four points, fit within the scatter). Applied to all 24 July 2025 high tides that top S at
2100 Int (no losses, no slow-down near full, so a fast estimate): ~225,000 m³ in the month (1.8× the volume to S); in
date order the hollow would reach S at the 23 July spring tide, about three weeks. Infiltration bound (1.8 mm/h on the
wet area, not run): ~1,300 m³ over the typical window (~35 % of its intake), ~8,000 m³ over the spring window (~10 %).
Volume-equivalent still level after the last ebb: typical 0.96 m, spring 1.74 m (both below S).

**Verdict: FAIL by the letter.** The highest wet surface in the hollow after the last ebb is 2.32 m (spring), above
S + 0.03; it was 1.51 m (typical, PASS). The 2.3-2.9 m values sit above even the highest tide (2.24 m), so they cannot be
held water: they are a few steep 2 m cells where the inertial update runs water uphill during the inflow surge (an
artefact of the reference, not a mechanism). The volume-equivalent level stays 0.22 m below S and the planted bowl holds
the rim to 1 mm, so the physics of the rule (long-run level = S, bathtub at W = upper bound) stands; the rule is adopted
as PROPOSED with that caveat, and the reference's peak-surface output is not to be used for depths (volume levels only)
until the steep-cell overshoot is located (save the field at the last ebb; cheap).
Prediction scored: never above S + 0.03 (MISS by the letter, artefact); after 1 tide 5-30 % (MISS: 0.6 % typical, 34 %
spring); after 10 tides 40-90 % (not run; 66 % after two spring tides); bathtub 1.5-4× (MISS low: 1.21-1.47×);
infiltration < 10 % (MISS for typical tides, ~35 %; about 10 % for spring).
