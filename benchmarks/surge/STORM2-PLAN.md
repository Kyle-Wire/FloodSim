# Storm surge: second-storm test plan (10 Dec 2026; approved 11 Dec)

Status: APPROVED by Kyle 11 Dec 2026, 9:38 AM ET ("ok on hurricane michael"). Nothing here has been run and no water
level from the second storm has been read. Order stays as written: the fixes below and the pin come first, then the
location-only split, then the first read.

## Why a second storm
Every surge number so far comes from Hurricane Sandy, and every Sandy mark elevation has been read. Sandy is practice.
What Sandy says: FloodSim carries the sea level on its edge inland almost unchanged, so the edge level sets the score.
Three edge sources were tried there (836 marks, median miss, data only, no model):

| Edge source | Sandy | Usable in a report for a future storm? |
|---|---|---|
| Nearest working NOAA gauge peak | 10.7 in | Yes (design levels come from the same gauges) |
| Gauge plus NOAA coastal reanalysis shape (CORA) | 7.6 in | Yes, CORA covers 1979 to 2022 and gives the shape between gauges |
| Nearest USGS storm sensor | 6.6 in | No. Sensors exist only for storms USGS instrumented. Test tool |

A second storm answers two questions Sandy cannot: do these numbers hold somewhere else, and with the right sea level
on the edge does the model's own physics land within a foot.

## Storm: Hurricane Michael 2018, Florida Panhandle (pick from counts only)
`data/storm2-counts.json`: 480 coastal marks, 34 water-level sensors, 30 with a data file, 21 with a linked peak.
Isaac 2012 is the backup (113 marks, 109 sensors with files, no peak summaries). Laura 2020 has 16 marks. Isabel 2003
has no sensors in the database. Florence, Matthew, Irma, Harvey and Ian belong to the compound thread and are not used.
Michael is a different coast from Sandy: open Gulf shore, a shallow shelf, big bays (St. Andrew, Apalachicola, St.
Joseph), few NOAA gauges. CORA covers 2018.

## Coverage, from locations and counts only (`data/storm2-coverage.json`, 10 Dec evening)
- All 480 Florida coastal marks are on NAVD88. 192 have a sensor with a data file within 5 km; 187 have none within
  10 km. 353 are within 60 km of one of four NOAA gauges (Cedar Key, Apalachicola, Panama City, Panama City Beach);
  whether those records are complete through the storm is not known until their levels are fetched.
- 353 of the 480 are on the open Gulf shore, where waves (not modelled) add to the mark. 125 are on bays, sounds,
  rivers and creeks.
- Boxes by the Sandy rule with 3 or more marks: 41 (227 marks). With a sensor within 5 km: **13 boxes, 91 marks**
  (Franklin 4, Wakulla 4, Bay 3, Gulf 2; open coast 6, bay 3, sound 3, river 1). Of those, 8 also have a NOAA gauge
  within 60 km.
- What that means: 13 boxes is an intermediate exam, not a final one. Only **7 boxes** (bay, sound, river) count
  toward the physics pass line, because open-coast marks carry waves. Distances are straight lines, so a sensor can
  sit on different water from the marks; that is checked per box from the map before any level is read, and a box is
  dropped (and logged) if its sensor is on other water.
- Set now, before any level is read: the sensor-edge run takes its base record from the nearest complete NOAA gauge
  within 100 km (the sensors set the peak, the gauge only the timing), so all 13 boxes can run it. The gauge-edge
  run keeps the product's 60 km limit, so 8 boxes get both edges and 5 get the sensor edge only.

## Before the exam: fix what Sandy exposed (practice storm only, CPU first)
1. Replay inflow: the surge builder leaves the app's automatic river inflow on (a 10-year flood on the Saugatuck in a
   storm with 7 mm of rain). Set observed or zero inflow for dated replays.
   BUILT 11 Dec: input `replayInflow` (FASTLOOP Amendment P5), not yet run in the app.
2. Held edge: at Westport the water inside stood 0.14 m above the edge level with a steeper edge record; edge speed
   reached 3 m/s. Reproduce on the CPU solver, fix or bound it, add a sandbox case with a known answer.
   BUILT 11 Dec: reproduced in a made-up channel and fixed behind `stageHead` (FASTLOOP Amendment P6); CPU tests
   pass, GPU test and one Westport run still owed.
