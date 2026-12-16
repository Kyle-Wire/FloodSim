# EXP-2026-213: did Wallabout's sewer overflow on 30 Oct 2025, and when? (short proposal, T0, data only)

Model / component: downstream sewer state (H4-offbox), street ponding   Owner (thread): Explain the Wallabout street flooding (pluvial cycle 4)   Date: 16 Dec 2026   Status: Proposed
Champion commit: main 226a38b   Candidate: none (no model change)   Flood type: Street ponding   Region: new-york-city-ny (northeast-1)

1. **Question.** EXP-211 left one explanation standing for Wallabout (sensor 18.1 in, model 0 with real drains): a combined
   sewer that is full near street level (~0.9 m above the dip) and fills within minutes of the 15.0-15.4 h rain burst
   (after 04:04Z, 30 Oct 2025). Is there an open, commercial-use measurement of that sewer's state that night (CSO
   outfall or regulator overflow, its start time, or a treatment-plant wet-weather bypass), and does it agree?
   Kills "full sewer within minutes" if a measured record exists and shows no overflow at the outfall Wallabout drains to,
   or an overflow that starts > 45 min after the sensor's 15.01 h onset.
2. **Prediction (written before any record is read).** (a) Wallabout St/Throop Ave drains through a regulator to a CSO
   outfall on Wallabout Channel / the East River, in the Newtown Creek plant's drainage area (60 %; Red Hook 25 %,
   other 15 %). (b) NYC does not publish per-outfall MEASURED overflow times as open data; what exists is notification
   (rainfall- or model-based) and annual modelled volumes, so the record most likely cannot give a measured start time
   (70 %). (c) If a timed event exists for that outfall it says "overflow" that night (90 %, it was a ~2 in storm) and its
   start is within 45 min of 15.01 h (55 %).
3. **Test.** T0, cloud plus web reading. Steps: find the outfall and regulator Wallabout drains to (NYC Open Data Citywide
   Outfalls 8rjn-kpsh, DEP drainage-area maps, LTCP documents); search for an event record for 30 Oct 2025 (NYC Open
   Data, NYS DEC Sewage Pollution Right to Know, DEP CSO notifications, EPA ECHO DMRs); record source, licence, what was
   measured vs modelled, and the time. DEV only (the October storm is a DEV storm). No model run.
4. **Pass line.** "Supports" = a measured or operator-reported overflow at Wallabout's outfall that night starting within
   45 min of 15.01 h. "Against" = measured no-overflow, or start > 45 min late. "No verdict" = no open measured record
   (then H4-offbox stays unexplained, and the next step is a sewer-free cause, not more trunk runs).
5. **Cost.** Under 1 h of reading, 0 GPU, 0 CPU runs. Standing approval (T0, CPU, DEV).

## Result (append only, never edit the lines above)

### A1 (16 Dec 2026, ~17:05Z, before the tide is read; CSO search done, see Step 1 below once written)
Add one measured boundary to the same T0: the water level the Wallabout outfall discharges into. NOAA The Battery
(8518750, 6-min verified, NAVD88) on 30 Oct 2025 18:30-20:30Z (sensor onset 15.01 h after 04:04Z = 19:05Z). The model
needs ~4.0 m NAVD88 near the box edge (dip low 3.116 m + ~0.88 m). Prediction: harbor level stays below 1.0 m NAVD88
(85 %), so the receiving water cannot set that head directly; at most a shut tide gate cuts the outfall's capacity.
Pass line: "tide-set head possible" only if the Battery level is >= 3.5 m NAVD88 (it will not be unless records are wrong).

### Step 1, CSO record (16 Dec 2026 ~17:00Z, cloud + web)
- Outfall: Wallabout St/Throop Ave is in the Newtown Creek plant's drainage area. Nearest CSO outfalls (NYC Open Data
  Citywide Outfalls 8rjn-kpsh, opened 16 Dec): NCB-015 Johnson Ave (Reg B-1) to English Kills 1.54 km; NCB-014 Kent Ave
  (Reg B-4), double 13'6" x 11'6", to Wallabout Channel 1.92 km; NCB-082 S 8th St (Reg B-6) to Wallabout Channel 2.09 km.
  Which regulator takes the dip is not in open data (no open sewer map); NCB-014 is the likely one (prediction (a) holds
  for the plant, the outfall is not confirmed).
- Event record: none open with measured times. NYC Open Data search (overflow, CSO, regulator, discharge, wastewater)
  finds outfall locations only; "9pyh-i7a4" does not exist (my cycle-3 note was wrong). NYS DEC's 2025 CSO annual report
  (dec.ny.gov cso2025annual.pdf, opened 16 Dec) says most CSO outfalls have no real-time monitoring, NYC's volumes are
  "Modeled/Metered", and "The exact number of CSO events across NYC is unknown". DEP's 2026 Q2 CSO quarterly report gives no
  per-outfall events. Prediction (b) holds.
- **Verdict: NO VERDICT** on "full sewer within minutes" from a CSO record (pass line 4).

### A1 result, harbor level (NOAA 8518750, verified 6-min, NAVD88, read 16 Dec ~17:10Z)
Observed 0.75 m at 16:00Z rising to a peak of **1.49 m at 19:06Z**, the minute after the sensor's onset (19:05Z); predicted
tide 0.55 m at 19:00Z, so the surge was ~0.94 m. On station datum 3.34 m: above NOS minor (3.105) and NWS minor (3.197)
flood levels, below NOS moderate (3.389). Prediction (< 1.0 m) **FAILED**; pass line: 1.49 < 3.5 m, so the harbor cannot set
the ~4.0 m head at the box edge by itself. What it can do: shut every tide-gated outfall at the minute of the rain burst,
so the trunk must carry the storm with ~1.5 m tailwater instead of ~0.5 m. Needed loss from outfall to box edge ~2.5 m over
~2 km of surcharged trunk (slope ~0.0013): physically possible, not shown. Linden (control, sensor 0) discharges to a
non-tidal pond (A6.5), so a tide-gate cause would not touch it: consistent, not a test.
New lead (not yet through the gate): a minor coastal flood coincident with the rain burst. Next: EXP-2026-214.
