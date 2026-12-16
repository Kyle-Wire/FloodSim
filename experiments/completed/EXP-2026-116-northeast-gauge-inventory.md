# EXP-2026-116: Which river gauges can test the model inside northeast-1? (short proposal, T0, metadata only)

Model / component: river level range (test set)   Owner: Improve river flooding for the Northeast   Date: 16 Dec 2026   Status: Done (PASS)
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
16 Dec 2026 ~02:30Z, cloud CPU, NWPS metadata only (`benchmarks/cycles/c5/inventory/`, gauges.json, summary.json, inventory.png;
chart in project files `flood-river/c5-01-northeast-gauges.png`). No stage, flow, crest or rating value was stored or printed.
**PASS: 10 non-tidal in-region gauges with a USGS id (needed 4), 3 region DEV + 124 band DEV.**
- Philadelphia 8 points: 3 tidal (Delaware), 5 non-tidal (predicted 5-7, hit): Pennypack 01467048 (DEV); Frankford 01467087,
  Darby/Eastwick 01475553, Schuylkill at Philadelphia 01474500, Schuylkill near 30th St 01474501 (TEST). All 5 have NWS flood categories.
- Camden County 4, all non-tidal (predicted 1-3, miss high): Great Egg Harbor near Sicklerville 01410784 (DEV); Blue Anchor 01410820,
  S Br Pennsauken at Cherry Hill 01467081, Cooper at Haddonfield 01467150 (TEST). 2 of 4 have flood categories.
- NYC 6: 5 tidal, 1 non-tidal, Bronx River at the Botanical Garden 01302020 (DEV) (predicted 0-1, hit).
- 40 km band: 176 points, 134 non-tidal with a USGS id (predicted 25-45, miss: the NYC box's band takes in north Jersey's
  Passaic/Hackensack/Rahway gauges). Flood categories on 117 of 134, so "about half" was wrong (it is ~87 %).
Flaws, stated not fixed: (1) the band bucket rule (even last digit = DEV) gave 121 DEV / 13 TEST, because USGS ids often end in 0;
the rule stands as written, so band TEST is small. (2) The tidal rule reads PEDTS/name only: by local knowledge 01474501 (below
Fairmount Dam) and Darby at Eastwick (tide-affected) are tidal-influenced; both are TEST and are marked unfit for a steady river
test, not rebucketed. (3) NWPS lists only NWS points; USGS-only gauges (no NWS id) are missed; a USGS site pull on THE-COW would add them.
Region boxes are bounding boxes, not county polygons; region membership used NWPS county names.
Next: EXP-2026-117, the RT-3 draw filters, structure check and P1 paper check on a fixed list of 22 DEV sites (in-region + band within 5 km).
