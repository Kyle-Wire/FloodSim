# EXP-2026-107: closed with no verdict (2026-12-12)

The experiment closed at 07:28Z on the coordinator's word. No model or observed level was read at any point.

## Why
P2 ended with 3 passes and 3 fails, and only 2 reserves were left. The most passers possible was therefore 5, below the A2 minimum of 6 scorable sites, so no verdict was possible. P3 (the 2 m runs, configuration A) was not started. The 3 sites that passed P2 were never level-read, so they stay in the TEST bucket.

## P2, in draw order (tool fields only; details in benchmarks/rating/rt3/p2.json)
| Site | P2 | Run | Time | OSM source |
|---|---|---|---|---|
| 03080000 | fail: the app dropped the gauge (its 4 m cell is a wall), no gauge_cells.json | 2 tries, see hang-03080000/ | n/a | public Overpass |
| 01408000 | pass | 2026-12-12_001401 | 5179 s | local extract new-jersey-latest.osm.pbf (Overpass had failed this site) |
| 04072076 | pass | 2026-12-12_005146 | 2049 s | public Overpass |
| 01607500 | fail: setup invalid, no water at the gauge at the top step | 2026-12-12_012103 | 1506 s | public Overpass |
| 06102500 | pass | 2026-12-12_015329 | 1687 s | public Overpass |
| 03173000 | fail: setup invalid, no water at the gauge at the top step | 2026-12-12_022551 | 1685 s | public Overpass |
| 06625000 | not run: experiment closed (stopped at the GPU gate, no dry run started) | none | n/a | n/a |
| 01487000 | not run: experiment closed | none | n/a | n/a |

## GPU use
About 5.5 GPU h. The filed dry runs account for 12,106 s; the rest is 03080000's two tries and 01408000's first attempt, which stopped on Overpass. The experiment record's cap was 3.5 h. Kyle approved 12–16 h on card cmsg_013HE6sc1CeGVyUp17zsv9UmEvjaJpt5Po5eB8g1xdYehZ.

## Files
- p2.json: the P2 results above, with the two unrun sites recorded as not run, not as fails.
- osm-source.txt: the OSM source chosen for each dry run.
- hang-03080000/: notes from the 03080000 investigation (metres blanked).
- exp107.sh: the final copy of the runner.

The runner was stopped by hand at 07:28Z. The P3 go flag was renamed to rt2-runner/exp107.p3-go.held-20261212.

## Correction, 12 Dec 2026: the "public Overpass" label
overpass-api.de has permanently banned THE-COW's address. It answers HTTP 200 with an error body, so `overpass_up` in
exp107.sh (status code only) read it as up. The app rejects that answer (no `elements`) and goes on to its mirrors
(overpass.private.coffee, overpass.kumi.systems), so runs labelled "public Overpass" above and in osm-source.txt may have
used a mirror. No ban answer was found in any FloodSim or rating cache. The P2 results are unchanged.
