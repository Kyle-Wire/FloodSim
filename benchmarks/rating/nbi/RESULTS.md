# NBI-1 results (8 Dec 2026)

![NBI-1](nbi1.png)

**Verdict by the written line: PASS, but on one site.** The sites with an OSM-missed NBI structure in 0 < s ≤ 1000 m are n = 1 (OK 07326000, 0.85 m), against a median of 0.54 m for the other 22, so the gap is 0.31 m ≥ 0.30. The rule as written didn't ask for a minimum count. It stands as written, and this note says what it means: cycle 2 triage gets exactly one item, adding the Cobb Creek bridge (NBI 150820000000000, 18 m span, 12 m below the gauge, which OSM doesn't have). Missing structures are **not** behind the big misses. The five worst sites (RI, VA, KY, NY, NH) have no OSM-missed structure in 1 km downstream, and the error falls as the number of NBI structures downstream rises (Spearman ρ −0.25).

**First run invalid.** `results.json` (verdict DROP) came from a stem-order bug. When the gauge's own NHD flowline is longer than the navigation distance (18 of 23 sites), UM and DM return the same single line, so every record landed upstream (s < 0) and nothing could ever be downstream. `nbi-check-fixed.mjs` builds one stem in flow order by joining flowline ends, measures s from the gauge's projection, and re-fetches the OSM structures onto that stem. The full per-record output, `results-fixed.json`, is on THE-COW at `C:\Users\kylew\FloodSim-nbi\benchmarks\rating\nbi\`; `results-fixed-summary.json` here holds the per-site fields.

**The same bug is in `../check-sites.mjs`.** On a long gauge flowline, structures that are really downstream got negative chainage in `structures.json` and the RT site screens. Any screen rule that used the sign of s (upstream vs downstream of the gauge) needs a re-check.

**A lead found after the fact (untested, DEV data, not a result).** 9 sites have an NBI road bridge 3 to 79 m *above* the gauge, so the gauge sits at or just below a bridge: NH, VA, WV, KY, TN 03431060, MN, NE, MO and ID. Their median error is 1.07 m, against 0.52 m for the other 14. All 9 bridges are in OSM. Bridge losses (F3, form loss K 0.05) were off in the RT-3 configuration. This is a cycle 2 bridge-track candidate, and it needs its own one-line pass rule before it's scored. Caveat: ID's record at s = 11 is over Farmers Own Canal, not the Fall River.

Data: FHWA National Bridge Inventory via NTAD (geo.dot.gov, current to 15 June 2023; US government, credit FHWA/BTS), OSM (ODbL) via Overpass, USGS NLDI. CPU only on THE-COW, about 5 minutes, logs `Flood--nbi-check*.log`.
