# EXP-2026-416: Sandy 2012 regional surge at NJ / NY / Delaware gauges (DEV)  (short proposal, T2)

Model / component: regional storm-surge solve + hybrid forcing   Owner (thread): storm surge ("Improve storm surge for the Northeast")   Date: 16 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate branch/commit: claude/project-thread-5oirry   Flood type (FloodSim only): storm surge
Region / capability: moves `nyc-ny.flood-surge`, `camden-nj.flood-surge`, `philadelphia-pa.flood-surge` (gate D, model
T2). Sandy gauges are DEV (seen in cycle 1 as box edges). No TEST or SEALED data is read.

1. **Question.** Does our own regional surge solve (EXP-414 recipe, unchanged) set the sea level at the northeast-1
   coast for Sandy, the storm that defines the region's surge risk? Kills "the hybrid only fails at Michael because of
   the Gulf" if it also fails here by the same lean; kills "ERA5 carries a big hybrid storm" if E is far worse than H.
2. **Prediction** (written 16 Dec before any Sandy run). Sandy was huge and turning extratropical, so a symmetric
   Holland vortex fits it badly and ERA5 (0.25 deg) resolves most of its wind field:
   - V (vortex only): core four median |miss| 0.5-1.0 m, LOW.
   - E (ERA5 only): 0.25-0.55 m, low (ERA5 peak winds run low; the Narrows and the western Sound are a few 1 km cells).
   - H (hybrid): 0.20-0.45 m, lean -0.05 to -0.35 m; H beats V by > 0.2 m; H within 0.1 m of E (the vortex matters
     less for a storm this wide).
   - Kings Point (western Long Island Sound) is the worst core gauge in H (Sound funnelling at 1 km).
   - Delaware: Lewes and Reedy Point within 0.4 m in H; Philadelphia's river channel is under 1 km wide, so its gauge
     cell sits in the lower river or the bay and the model misses Philadelphia's peak by > 0.4 m (reported, no line).
3. **Test.** T2, CPU, 4 workers. `node benchmarks/surge/regional/run-regional.mjs <sandy-96.bin> <hurdat2> <era5-sandy.bin>
   <out> --storm sandy --forcing V|E|H`. Frozen set-up: grid 1/96 deg, lon -77.5 to -69.5, lat 36 to 41.6, bed from the
   STOFS-3D-Atlantic mesh (`build-grid.mjs ... -77.5 36 -69.5 41.6 96`); HURDAT2 AL182012 (hurdat2-1851-2023-051124);
   ERA5 u10, v10, msl 23-31 Oct 2012 box -80 -66 34 44; run 24 Oct 00Z to 30 Oct 12Z from rest; background = mean(obs -
   predicted - model surge) 25 Oct 00Z to 26 Oct 12Z; peak window 28 Oct 12Z to 30 Oct 12Z; gauge cell and blend as
   EXP-414; drag Garratt capped 0.0025, Manning 0.022. Core four (CO-OPS with NAVD88): The Battery 8518750, Kings
   Point 8516945, Atlantic City 8534720, Cape May 8536110. Region readout: Philadelphia 8545240, Reedy Point 8551910,
   Lewes 8557380. Far: Sandy Hook (gauge failed near the peak: reported, not scored), Montauk, Bridgeport, New London,
   Newport, Ocean City Inlet, Duck. Bergen Point, Ship John Shoal, New Haven have no NAVD88 datum at CO-OPS (dropped).
4. **Pass line.** For H, the EXP-412 line: core four median |miss| <= 0.30 m AND beats the leave-one-out gauge by >= 2
   in. V and E reported, no line. If H passes: the next step is the edge test at Sandy's mark boxes (regional level vs
   gauge edge vs marks, CPU) and then compound's coastline switch on one box. If H fails with a lean like Michael's
   (all gauges low), the next step is EXP-415's inputs on Sandy, not new physics.
5. **Cost.** CPU only: 413k cells, ~208k steps, ~25 min per run on 4 workers; three runs. Data: ERA5 ~9 MB by range
   request; CO-OPS series (public). No GPU, no box run.

