# EXP-2026-306: why do Hamilton street levels sit below (or above) the Rockaway Inlet high water on some tides?  (short proposal, T0-T3)

Model / component: FloodSim tidal edge level    Owner (thread): "Improve tidal flooding, cycle 2"    Date: 16 Dec 2026    Status: Proposed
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