3. Edge gaps: a low gap in a box edge drained freely instead of holding the tide. Check every box for this at build.
   BUILT 11 Dec: every run with a held level now reports unheld edge ground below its highest level (`edgeGaps`,
   `src/waterlevels.js`; a warning in the log and `tide.gaps` in summary.json). A report, not a fix: whether a gap is
   open sea (hold it with the existing `coastSpill` input) or low land behind higher ground is decided per box from
   the map, from locations only, before any level is read.
4. Scorer: wet, dry and "cannot be wet" (surveyed at or below lidar ground) are three classes; marks under decks are
   out. Settled now; frozen before the exam.
   FROZEN 11 Dec (`score.mjs classify`, tests): deck = surveyed more than 1 m below lidar ground, out; cannot be
   wet = at or below lidar ground, listed and not scored; wet-able = above it, scored. A wet-able mark the model
   leaves dry is scored at the lidar ground (ground minus surveyed, a lower bound, flagged). Every pass line in this
   plan uses that convention (`exam` in the score file).
5. Sensor rule: peaks from sensors flagged "peak suspect" are skipped (rule in `fetch-sensors.py`); frozen as is.
6. Box size: 3 km2 or less.
Then pin: one FloodSim commit, one builder, one scorer. No change after the first Michael elevation is read.

## Wave flag (11 Dec 2026, from an outside review; written before any Michael level is read)
With the edge-level offset taken out (mark minus the nearest USGS storm sensor, `chart_residual_map.py`, chart
`09-surge-residual-map.png`), Sandy's bay, sound and tidal-river marks center on zero (medians 0, 0 and -1 in, typical
miss 6 to 7 in). Open-ocean marks sit 9 in above the still sea with a typical miss of 19 in: waves and run-up.
Rule for Michael, fixed now from the mark's named water body only: a mark whose water body matches
`atlantic|ocean|gulf` is flagged **wave-affected**. Flagged marks are scored and charted apart and never count toward
a pass line. No mark is moved between classes after its elevation is read.

## Design
- Split first, by location only: each Michael mark goes to TEST or SEALED by a hash of its rounded coordinates
  (seed 31), half each, before any elevation is read. SEALED stays unread for a final exam.
- Step 1, data check on the TEST half (CPU, minutes): gauge peak, gauge plus CORA shape, nearest unflagged sensor,
  each against the marks. Same formulas as Sandy, nothing tuned. Read once.
- Step 2, model on TEST boxes (GPU): boxes chosen by rule from locations and counts only (3 or more TEST marks,
  a sensor within 5 km, 3 km2 or less, spread over open coast, bay and river). Start with 4 (two bay or sound, one river,
  one open coast), widen to all 13 only if step 1 and the first 4 are clean. Each box runs twice: gauge edge (what a report could do) and sensor edge
  (tests the physics). About 30 min a run.

## Pass lines (written now)
- Edge sources, TEST half: reanalysis shape "holds" if it beats the gauge by 1 in or more in median miss, as on
  Sandy. Sensor edge "holds" if it beats the gauge by 2 in or more.
- Model physics, sensor edge: median miss at scorable wet-able marks of 12 in or less and the lean within 8 in
  (the fast-loop exam-ready line), and no more than 2 in worse than the sensor peak alone at the same marks.
- Model as a report would run it, gauge or reanalysis edge: reported, with no pass line. It is the honest number
  for what a buyer's surge map can claim today.
- Waves are not modelled. Open-coast marks are scored and shown apart, and do not count toward the pass line.

## What it costs
CPU for step 1. GPU: 8 runs first (4 boxes x 2 edges, about 4 hours, queued); all 13 boxes would be 21 runs, about 10 hours. One storm's TEST half is spent.

## Disclosure (10 Dec 2026)
While testing which STN routes work for the counts, two calls ignored the storm filter and returned the whole
high-water-mark table (39,811 rows with elevations) into the script's memory, and one call returned 11 Mississippi
sensor peak rows. Only row counts and field names were printed. No elevation or peak was printed, saved or seen, so
the storms are treated as unread. The saved script drops elevations on arrival and does not call the peak route.
