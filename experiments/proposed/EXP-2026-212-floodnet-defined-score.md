# EXP-2026-212: score the model the way FloodNet defines its reading  (short proposal, T1; scoring change, not a model change)

Model / component: ponding score at the sensor (benchmarks/pluvial/score.mjs; also read by tidal and compound)   Owner (thread): Improve street ponding for the Northeast (cycle 3)   Date: 16 Dec 2026   Status: Proposed (design only; no saved run is scored under it until the coordinator accepts it)
Champion commit: main ea6fae7   Candidate: score.mjs option `--read floodnet` (not built)   Flood type: Street ponding (shared with tidal, compound)   Region: new-york-city-ny (northeast-1)

## Why
Today's official read is the model's max depth on the 1 m cell at the listed lat/lon (the low-point read is reported second).
EXP-206 showed that read carries a site-by-site bias: the listed cell sits -13 to +35 in off the surface FloodNet measures,
and Bell flipped from "too dry" to "about right" when read on FloodNet's own datum. A score must measure the same quantity
as the sensor. This proposal fixes that definition on measurement grounds, before any score under it is looked at.

## What FloodNet measures (sources opened 16 Dec 2026: NYC Open Data aq7i-eu5q and kb2e-tjy3 column descriptions)
- A downward-looking sensor reports water depth over "the surface beneath the sensor", every minute.
- `lowest_point_height_delta_inches` (H) = height of that surface above "the lowest point in the immediate local area, where
  flood water is expected to accumulate first"; sensors are "typically mounted over a section of street or sidewalk that is
  not at the lowest" point.
- A flood event = consecutive readings > 10 mm (0.39 in), each event QC'd by the FloodNet team. A day with no event row is a
  reading below 10 mm only if the sensor was reporting that day (the events table cannot tell offline from dry).
- Per event: max depth, onset (start to max), drain (max to 0), duration, minutes above 4 / 12 / 24 in, and the 1-min profile.

## The read (fixed now)
1. Local low: the lowest open (non-building) model ground cell within R = 15 m of the listed point (EXP-206's radius; listed
   GPS points are a few metres off). Sensor surface z_s = z_low + H.
2. Model water level at the sensor: eta(t) = the highest water-surface elevation in the wet patch that contains the local
   low (4-connected cells with depth > 10 mm), at each output time. Ponded water is flat, so this reads the pond the sensor
   looks into even when the listed cell is dry or in a building.
3. Model reading r(t) = max(0, eta(t) - z_s). Event: r > 10 mm (FloodNet's threshold). If H is missing, the site is scored
   on the listed-cell read and flagged.
4. Scored quantities per sensor-storm: peak r vs max_depth_inches; wet/dry at 10 mm and at 4 in; onset and drain time
   (needs saved depth time series at the low, which the GPU runs write only as max depth today: owed, see below); minutes
   above 4 in.
5. Statistics are group-aware: the storm is the outer unit, the sensor inside a storm the inner unit (2 DEV storms now, so
   only per-storm medians and a sensor-cluster bootstrap within a storm are allowed; no pooled p-values).
6. Every score sits beside its baselines on the same sensor-storms: no model (0 in everywhere), the listed-cell read (today's
   official), and DEP's stormwater map class (EXP-209 found it does not rank sites; kept as a reference row only).
7. Bucket: DEV only until accepted. A TEST look under the new read is Kyle's call, like any TEST look.

## Tests before it may become official (T1, CPU, cloud and THE-COW)
- **Planted test (must pass first).** A synthetic 60 m street with a 0.4 m dip, a flat pond of known level, H = 9 in, listed
  point moved 0, 3, 6, 10 m off the sensor surface in each direction and into a building cell: the read returns the known
  depth within 0.2 in in every case, and the listed-cell read does not (by construction).
- **Stability test.** Two independent ground sources (3DEP 1 m and the NYC 2017 lidar) give the same z_low within 2 in at
  >= 8 of the 10 DEV sensors; where they do not, the site is flagged "datum uncertain" and both reads are reported.
- **No-choosing rule.** The read becomes official only if the planted test passes and the stability test holds at >= 8 of 10,
  regardless of whether the model scores better or worse under it. Both reads are reported for one cycle after the switch.
- **Owed for shape scores.** A max-depth grid cannot give onset or drain time; the next GPU set (when one is approved) should
  save the depth series at each sensor's low patch (a watch point), as the river thread's gauge watches do.

## Prediction (before any saved run is read under it)
- Planted test passes; stability test holds at 7-9 of 10 (W 125th and 51st disagreed by > 10 in between ground sources in A6.1).
- On the saved assumed-inlet Oct runs the new read moves the median |error| over the 10 sensors by less than 1.5 in either way;
  the per-site errors change sign at 2-4 sites (Bell among them, per EXP-206).

## Pass line
Accepted as the official ponding read if the planted test passes and the stability test holds at >= 8 of 10. Dropped if the
planted test fails after one fix, or stability holds at fewer than 6 (then H cannot be placed on our ground well enough, and
the low-point read stays second only).

## Cost
Planted test and stability test: minutes of CPU, 0 GPU, standing approval once the coordinator accepts the design.

## Result (append only, never edit the lines above)
### Step 1, planted test (16 Dec 2026 ~02:40Z, cloud; no measured data read)
`benchmarks/pluvial/floodnet-read.mjs` (pure function) and `tests/run-floodnetread-tests.mjs`: 60 x 20 m street, 0.4 m dip,
flat pond 0.30 m over the low, H = 9 in, houses along one kerb. The read returns 2.81 in (the planted depth) to 0.01 in with
the listed point on the sensor, 3, 6 and 10 m off in four directions, and inside a building cell; the listed-cell read
differs by > 0.5 in; dry low, pond below the sensor surface, a separate deeper patch and a missing H all behave.
**Planted test PASSES.** Stability test (two ground sources at the 10 DEV sensors) needs THE-COW's ground caches: not run.
The read is not official and no saved run has been scored under it.
