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
