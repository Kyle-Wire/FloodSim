# EXP-2026-116: Which river gauges can test the model inside northeast-1? (short proposal, T0, metadata only)

Model / component: river level range (test set)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Active
Champion commit: main ea6fae7   Candidate: none   Flood type: river   Region: northeast-1 (philadelphia-pa, camden-nj, nyc-ny) + vd-river-ne (40 km band)
Moves: Gate B (data) and C (science plan) of philadelphia-pa / camden-nj / nyc-ny .flood-river. Approval: standing (T0, CPU, DEV, < 1 h).

1. **Question.** The stated river range (-0.36..+2.13 m, 23 DEV rivers, none in the release region) has never been checked on a
   river in Philadelphia, Camden County or NYC. How many non-tidal gauged rivers exist there (and in a 40 km band of the same
   Piedmont / Coastal Plain streams) that an RT-3-style level test could use, and how do they split into DEV and TEST?
   Kills: "the release region can be tested on its own rivers" if fewer than 4 usable non-tidal gauges exist in the three regions.
2. **Prediction (written first).** NWS NWPS gauges with a USGS id, non-tidal (observed PEDTS starts HG, name has no MLLW/tide):
   Philadelphia 5-7, Camden County 1-3, NYC 0-1 (NYC rivers are nearly all tidal); 40 km band 25-45. About half of the
   in-region non-tidal ones carry NWS flood categories. PA DEV gauge 01452000 is outside the band (Lehigh County, ~80 km).
3. **Test.** T0, cloud CPU. `benchmarks/cycles/c5/inventory/inventory.py` reads only gauge METADATA from api.water.noaa.gov/nwps/v1
   (lid, usgsId, name, county, state, lat/lon, PEDTS, whether flood categories and a rating exist). It never stores or prints
   stages, flows, crests or ratings (status, crests and rating values are dropped on read). Bucket rule fixed now, before any level is
   read: in-region non-tidal gauges are TEST except one per region (the lowest USGS id) as DEV; band gauges are DEV if the last
   digit of the USGS id is even, TEST if odd. Writes `gauges.json` (+ SPARC sidecar note) and a map.
4. **Pass line.** GO for an in-region level test if >= 4 non-tidal in-region gauges with a USGS id (any bucket) and >= 2 DEV
   gauges (region DEV + band DEV within 20 km of a region). Else the northeast river capability is tested on band gauges only,
   and the scorecard says so.
5. **Cost.** < 5 min CPU, ~200 small API reads. Cheaper test: none.

## Result (append only, never edit the lines above)