## Result (append only, never edit the lines above)
16 Dec 2026, commit 77f08ca (runner and solver as pushed at 70ffe97; the parallel path reproduced EXP-414 H to the last
printed digit at all 7 Michael gauges first). 1/96 deg, 768 x 538 cells, dt 2.85 s, 197,088 steps, 4 workers, 1830-2130 s
each. results/regional/sandy-regional-416{H,E,V}.json, chart results/22-surge-416-sandy-gauges.png. Miss = model peak
minus observed peak, m, in the 28 Oct 12Z - 30 Oct 12Z window.

| Gauge | H (hybrid) | E (ERA5) | V (vortex) | leave-one-out |
|---|---|---|---|---|
| The Battery | +0.10 | -0.51 | +0.01 | -0.36 |
| Kings Point | -0.09 | -0.65 | -0.13 | +0.36 |
| Atlantic City | **+1.33** | +0.22 | **+1.27** | -0.12 |
| Cape May | +0.26 | -0.02 | +0.21 | +0.12 |
| core median abs / lean | **0.177 / +0.177** | 0.362 / -0.265 | 0.172 / +0.108 | 0.237 |
| region: Philadelphia, Reedy Pt, Lewes | -0.96, -0.41, +0.06 | -0.71, +0.14, -0.13 | -0.96, -0.52, +0.01 | |
| far: Bridgeport, Newport, New London, Montauk, Ocean City | -0.33, -0.41, -0.06, -0.09, +0.12 | -0.71, -0.54, -0.53, -0.47, -0.04 | -0.43, -0.54, -0.17, -0.20, +0.08 | |

**H PASSES its line** (0.177 m <= 0.30; beats the leave-one-out gauge 0.237 by 0.060 m = 2.4 in >= 2 in). Predictions:
- V 0.5-1.0 m low: **missed badly** (0.17, lean +0.11). With Sandy's Rmax 100-180 km the blend's 3-10 Rmax spans
  450-1800 km, so the vortex sets the wind over the whole domain and H is nearly V (they differ by <= 0.1 m everywhere).
  The prediction assumed the vortex would be narrow; for this storm it is not.
- E 0.25-0.55 m low: held (0.362, lean -0.27; NY Harbor and the Sound 0.5-0.7 m low, as at Michael).
- H 0.20-0.45, lean -0.05 to -0.35: missed (0.18, lean +0.18). H beats V by > 0.2 m: missed (V is as good). H within
  0.1 m of E: missed. Kings Point worst core gauge in H: missed (Atlantic City is).
- Lewes and Reedy Point within 0.4 m in H: half held (Lewes +0.06, Reedy -0.41). Philadelphia > 0.4 m low: held (-0.96).

What was learned (read the verdict with these):
1. The pass is the vortex's, and it hides one bad gauge: Atlantic City +1.3 m with any vortex, +0.2 with ERA5 alone.
   Sandy's landfall point (39.4 N 74.4 W) is at Atlantic City; HURDAT2's isotach radii shrink at landfall (mean r64
   132 -> 65 nm in 5.5 h; the RMW column is -999 except one fix), so the fitted Rmax falls 166 -> 64 km and the vortex
   puts a compact 70 kt core on the gauge that the real (broad, extratropical) storm did not have. A +-12 h median of
   synoptic-fix Rmax was checked and does not remove it (84 km at landfall); not kept, not run.
2. The NYC peaks (Battery +0.10, Kings Point -0.09) are right at the peak but the vortex is 0.2-0.5 m LOW on the
   28-29 Oct high tides (it replaces ERA5's long north-east fetch); ERA5 gets those tides and is low at the peak.
   So the hybrid is right at the peak partly by cancellation. The two need a blend set by what ERA5 can resolve, not by
   a multiple of Rmax.
3. The Delaware: Philadelphia's channel is one 1 km cell, and with the vortex the river draws down 1-1.5 m at landfall
   (NW winds) that the gauge did not show; the run also ends 30 Oct 12Z, before Philadelphia's peak arrived (~30 Oct
   08-12Z observed). Philadelphia is not served by this grid; it needs the 1 m box with a regional edge at the bay
   mouth or a river nest.
Next: no box run on this forcing yet. Proposal EXP-2026-418 (next cycle): a blend weight set by the ERA5 grid (vortex
only where the core is narrower than ~4 ERA5 cells), scored on both storms, line written before. Then the mark-box edge
test and compound's coastline switch on one NYC box (Staten Island or Red Hook).
