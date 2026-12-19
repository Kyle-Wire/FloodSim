# FloodSim/EXP-2026-152: measured channel mask gets channel roughness (T1 CPU forecast + opt-in app switch; GPU later on a card)
Proposed 19 Dec 2026 after EXP-2026-150/151 (Pennypack water ~4x too slow, drag spread along the creek) and Kyle's read
(19:48Z via the coordinator): "we are marking some areas as forest when it should be the river. So we need to find a way to
set the boundaries and width of rivers." Channel masks come from the visual review thread (FloodSim PR 134,
benchmarks/review/channel-masks/out/, USGS 3DEP lidar, public domain): median width vs USGS hand-measured Pennypack 25 vs 25 m,
Red Clay 17 vs 23, Manasquan 25 vs 27.5, Sicklerville 7 m fallback strip (lidar sees swamp). Share of real-channel cells at
n >= 0.10 in the model: Penn 88 %, Red Clay 61 %, Manasquan 80 %, Sicklerville 98 %.
1. **Switch (opt-in, unset = bit-identical).** steadyTest.channelN 'mask' with steadyTest.channelMask = a GeoJSON
   (Multi)Polygon in lon/lat: the cells inside it (even-odd per polygon, holes cut) become the channel footprint that G3
   already uses (n = min(land-cover n, channelNValue ?? 0.035)) and that openDecks reads. No carve, no other change.
2. **Forecast (T1, CPU, before any GPU).** EXP-151's 1D method scaled to each run's own 2D profile, n inside the mask at
   0.035 (and 0.045 as the sensitivity), at the top and lowest scored steps, per gauge. Written prediction: Pennypack lowers
   0.5-0.8 m (EXP-151 cap estimate 0.55-0.60); Manasquan lowers 0.2-0.5 m (same n), so it may end below its band;
   Red Clay 0.1-0.3; Sicklerville <= 0.15 (narrow strip, small share of the flow area).
3. **GPU pass line (for a later DEV card; same as EXP-146's):** Pennypack median e down >= 0.5 m AND no site's median e
   below -0.3 m. If the forecast puts Manasquan below -0.3 m at 0.035, the card says so and offers 0.045.
4. **Cost.** CPU < 1 h for code + forecast. GPU: Pennypack + Manasquan DEV reruns from same-build timings (Pennypack g100
   2,876 s, run -0027), stated on the card; Kyle's call (GPU over 2 h and the pin-exit hold).
