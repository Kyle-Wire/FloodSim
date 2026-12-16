# EXP-2026-309: what the USGS site record says about the 2 Oct 2023 step at Rockaway Inlet (01311875)  (short proposal, T0)

Model / component: FloodSim tidal edge input (USGS 01311875)   Owner: "Improve tidal flooding for the Northeast" (cycle 3)   Date: 16 Dec 2026   Status: Proposed
Champion: main (no model change)   Candidate: none (input check)   Flood type: Tidal   Region: new-york-city-ny (capability new-york-city-ny.flood-tidal)   Bucket: DEV (no held-out value read)
Approval: standing approval 12 Dec (T0, CPU, minutes, DEV only), proposal pushed before the record is read.

Follows EXP-307 (no verdict by its rule, by a hair): USGS 01311875 high waters step +0.040 m against The Battery at a
least-squares break on 2 Oct 2023; the Hamilton streets show at most +0.016 m. FASTLOOP A8 flags replays after that date.
The cloud cannot reach waterdata.usgs.gov, so this runs on THE-COW.

1. **Question.** Does USGS record a datum, sensor, orifice, site or method change at 01311875 between 1 Sep and 31 Oct 2023
   (or a revision of the record over that span)? Kills: "the step is a real bay change".
2. **Prediction.** 60 %: a dated change (datum correction, sensor swap or relocation after the 29 Sep 2023 storm) within
   +-10 days of 2 Oct 2023. 30 %: nothing dated, record "approved" through the span (unexplained). 10 %: data still
   provisional or revised there.
3. **Test.** On THE-COW, read and save (archive as SOURCE under the run id): (i) the monitoring-location record from
   api.waterdata.usgs.gov ogcapi (`collections/monitoring-locations/items/USGS-01311875`): datum, vertical datum,
   altitude, method, dates; (ii) the time-series metadata for parameter 62620 (water level NAVD88) and 72279 if present:
   approval status by date; (iii) the NWIS site page / water-year summary notes ("REMARKS", "GAGE", "datum") if
   reachable; (iv) the same for Inwood 01311850 as a control. Print every dated note between 1 Aug and 30 Nov 2023.
   No street or FloodNet value is read.
4. **Pass line (fixed now).** ARTEFACT if any source dates a datum, sensor, orifice, site or processing change at
   01311875 within +-10 days of 2 Oct 2023, AND Inwood has none in that window. Then (amendment A9): the step-removed
   Rockaway series (earlier period as reference, or the later one if the note says the earlier datum was wrong) becomes
   the reading for flagged replays; EXP-308's wind term may be re-proposed on new tides. UNEXPLAINED if no such note:
   A8's both-ways reporting stays, and the step is sent to USGS as a question by Kyle only if he wants (no message is
   sent from here). PROVISIONAL if the span is not approved: A8 stays and the check is repeated after approval.
5. **Cost.** CPU seconds, network reads only. No GPU.
