# NBI-1: bridges the OSM site screen missed, at the 23 DEV rivers (fast loop, rule 10)

Written 8 Dec 2026 before any NBI data was fetched. Kyle approved the run (project chat, 8 Dec 12:17Z).

**Question.** FloodSim reads too high at 20 of 23 DEV gauges (RT-3 intermediate, now DEV). Are structures that OpenStreetMap misses (so FloodSim never gets a bridge or culvert there) behind the big misses?

**Data.** The FHWA National Bridge Inventory (NTAD, geo.dot.gov; US government, public), waterway crossings only (item 42B service under = 5 to 9). Each record within 100 m of the NHD main stem, between 2 km upstream and 2 km downstream of the gauge, gets its chainage s (m, + downstream), with the same stem-building code as `../check-sites.mjs`. An NBI record is **OSM-missed** when no OSM bridge, culvert, weir or dam from `dev-sites.json` lies within 120 m chainage of it.

**Pass line (one line).** If the sites with ≥ 1 OSM-missed NBI structure in 0 < s ≤ 1000 m have a median error at least 0.30 m higher than the other sites, missing structures go into cycle 2 triage. Otherwise drop them as a cause.

**Also reported, descriptive only (no verdict):** for each site, the nearest NBI waterway bridge downstream (span, length, NBI item 71 waterway adequacy, culvert or not), and the Spearman ρ of error against the number of NBI waterway structures in 0 < s ≤ 1000 m. These are inputs to the cycle 2 bridge-loss track, not a test.

**Limits.** n = 23, so this is a hint. NBI positions can be off by tens of metres. NBI holds only public road structures ≥ 20 ft (6.1 m), so private, rail and foot bridges aren't in it. No GPU, no model runs.
