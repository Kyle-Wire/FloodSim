# EXP-2026-625: Seed the 1 m tide fill only from open water, and re-run the reached-today check  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), `northeast/reach1m.py` seed rule   Owner (thread): "Improve sea-level rise flooding, cycle 7"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9: T0, cloud CPU, < 1 h, DEV only)
Region: northeast-1, `nyc-ny`.   Champion: reach1m.py as in EXP-613/619 (1 m seed = inside a 10 m seed and z ≤ MHHW)   Flood type: sea-level rise

1. **Question.** EXP-624 found that 1 m land cells at or below MHHW become tidal seeds whenever their 10 m cell joins the
   10 m seed, so pockets behind a bulkhead count as tidal water (Davenport Ct). If seeds are only open-water cells (no
   lidar, or z ≤ 0.0 m NAVD88) inside the 10 m seed, and land is reached only through the 1 m fill, does the false
   reached-today class go away without losing real reach? Kills the "seed bleed" explanation if Davenport stays reached.
2. **Prediction.** Davenport Ct 1 and 2: S rises from 0.92 to ≥ 1.20 m (near 616's 1.31). Sensors classed reached-today
   with < 25 floods a DEV year: 8 → ≤ 6 (the real-path ones stay). NYC land reached at 2100 Intermediate (28.08 km²
   under B) changes by < 5 %; EXP-616's 14 primary sensors: S unchanged (≤ 0.02 m) at ≥ 11.
3. **Test.** T0: `SEEDS=open` option in `reach1m.py` (default unchanged), full NYC rebuild with GAUGE_BY=water, then
   `exp624_reached_today.py` and the 616/622 terrain readout on it. Bucket: DEV.
4. **Pass line.** PASS if Davenport Ct S ≥ 1.20 m at both, reach at 2100 Int within 5 %, and no EXP-616 primary sensor's S
   falls. Then propose the seed rule for the report map (Kyle's, since the rule is in force). FAIL if Davenport stays
   below today's MHHW: look for a real 1 m path (a gap in the bulkhead) instead.
5. **Cost.** ~5 min rebuild (tiles on disk). 0 GPU h.

## Result (append only, never edit the lines above)
16 Dec 2026 ~20:25Z, cloud CPU, `SEEDS=open GAUGE_BY=water reach1m.py --box nyc` (272 s) -> `results/exp625-nyc-1m-openseeds.json`,
reached-today check `results/exp625-reached-today-result.json` / `.csv`, 616 sensors `results/exp625-616-sensors.csv`,
chart `results/exp624-625-reached-today.png`. **PASS on all three parts.** Davenport Ct 1 and 2: S 0.92 -> 1.31 m (= 616's,
and their measured onset 1.33 / 1.34 m is back within 0.03 m of the land path). NYC land reached at 2100 Intermediate
28.082 -> 28.071 km² (−0.04 %); 2050 Int −0.9 %; today 3.42 -> 3.11 km² (−8.9 %: the leak mattered most at today's tide).
EXP-616's 14 primary sensors: no S fell, 12 identical to the water-path build, 13 identical to 616's. Reached-today
sensors 12 -> 10, < 25 a year 8 -> 6 (as predicted): the six left have a real 1 m water path and still rarely flood
(see 624), so the open-water seed fixes the leak, not the whole class.
Not in force: the report map under D97 A2 uses the old seed rule. Proposed to Kyle: report maps built with SEEDS=open, and
the reached-today class carries the label "the 2013-14 lidar may predate raised streets, bulkheads or tide gates"
until 624's six are explained. Next (cycle 8): explain the six (post-Sandy street raising records, NYC open data; sensor
uptime from FloodNet's own records), and a lidar-void rule for sensors at the water's edge (160th Ave, Kent St).
