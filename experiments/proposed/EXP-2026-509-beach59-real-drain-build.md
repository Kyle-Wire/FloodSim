# EXP-2026-509: Beach Channel Dr / Beach 59th St: does the real drain network give the tide a pipe path to the sensor?  (short proposal, T0)

Model / component: FloodSim drainage build (real NYC drains, shoreOutfalls, shoreLow, shore grate guard)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: tidal's synthetic build of the box holding this sensor (benchmarks/tidal/boxes.json)   Candidate: CR settings there   Flood type: compound (H3 second box)

1. **Question.** Second H3 box (tidal, 12 Dec): this sensor floods ~0.47 m from below (onset 1.23 m, Inwood scale; land path needs 1.70 m on 3DEP 2013), and with synthetic drains its pipe path ended at a gated off-site outlet, so it stayed shut. Does the real-drain build give it an open pipe path to tide-fed water? If not, H3 cannot be tested here.
2. **Prediction.** Real build: a city basin ~4 m from the sensor (desk scan) whose pipe reaches a shore outfall with tide stage (MS4 outfalls 128 m and 199 m away); its grate ground at or below ~1.25 m; land sill >= 1.6 m. Synthetic build: path ends tide-blind or gated (as tidal found).
3. **Test.** T0 static, CPU, DEV, THE-COW: the box from tidal boxes.json holding Beach Chn Dr/Beach 59th St, built twice from one cache (tidal's synthetic settings; CR settings: real NYC basins/outfalls + shoreOutfalls + shoreLow -0.5 + shore grate guard), no solver. Report per build: grates within 50 m and each one's outlet (type, invert, tide stage / gate / tide-blind), grate ground; the land sill from open water to the sensor cell; the CR gate items; FloodNet delta and tidal's position flag. If tidal's backup boxes are cheap to add (Beach 35 St/Beach Channel Dr, Beach Channel Dr/Beach 38th St, edgemere box), report the same for them.
4. **Pass line.** Fit for H3 if (a) the real build passes all CR gate items, (b) >= 1 grate within 50 m drains to a tide-feeling outfall with grate ground below the observed onset + 0.10 m, (c) the land sill is above the onset by >= 0.3 m. Otherwise not fit; report which item failed.
5. **Cost.** CPU ~15-30 min, no solver, no GPU.

## Result (append only, never edit the lines above)
