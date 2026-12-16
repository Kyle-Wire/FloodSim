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
