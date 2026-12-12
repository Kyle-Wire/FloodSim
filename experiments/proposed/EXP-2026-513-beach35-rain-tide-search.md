# EXP-2026-513: Beach 35 St / Beach Channel Dr: is there a logged flood with real rain near high water?  (short proposal, T0)

Model / component: inputs only (FloodNet events, Inwood tide, MRMS gauge-corrected rain, JFK)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV

1. **Question.** EXP-512 closed because both picked tides were dry. Has the Beach 35 St/Beach Channel Dr sensor logged any flood with ≥ 5 mm of rain within ±6 h of the Inwood high water? Without one, Beach 35 can test tide-through-drains (tidal's 305) but not rain + tide.
2. **Prediction.** Few: most of this sensor's floods are sunny-day tides. I expect 1-4 events with ≥ 5 mm, mostly nor'easters or autumn storms, and most with rain peaks away from high water.
3. **Test.** CPU, THE-COW: list every logged flood at this sensor (kb2e-tjy3 events, install to now). For each, give the Inwood high water (time, level), MRMS gauge-corrected rain at the sensor for ±6 h and for the A5.2 window (−12/+6 h), the peak rain hour vs high water, JFK as a cross-check, and the logged peak depth and onset. Rank the events by ±6 h rain.
4. **Pass line.** An event is usable for a rain + tide run if MRMS ±6 h ≥ 5 mm, the Inwood peak ≥ the 1.297 m onset, the sensor was live (no gap over 30 min in the window), and the event isn't already spent in a tidal or compound score. If one or more qualify, the first-ranked one goes into a new T3 proposal with tidal's tide-only twin on the same window. If none qualify, Beach 35 is tide-only for H3 and the second compound box search moves on.
5. **Cost.** CPU ~20-30 min, no GPU.

## Result (append only, never edit the lines above)
