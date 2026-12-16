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

## Result (16 Dec 2026 ~02:15Z, THE-COW via Remote Control, CPU, network reads only; append only)
**UNEXPLAINED.** No source I could reach dates a datum, sensor, orifice, site, method or processing change at 01311875
between 1 Aug and 30 Nov 2023, and Inwood 01311850 has none either. The span is approved at both gauges, so this is not
PROVISIONAL. Prediction: the 30 % branch came true, not the 60 % one.

| Record (both gauges) | 01311875 Rockaway Inlet | 01311850 Inwood (control) |
|---|---|---|
| Monitoring location (ogcapi) | datum NAVD88, altitude 0.0, levelled (L), +-0.01; no dated field | same; no dated field |
| IV water level 62620 / 62619 | one method each, 2007-10-01 to now (NWIS ts 238985 / 167863) | one method each (238983 / 106628) |
| Approval 1 Aug-30 Nov 2023 | "A" (approved) at all 28,584 values, no qualifiers | "A" at all 29,279 values |
| NAVD88 minus NGVD29 | -1.1 ft at every paired value (no datum shift) | -1.1 ft at every value |
| time-series-revisions | 0 notes | 0 notes |
| Field measurements (public) | 378, none in 2023 (level series ends 2021-03-17) | 6, none in 2023 |
| Missing 6-min values | 668 single gaps (12-30 min), 20-55 a week, even through the span (week of 2 Oct: 42); none > 1 h | one 12-min gap (15 Nov) |

- Not reachable: waterdata.usgs.gov (NWIS inventory / station description with REMARKS, GAGE and datum notes; the WDFN
  site page) answers HTTP 403 from CloudFront to this machine, with or without a browser user agent. The wdr.water.usgs.gov
  water-year reports for WY2023 and WY2024 are 404. So the written station manuscript was NOT read: the verdict rests on
  the machine records above. A gauge note that exists only in the manuscript would not show here.
- Sources: api.waterdata.usgs.gov/ogcapi/v1 collections monitoring-locations, time-series-metadata, continuous
  (approval_status, qualifier), time-series-revisions, field-measurements(-metadata), combined-metadata;
  nwis.waterservices.usgs.gov/nwis/iv (method and qualifier blocks); waterservices.usgs.gov/nwis/site (expanded,
  seriesCatalogOutput). Read 16 Dec 2026 02:07-02:15Z. Saved: benchmarks/tidal/c3/exp309/ (summary JSON, approval
  table, source records); all raw pages incl. values (44 MB) on THE-COW at sparc-scratch/tidal-c3/exp309/raw.
- No street or FloodNet value was read. No message was sent to USGS.
- Decision by the pass line: FASTLOOP A8's both-ways reporting stays for replays with 01311875 after 2 Oct 2023; A9 is not
  triggered. Kyle may send USGS NY Water Science Center the question (step on 2 Oct 2023 vs The Battery and Inwood) if he
  wants; a person with a normal browser could also open the station page and read its REMARKS, which this machine cannot.
- Learned: the USGS machine records show no change; the step is either real or recorded only in the manuscript. Confidence
  in "no machine-recorded change": 90; in "no change at all": 55 (the manuscript is unread).
