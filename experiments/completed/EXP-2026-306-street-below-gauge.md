# EXP-2026-306: why do Hamilton street levels sit below (or above) the Rockaway Inlet high water on some tides?  (short proposal, T0-T3)

Model / component: FloodSim tidal edge level    Owner (thread): "Improve tidal flooding, cycle 2"    Date: 16 Dec 2026    Status: Done (16 Dec 2026)
Champion commit: main ea6fae7 (no model change)   Candidate branch/commit: none (desk test), scripts on claude/project-thread-727kyj
Flood type (FloodSim only): Tidal
Approval: CPU only, under 1 h, DEV only, proposal pushed first: standing approval 12 Dec (rule 12), recorded as
`exp.py --by coordinator --ref "standing approval 12 Dec"`.

1. **Question.** EXP-301 left a 1.64 in wet median miss with Rockaway Inlet (01311875) on the edge; EXP-304 showed the 2D
   model equals that edge-level bathtub within 0.2 in on open Hamilton streets, so the miss is the gauge-to-street
   transfer. Is the tide-to-tide part of it (street water surface = lidar ground + FloodNet peak, minus the gauge high
   water) shared by every sensor on the same tide (an edge-level effect: wind set-up across the bay, the in-bay
   gradient, the tide's size) or sensor-by-sensor (ground, position, sensor read)? And does any named input explain it
   well enough to become a lead under the residual gate? Kills: "a wind or gradient correction to the edge level would
   buy more than 0.3 in" if no input passes the gate and the planted test says the table could have seen one.
2. **Prediction (written before any wind series is fetched or any row is regrouped).** Rows: DEV wet readings
   (FloodNet peak >= 2 in) at the three open-street sensors 161st Ave/99th St, 102nd St/160th Ave, Russell St 1 from
   `gauge/exp301-residuals.csv` (about 175 rows, about 100 high tides). Residual y = Rockaway Inlet high water minus point
   lidar ground minus observed depth, in inches (positive = street below the gauge). Davenport Ct 1/2 (bowl) and
   1st St/104th (flagged) are shown apart, not scored.
   - Typical |y| about 1.5-2 in; median y between -0.5 and +1 in.
   - Share of y variance shared within a tide (between-tide over total, sensor means removed): 0.4-0.7.
   - Along-bay wind (from the SW positive, mean of the 3 h before high water, NOAA CO-OPS Sandy Hook 8531680): rank
     correlation with y between -0.15 and -0.40 (SW wind piles water toward Hamilton, street above the inlet gauge).
     Most likely lead; gain forecast 0.2-0.5 in.
   - In-bay gradient (Inwood minus Rockaway Inlet high water): rho -0.1 to -0.3; tide size (Rockaway minus Battery,
     the amplification): |rho| < 0.2; height above the land-path crest (fill-time proxy, H4): |rho| < 0.15, i.e. no
     sign that the street fails to fill on barely-topping tides; year (sensor drift): |rho| < 0.15.
   - Unchanged: nothing in the model.
3. **Test.** T1/T2 desk analysis (`benchmarks/tidal/edge/street_below.py`): build the residual table + physlib sidecar
   (bucket DEV, group = the high tide), variance split with a tide-cluster bootstrap, then gridzip-lab
   `physlib.residuals.gate` run as an outside tool (not copied) with its group-aware chance check, gain forecast and
   planted test. Wind from api.tidesandcurrents.noaa.gov (hourly, 2021-2026). DEV only: EXP-301's rows already drop
   every TEST/SEALED episode +-1 day and the compound TEST days.
4. **Pass line.** An input is a lead only if the gate calls it LEAD (group-aware family p <= 0.05 and forecast gain >= the
   gate's bar, 10 % of the typical miss) and its sign matches the physics in line 2. If a lead: next is EXP-307, a CPU
   bathtub over all EXP-301 DEV tides with the corrected edge, gain forecast written first. If none and planted power
   >= 0.6: the leftover ~1.6 in is carried as the stated band at open streets, no edge correction is built. If none and
   planted power < 0.6: no verdict, say so.
5. **Cost.** Cloud CPU, minutes; six CO-OPS hourly wind pulls. Cheaper test considered: none (this reuses EXP-301 rows).

## Result (append only, never edit the lines above)
16 Dec 2026 ~01:45Z, commit 6723c22 (`benchmarks/tidal/edge/street_below.py`, table `street_below.csv` + sidecar, numbers
`street_below.json`; gridzip-lab 6724c9b `physlib.residuals.gate`, 1,999 group-aware permutations, sidecar check clean).
175 rows, 114 tides. Typical |y| 1.00 in (predicted 1.5-2: wrong, smaller); median y +0.19 in (in range). Per sensor
median y: 161st +0.95, 102nd +1.87, Russell St 1 -0.27 in. Apart: Davenport 1 +9.5, Davenport 2 +11.9 (bowl: the
bathtub overfills), 1st St/104th -5.4 in.
- Shared within a tide: 0.84 (90 % 0.74-0.92; 42 tides with 2+ sensors wet). Predicted 0.4-0.7: wrong, higher. The
  tide-to-tide part is almost all edge level, not ground or read.
- Gate (bar 0.10 in, planted power 1.0): LEADS along-bay wind 3 h (rho -0.51, p 0.001, gain 0.14 in, 0.05-0.30) and
  in-bay gradient Inwood-Rockaway (rho -0.73, p 0.001, gain 0.26 in). Real but small: 12 h wind, height above crest
  (rho +0.49, NOT the fill-time sign: higher tides leave the street further below the gauge), year (+0.35).
  Not found: cross wind, amplification over the Battery. Wind and gradient signs match line 2; magnitudes were larger
  than predicted (wind -0.15..-0.40 predicted; gradient -0.1..-0.3 predicted).
- Pass line: two leads. Before building anything, the inputs-first check: the date and gradient effects pointed at the
  gauge, and a scan of the hw files (written up as EXP-2026-307 before the street rows were split) finds a +0.04 m step in
  Rockaway Inlet against the Battery on 2 Oct 2023. With that step removed the gradient lead falls to "real but small"
  (gain 0.07 in), year to "not found", and wind stays a LEAD (gain 0.14 in). The wind lead goes to EXP-2026-308.
- Learned: the street sits below the Rockaway Inlet gauge mostly on tides after Oct 2023 (the gauge reads higher than
  before against its neighbours) and on north-east wind tides (water pushed out of the bay toward the inlet). Chart:
  project files flood-tidal/14-exp306-307-street-below-gauge.png.
