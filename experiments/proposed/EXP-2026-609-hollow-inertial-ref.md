# EXP-2026-609: Does an independent 2D model fill the real LaPlace hollow faster than the champion?  (short proposal, T2)

Model / component: FloodSim, surface solver on real terrain behind a spill (sea-level rise)   Owner (thread): "Improve sea-level rise flooding, cycle 3"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 12)
Champion commit: `main` ea6fae7 (605's numbers; no new champion run)   Candidate: none   Flood type: sea-level rise

Background. 605: champion puts 341 m³ into the hollow in 2 h (rim held at 1.91 m, n 0.035, no infiltration). 607: on flat
ground the champion matches an independent reference within 3 %. 608: the hollow is open behind ~127 m of rim at 1.866 m
(4.4 cm head); a broad-crest weir would pass ~2 m³/s, 40× the champion. The gap is either the physics of a few-cm film
over this rim and plateau (friction, which a weir formula ignores) or the champion's numerics on real 1 m lidar.

1. **Question.** On the same domain, terrain, n, held cells and walls as `hollow.mjs` case A, how much water does an
   independent local-inertial model (de Almeida et al. 2012 semi-implicit form, eq. 23, of Bates et al. 2010; written fresh
   in numpy in `benchmarks/slr/sandbox/refs/inertial2d.py`, no `src/` import; dt = 0.7 dx / sqrt(g h_max)) put in the
   hollow at 0.5, 1 and 2 h? Also its wet share by distance behind the rim (605's bands).
2. **Prediction.** 1,000-5,000 m³ at 2 h (3-15× the champion's 341), wet share at 30-60 m ≥ 0.5.
3. **Test.** T2, `python3 benchmarks/slr/sandbox/refs/inertial2d.py --hours 2`. Cloud CPU, estimate 5-20 min.
   Planted check first (must pass before the real run is read): the 607 flat strip at h0 0.09 m, front at 1 h within ±10 %
   of the zero-inertia reference (365.9 m). Bucket: DEV (terrain only).
4. **Pass line.** Reference at 2 h ≤ 1.5× the champion (≤ 512 m³) → two independent schemes agree: the slow fill is the
   physics of this terrain at n 0.035 (within the shallow-water equations on 1 m lidar), and the cycle writes the report
   rule (bathtub = upper bound for holds shorter than the fill time). ≥ 3× (≥ 1,023 m³) → the champion is slow on real
   lidar: a Core finding with this case attached, and 606's thinFilm result decides whether a switch already fixes it.
   Between → partial, reported with the wet-share pattern.
5. **Cost.** < 30 min CPU, 0 GPU. Standing approval (rule 12); proposal pushed before the run.

## Result (append only, never edit the lines above)
Run 16 Dec 2026 ~02:25-02:35Z, cloud CPU (numpy, 515 s wall for 2 h), commit after the proposal push; results
`benchmarks/slr/sandbox/results/exp609-inertial-{strip,hollow}-n0.035.json`.
Planted check (read first): flat strip h0 0.09 m, front at 1 h 368.1 m vs zero-inertia 365.9 m (+0.6 %): PASS.

| time | champion (605 A) | independent local-inertial | ratio |
|---|---|---|---|
| 0.5 h | 107 m³ | 130 m³ | 1.22 |
| 1 h | 186 m³ | 231 m³ | 1.24 |
| 1.5 h | 264 m³ | 331 m³ | 1.25 |
| 2 h | **341 m³** | **431 m³ (2.1 % of still water)** | **1.26** |

Wet share at 2 h by distance behind the rim, champion / reference: 0-2 m 0.92/0.92, 2-5 m 0.70/0.71, 5-10 m 0.63/0.64,
10-20 m 0.38/0.38, 20-30 m 0.29/0.30, 30-60 m 0.16/0.17, 60+ m 0.12/0.17. Reference books ≤ 8e-15.
**Verdict: PASS (physics)**: 431 ≤ 512 m³ (1.26× the champion). Prediction (1,000-5,000 m³, wet ≥ 0.5 at 30-60 m) missed
by 2-12×. Two independent schemes on the same 1 m lidar, n and held lake agree within 26 % on volume and within 0.05 on
every wet-share band: the slow fill of the LaPlace hollow is the shallow-water physics of this terrain at n 0.035, not a
champion numerics fault. The champion is ~20 % slower than the reference here (and 2-3 % slower on the flat strip, 607),
which is worth a line for Core but is not what keeps the site dry. The weir estimate of 603/608 (~2 m³/s) was wrong
because the water over the rim is a few-cm sheet held back by friction across the plateau behind it (a quarter of the
hollow lies above 1.851 m), which a weir formula leaves out. At the reference rate (~215 m³/h) the hollow takes about
4 days of held lake to fill; at L1's GPU average (~110 m³/h) about 8 days.
Reported, not judged (reference only, same run otherwise): Manning 0.02 → 728 m³ at 2 h; 0.07 → 231 m³. Roughly ∝ 1/n.
Fill-time range for the hollow at these 2 h rates: ~2.3 days (n 0.02) to ~7 days (n 0.07); ~4 days at 0.035.
