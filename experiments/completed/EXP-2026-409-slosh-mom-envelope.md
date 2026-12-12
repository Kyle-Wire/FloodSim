# EXP-2026-409: Can NOAA's SLOSH maximum-of-maximums serve as the report's surge risk layer?  (short proposal, T1)

Model / component: surge product layer (no model run)   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-f9f6rh   Flood type (FloodSim only): storm surge

1. **Question.** EXP-407/408: no open edge level recovers a fast storm's local peak, so a storm REPLAY can't be the
   report's surge layer. A report maps risk; NHC's National Storm Surge Risk Maps v4 (SLOSH MOM, Category 1-5, high
   tide, flood depth above ground in 1 ft bins, ~10 m, public; Zachry et al. 2015) are built for that. Do real flood
   depths sit inside them? Sandy's DEV marks with a surveyed height above ground (237, spent DEV data) are the check.
2. **Prediction.** Written before running. (a) >= 90 % of the marks lie inside the Cat-5 inundated area (MOM is a
   worst case of thousands of storms, and SLOSH basins cover the NE coast). (b) Envelope: Sandy's depth <= the
   Cat-5 bin's top at >= 95 % of marks, <= Cat-3 at >= 80 %. (c) The category whose depth best matches Sandy in the
   median is Cat 2 or 3 (Sandy made landfall as a post-tropical storm with Cat-1 winds but a very large wind field).
3. **Test.** T1, CPU: `python benchmarks/surge/mom_envelope.py <folder of us_Category{1..5}_MOM_Inundation_HIGH.tif>`.
   Bin k (1..21) = depth k-1 to k ft (21 = over 20 ft), 99 = leveed (counted apart), 0/255 = dry or no data. Depth at a
   mark = the bin at its cell; a mark counts inside if its own cell or one of its 8 neighbours is wet (10 m geolocation
   slack), using the deepest of those 9 cells.
4. **Pass line.** MOM is usable as the report's surge ENVELOPE if (a) >= 90 % inside Cat 5 and (b) >= 95 % of depths
   <= Cat-5 bin top. It fails as an envelope otherwise, and the misses are listed (where real water exceeded the worst
   case). (c) is reported, no pass line. A pass is not a validation of house-level depth; NHC itself says
   community-scale, so a report would say "worst case for a Category N storm" with that limit.
5. **Cost.** CPU minutes; one 1.6 GB public download (done). No GPU.

**Amendment A1 (12 Dec, before any result was seen; the first run stopped with no mark inside the Cat-5 grid):**
NHC's Cat-5 grid ends at 36.76 N (no Cat-5 storms are modelled north of North Carolina), and Sandy's marks are all
north of it. "Cat 5" in lines 2-4 becomes "the highest category modelled at the mark" (Cat 4 north of 36.75 N).
Same thresholds. (c) compares Categories 1-4.

## Result (append only, never edit the lines above)
12 Dec 2026, `mom_envelope.py` (with A1) on NHC National Storm Surge Risk Maps v4 (20260617), 236 outdoor Sandy marks
with a surveyed height above ground (CT 113, MA 64, RI 59; no NY or NJ mark carries one). results/mom-envelope.json,
residuals/mom-envelope.csv, chart results/17-surge-mom-envelope.png.

- (a) Inside the worst modelled category (Cat 4 here): 232 of 236 = 98.3 % (prediction >= 90 % HELD).
- (b) Sandy's depth <= the worst-case bin top at 232 of 232 inside = 100 % (prediction >= 95 % HELD). Under Cat 3:
  100 %; Cat 2: 98.3 %; Cat 1: 94.4 % (prediction for Cat 3 >= 80 % HELD).
- (c) Median MOM minus Sandy: Cat 1 +3.9 ft, Cat 2 +7.7, Cat 3 +12.0, Cat 4 +17.5. Best match Cat 1 (prediction
  Cat 2-3 MISSED): at these New England marks Sandy was a below-Cat-1-worst-case event.
- **Verdict: ENVELOPE HOLDS.** No real depth exceeded NHC's worst case anywhere tested.

**What it means.** The NHC maps are a safe, open, nationwide "how deep could a hurricane put water here" layer for
the report, with NHC's own limit (community scale, not parcel). They are generous: even Cat 1 sits ~4 ft above what
Sandy did at these marks, so they say "could", not "will". This is an easy test (an envelope, on a moderate storm,
New England only). Harder next step: Michael's TEST marks against Cat 5 at a real Cat-5 landfall (needs the marks'
height above ground, one more STN fetch of TEST rows only).
