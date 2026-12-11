# Surge probe 3 follow-up: three open questions (10 Dec 2026)

CPU only, read from the saved A, S1, S2 and S4 run folders, the OFR 2013-1043 tables already downloaded, and FloodSim's
cached ground and OpenStreetMap data. No case was rerun. Question 1 also used a small made-up pool
(`edge-jet-test.mjs`), which is not the Westport box.

## 1. Why does Westport (CT-1371--1835 S4) rise above its edge?

**Not settled. The extra water comes in late, just after the edge peaks, beside a fast strip of water at the held south
edge. That points to the edge treatment, but a simple test did not reproduce it.**

How the inside level was dated: each cell's first-wetting time (`t_wet`, 5 cm) gives the time the water there reached
ground + 5 cm. Medians over 530 to 2,600 cells in the tidal reach.

| Inside level (m) | First reached (h) | Edge level then (m) |
|---|---|---|
| 3.00 | 11.35 | 3.00 |
| 3.10 | 12.01 | 3.08 |
| 3.15 | 12.15 | 3.11 |
| 3.20 | 12.21 | 3.09 |
| 3.25 | 12.24 | 3.09 |

The edge peaks at 3.118 m at 12.1 h. Inside, the water follows the edge until about 12 h, then gains about 0.15 m in a
quarter of an hour while the edge is already falling.

Where (highest water in S4): 3.12 m along the held edge, up to 3.17 m 120 m inland, 3.16 to 3.25 m 200 m inland and 3.25 to 3.28 m beyond.

| Possible cause | Finding |
|---|---|
| River inflow | No. Same series in A, S2 and S4; 1.5 m³/s at 12 h |
| Rain | No. Same 9,958 m³ in all three |
| Steeper edge record | Small. The lift steepens the upper part by 14 %; the last 6-minute step is 0.039 m against 0.034 m in A |
| The 12 extra edge cells | Unlikely. The run saves only their number. One can be on the south edge (x 676 m); the others fit the north edge's river bed at 3.26 to 3.4 m, which is above the 3.118 m level, so they would hold no water level |
| Fast inflow at the held edge | Best lead. In the 18 m next to the channel's west bank (x 686 to 704 m) the top speed is 0.54 m/s in A, 0.97 in S2 and 3.0 to 3.1 in S4 |

Why the fast strip could matter: the held edge fixes the water surface and copies the inside velocity outward
(`_fillGhost`, src/solver-cpu.js; the GPU does the same). Fast inflow therefore keeps its speed on top of the full edge
level. 3.1 m/s carries 0.49 m of velocity head, more than the 0.14 m seen. The saved maxima do not give the direction or
the time of that speed, so this is an inference.

The made-up pool (8 m cells, CPU solver): raising the edge to 2.84 or 3.12 m left the inside within about 0.01 m at the
15-minute samples, with and without a free gap beside it. A strip started at 3 m/s lifted the far corner 0.12 m for a
while, then died out. So a burst can cause a rise of this size, but nothing in the test started one.

Two setup faults found on the way, in all three variants:
- **A low gap in the south edge is a free outfall.** At x 574 to 629 m the ground is 1.8 to 2.7 m, below the tide, but it
  is not held at the tide. Water leaves there at 2 m/s in A and 2.7 m/s in S4. It may help drive the circulation.
- **The river is given a 10-year flood.** The Saugatuck inflow peaks at 141 m³/s at 2.5 h, with 7 mm of rain in the storm.
  It is over before the tide peak, so it does not explain the rise, but it is not Sandy's river flow.

A rerun would need: water level and flow across the south edge (and across x 574 to 629 m) every minute from 11.5 to
12.5 h, level and velocity at about five points up the channel, and the list of edge cells. One extra variant with the
low gap held at the tide would test the circulation.

Until this is settled, the Westport S4 errors (+0.15 m) are not evidence for or against the sensor level.

## 2. Did SSS-NJ-MID-001WL stop before the peak?

**Very likely it missed the peak, but the files here do not say so.** Table 3 gives 11.71 ft (3.569 m) at 23:03 UTC on
29 October with no remark. The report's text (PDF) was not downloaded, so it has not been checked for notes on this
sensor. The STN record has no remark either ("Not Recorded").

| Site | Peak (m NAVD88) | Time (UTC) |
|---|---|---|
| SSS-NJ-MID-001WL | 3.569 | 29 Oct 23:03 |
| 01407081 | 4.197 | 30 Oct 00:54 |
| 01407030 | 4.133 | 30 Oct, no time (crest-stage gauge) |
| 01406710 | 4.084 | 30 Oct, no time in the table |
| The Battery (NOAA) | 3.438 | 30 Oct 01:18 |

At 23:03 The Battery stood at about 2.65 m and rose another 0.8 m. A true peak at Keyport two hours early, 0.5 m below both
neighbours, is hard to believe. Sandy Hook's record also stopped that evening, at 23:36.

Lift without it, by the same rule (up to 3 sensors within 5 km). `sensor-lift.json` is unchanged:

| Site | Now | Without it |
|---|---|---|
| NJ-1348--1856 | +0.413 m, edge 3.851 m | +0.695 m, edge 4.133 m (one sensor, 01407030) |
| NJ-1348--1857 | +0.491 m, edge 3.929 m | +0.671 m, edge 4.109 m (01407030 and 01406710) |

