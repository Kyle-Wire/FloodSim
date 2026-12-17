# EXP-2026-423: land sheltering on the vortex share only, read at Michael's stations (DEV)  (short proposal, T1)

Model / component: FloodSim regional surge forcing      Owner (thread): "Check surge bay winds against stations"      Date: 17 Dec 2026      Status: Proposed
Champion commit: main (regional surge off by default)     Candidate branch/commit: claude/project-thread-25hf7v      Flood type: storm surge

1. **Question.** EXP-422 reduced the whole blended wind by upwind land roughness: right at the St Andrew Bay stations
   at landfall, too low everywhere ERA5 leads (forerunner 2 of 7 in band). ERA5's coastal 10 m wind already carries
   land roughness; the Holland vortex is an open-water wind. Does reducing only the vortex share keep the bay fix and
   leave the ERA5-led hours as measured? Kills, if it fails: a directional land reduction in this blend (then the
   bay wind needs a different route, e.g. a marine-exposure ERA5 or a land-aware vortex, or stays a stated limit).
2. **Change (one structural choice, no number changes).** `landZ0Part: 'vortex'`: the factor f of EXP-422 (same z0
   file, same formula, f from the vortex wind's own speed and direction) multiplies the vortex wind before the blend;
   ERA5 is blended unreduced. Default stays off; EXP-422's 'all' stays available.
3. **Prediction.** Forerunner: identical to EXP-421 (vortex weight 0 at every station 9 Oct 00Z to 10 Oct 06Z), so
   7 of 7 >= 0.9. Landfall: Panama City 1.2-1.3, Tyndall 1.4-1.5, PC Beach (weight 0.6) 1.2-1.5, KECP 0.8-0.9;
   Apalachicola pier 0.95-1.05, KAAF 0.88-0.95 (borderline).
4. **Test and pass line.** Unchanged from EXP-422 (same stations, windows, mechanical fix): (a) landfall ratio in
   0.9-1.5 at >= 3 of 4 St Andrew Bay stations, (b) both Apalachicola stations >= 0.9 at landfall (15-18Z), (c)
   forerunner >= 0.9 at >= 5 of 7. All three pass: EXP-424 (T2 Michael surge with only this change on the 418 R line,
   ~17 min on 4 cores, own proposal). Any fails: no surge run; the idea is written up as not working in this blend.
5. **Cost.** Seconds. Standing approval 12 Dec (T1, CPU, DEV, < 1 h).

## Result (append only, never edit the lines above)
