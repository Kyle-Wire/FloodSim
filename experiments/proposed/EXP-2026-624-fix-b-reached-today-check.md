# EXP-2026-624: Under fix B (gauge by water path), do FloodNet sensors classed "reached by today's daily high tide" flood that often?  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), report rule clause 1 + fix B   Owner (thread): "Improve sea-level rise flooding, cycle 7"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9: T0, cloud CPU, minutes, DEV only)
Region: northeast-1, `nyc-ny`.   Champion: none   Flood type: sea-level rise

Background. EXP-622's rebuild with GAUGE_BY=water (fix B, in force since CHI D97 A2) moved the 1 m spill S at 3 of 23
EXP-616 sensors by about 0.4 m. At Hamilton Beach (Davenport Ct 1 and 2) S fell 1.31 -> 0.92 m, below North Channel's
today MHHW (1.007 m), so the map now says the daily high tide reaches them; FloodNet logs them flooding ~10-20 times a
year, only at tides near 1.33 m at Sandy Hook. Suspect: the tidal seeds come from 10 m cells at or below MHHW, so the
higher Jamaica Bay MHHW turns 10 m cells that straddle a bulkhead into seeds on the land side (seed bleed).

1. **Question.** Is fix B's map right about which streets today's daily high tide reaches? Kills "B is ready for
   address classes" if streets it calls reached-today do not flood on ordinary high tides.
2. **Prediction.** Of FloodNet sensors in the 1 m domain with S ≤ today's MHHW at their water-path gauge, most flood
   ≥ 50 times a year (DEV days, any weather) except Davenport Ct 1 and 2, which flood ~10-20 a year (prediction: FAIL
   by the line below). At the Davenport hollow the seed cells it connects to are land-side 1 m cells above 0.9 m inside
   10 m seed cells, within 30 m of the bulkhead (seed bleed); the straight-line build had no such seeds there.
3. **Test.** T0, cloud CPU, `benchmarks/slr/northeast/exp624_reached_today.py` on EXP-622's build: per sensor S, gauge,
   today MHHW, floods per installed year from `floodnet-events-slim.csv` (TEST/SEALED days and ± 1 day dropped, rate over
   DEV days only). For each reached-today sensor with < 50 a year: the connected region of 1 m cells with z ≤ S around
   its low point, the seed cells it touches (count, ground height, distance to the sensor), and whether those seeds are
   1 m cells whose own height is above the MHHW (bled in from a 10 m seed). Bucket: DEV.
4. **Pass line.** PASS if every reached-today sensor floods ≥ 50 times a DEV year. FAIL if any floods < 25 a year: then
   B (or the seed rule under it) needs a fix before it classes an address, and the cause is named from the seed trace
   (seed bleed if ≥ 80 % of touched seeds are 1 m cells above MHHW).
5. **Cost.** Minutes. 0 GPU h.

## Result (append only, never edit the lines above)