Any change should rest on the sensor's own record, not on the marks, which have already been seen.

## 3. What cuts off Keyport bay marks 6160 and 6159?

**A grassed seawall, and its lowest point is 4.02 m.** On the 1 m lidar ground, the lowest path from the bay to both
marks crosses one ridge at 40.445631, -74.208604, 70 m from 6160 and 83 m from 6159. The ridge runs roughly north-south, about 8 m
wide above 3 m, with crest heights of 4.0 to 4.5 m along the 24 m checked. OpenStreetMap maps a grass footway named "Seawall"
10 m away. It is not a road, a railway or a row of buildings.

**No mapped opening.** The OpenStreetMap data the project used has no culvert, bridge or underpass through it. The
nearest mapped culvert is Whale Creek, 1.9 km away. That query covers highways, waterways and buildings only, so a tide
gate or storm drain tagged another way would not appear.

The water the model shows at 6160 is a separate 1,920 m² pool at 2.30 m that was wet by 2.4 h, long before the surge: rain.

The S4 edge (3.851 m) is 0.17 m below the low point, so staying dry of surge is what the model should do with that edge. Both
marks were observed at 4.42 m, above it. An edge of 4.133 m (question 2) would stand 0.11 m above the low point, but the
low point is only 1 to 2 m wide above 3.85 m and the run uses 2 m cells, so whether enough water would cross is not known.

## 4. The report's text, a rule for cut-short peaks, and new lifts (11 Dec 2026 UTC)

This replaces question 2's "not checked" line and its by-hand lifts (the values agree within 0.001 m).
Report PDF: `pubs.usgs.gov/of/2013/1043/pdf/ofr2013-1043.pdf` (2,521,585 bytes; sha256 in SOURCES.txt beside the download).

**The PDF does not say that SSS-NJ-MID-001WL stopped early.** Its only text entry is the Table 3 row (PDF page 18,
printed page 14): 11.71 ft at 23:02:30 GMT on 29 October, no remark. No deployment, removal or stop times are given.

- General note (printed page 3): "7 water-level sensors were lost or the structure they were attached to was damaged".
  Five more recorded no storm tide, and two rapid-deployment gauges were destroyed. The text does not list which ones, and
  says nothing about sensors that were overtopped or stopped before the peak.
- Survey accuracy (printed page 5): in Union, Middlesex and Monmouth Counties the survey elevations came out 0.2 to 0.4 ft
  (0.06 to 0.12 m) below the published ones. That covers Keyport. It is too small to explain this sensor's 0.46 m gap and
  would not change its early peak time. It may also affect the surveyed high-water marks there.

**The rule** (`flag-sensors.py`): a sensor is "peak suspect" when its peak is more than 60 minutes before every timed
sensor within 15 km and more than 0.3 m below their median. It reads no high-water marks. Its limits were chosen after this
sensor had already raised doubt, so flagging it is a consistent treatment, not independent proof.

Of 250 rows, 3 are flagged, 186 pass and 61 cannot be tested (37 have a date only, 24 have no timed neighbour).

| Flagged | Peak (m) | Timed neighbours | Earlier by (min) | Below median (m) | Reading |
|---|---|---|---|---|---|
| SSS-NJ-MID-001WL (Raritan Bay, NJ) | 3.569 | 5 | 96 | 0.46 | Likely cut short |
| 01409125 (Ocean County, NJ) | 1.588 | 2 | 156 | 0.51 | Probably real: the crest-stage gauge 4.8 km away reads 1.527 m |
| 01100693 (Essex County, MA) | 2.310 | 1 | 285 | 1.41 | Unclear: its one neighbour is a river gauge 9.5 km away |

The last two are used by no DEV site.

**Lifts** (`data/sensor-lift-v2.json`; `sensor-lift.json` unchanged, and its numbers were reproduced first):

| DEV site | Old lift (m) | New lift (m) | New edge peak (m) |
|---|---|---|---|
| NJ-1343--1850 | -0.390 | -0.390 | 3.048 |
| **NJ-1348--1857** (Keyport creek) | +0.491 | **+0.670** | **4.108** |
| **NJ-1348--1856** (Keyport bay) | +0.413 | **+0.695** | **4.133** |
| NY-1355--1851 | -0.061 | -0.061 | 3.377 |
| NY-1356--1850 | -0.061 | -0.061 | 3.377 |
| NY-1363--1839 | +0.019 | +0.019 | 3.100 |
| CT-1367--1841 | +0.049 | +0.049 | 3.130 |
| CT-1371--1835 (Westport) | +0.282 | +0.282 | 3.118 |
| CT-1374--1823 | +0.018 | +0.018 | 2.854 |
| CT-1375--1821 | -0.163 | -0.163 | 2.673 |
| CT-1378--1800 | +0.001 | +0.001 | 1.877 |
| CT-1378--1799 | -0.033 | -0.033 | 1.843 |

The other 31 DEV sites have no USGS sensor within 5 km, so neither file gives them a lift.

Both new Keyport lifts rest on gauges the rule cannot test, because the report gives them a date only: 01407030 (a
crest-stage gauge) for both, and 01406710 (a real-time gauge) for the creek. Their two peaks agree within 0.05 m.
The sensor's own 30-second record would settle whether it stopped; the report says those records were on its online mapper.
