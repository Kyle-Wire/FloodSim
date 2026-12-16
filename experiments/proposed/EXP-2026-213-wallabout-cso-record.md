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
