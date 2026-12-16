# EXP-2026-313: Rockaway Inlet station manuscript (USGS 01311875) read in a browser  (short proposal, T0)

Model / component: tidal edge input (USGS 01311875 Rockaway Inlet)   Owner: tidal cycle 4   Date: 16 Dec 2026   Status: Proposed
Champion: Inwood edge for Beach 35 (unaffected); Rockaway Inlet edge for west Jamaica Bay (EXP-301)   Flood type: Tidal   Region: new-york-city-ny   Bucket: DEV (metadata only)

1. **Question.** EXP-307 found a +0.040 m high-water step at 01311875 against the Battery on 2 Oct 2023; EXP-309's machine
   records show no datum, method or approval change (UNEXPLAINED); the station page (REMARKS/GAGE text) was 403 from the
   cloud and THE-COW's shell. Does the station manuscript or page name a gauge move, sensor swap, datum or reference-mark
   change, or a dredging/inlet change near 2 Oct 2023? Kills "unexplained" either way (artefact or real bay change).
2. **Prediction.** 55 % the page names nothing for that date (stays unexplained); 30 % it names an equipment or orifice
   move in autumn 2023 (artefact: then FASTLOOP A8's flag becomes a correction of -0.040 m after 2 Oct 2023, as its own
   amendment); 15 % something else (datum note, nearby works).
3. **Test.** T0: open https://waterdata.usgs.gov/monitoring-location/01311875/ (and the station's "Site information"/
   "Notes" text) in the built-in browser on Kyle's computer; read only; record what it says with the page date.
4. **Pass line.** Answered if the page text loads and is quoted (under 15 words) with its date; a named change within
   +-30 days of 2 Oct 2023 = artefact; none = stays UNEXPLAINED and A8 both-ways reporting stays. Not loadable = no verdict.
5. **Cost.** Minutes, 0 GPU h, no data download.

## Result (append only, never edit the lines above)
16 Dec 2026 ~17:05Z, read in the built-in browser on Kyle's computer (waterdata.usgs.gov monitoring-location page,
"Location details and information" > "Location manuscript information"; map data note dated 4 Sep 2026).
- GAGE: water-stage recorder at the MTA Marine Parkway (Gil Hodges) bridge. REMARKS: pressure transducer Oct 2002 to
  Mar 2019; from March 2019 a radar sensor, "not corrected for changes in water density"; gaps filled with estimated
  data from 01311850 (Inwood). No entry names a move, sensor swap, datum or reference-mark change in 2023.
- **Verdict against line 4: answered, no named change within +-30 days of 2 Oct 2023: stays UNEXPLAINED** (the 55 %
  branch). FASTLOOP A8 both-ways reporting stays; no correction.
- Leads left (not tested, not cited): the radar hangs from a bridge, so a change in the radar's mount height (bridge
  work) would step the record without any note in the manuscript; checking that needs USGS's level notes (by request)
  or an independent gauge in the inlet (NOAA's in-bay stations are historic only: 8517137, 8517201, 8517756, checked
  in mdapi). Estimated (Inwood-filled) gaps would carry an "e" code, and EXP-309 found none in Aug-Nov 2023.
- Next: stop spending on this step; Rockaway-edge replays after 2 Oct 2023 keep the A8 flag.
