# EXP-2026-517: Beach 35 St: does EXP-516 survive the local tide timing, and what are the real outfalls?  (short proposal, T0 + T2)

Model / component: inputs (NOAA tide predictions, NYC outfall map) + SWMM network alone (EXP-516 setup)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Flood type: compound (H3 second box)   Bucket: DEV

Context: EXP-516 passed, but its verifier showed it fails if the local tide runs ~30 min later than Inwood. It never tested an EARLIER tide, which a falling tide under the rain burst could also break. Desk facts gathered in the cloud before writing this line (open data only):
- Gauges: Inwood 01311850 (NWPS IWDN6) at 40.6172, −73.7583, ~2.4 km NNE of the sensor (40.5966, −73.7678) at the head of the bay. The sensor's shore is Grass Hassock Channel.
- NOAA predicted high waters on 30 Oct 2025 (evening tide): Motts Basin 8516925 at 19:28Z (subordinate, Sandy Hook +39 min), JFK 8516999 at 19:14Z (+25), Beach Channel bridge 8517137 at 19:06Z, East Rockaway Inlet 8516881 at 18:51Z. Grass Hassock Channel lies between Motts Basin and the Beach Channel bridge, so the local high water is probably 0-20 min EARLIER than at the head of the bay. That is inferred, not measured.
- City outfalls (8rjn-kpsh) within 700 m: ROC-651 (MS4, double 12'9" × 6' box, Grass Hassock Channel) at 153 m from the sensor; ROC-640X (abandoned) 146 m; ROC-670 (MS4, 9' × 4') 225 m; ROC-638 (MS4, 54") 330 m; ROC-694, ROC-637 further. The dataset has NO tide-gate field, so gates can't be read from it. The model drains the sensor through O341X, an app-placed outfall, while the city's large ROC-651 trunk isn't joined (EXP-509 caution).

1. **Question.** (a) Does EXP-516's pass hold with the local tide 10-20 min earlier (and 10 min later) than Inwood? (b) Which real outfall serves the sensor's streets, and is the model's O341X a fair stand-in for it?
2. **Prediction.** (a) Holds at −10 and +10 min (×1 ≥ 1.0), and is marginal at −20. (b) ROC-651 is the real outlet for Beach Channel Dr near Beach 35 St. In the model the nearest street node to it lies beyond the 50 m join, so the model's path to the tide is a different, smaller pipe.
3. **Test.** (a) CPU, THE-COW: EXP-516's exact setup and screened tide, shifted −20, −10 and +10 min, pipes ×1 and ×2, with and without rain; continuity reported. (b) T0: in the edgemere CR build, the distance from ROC-651, ROC-670 and ROC-638 to the nearest street node, and whether the J225 path would reach ROC-651 if the join reach were ~160 m (static graph only, no rebuild of the shared builder). No logged depths are read; the verifier must be fresh.
4. **Pass line (fixed now).** The T3 at 30 Oct 2025 may be written only if (a) at both −20 and +10 min, ×1 ≥ 1.0 in and ×2 ≥ 0.7 in, with every |continuity| ≤ 1 %; AND (b) the model's O341X invert and size are within the range of the real outfall that serves the sensor's streets (invert within 0.5 m, flow area within a factor of 4). If (a) fails, rain at Beach 35 is timing-limited: no T3, and the second compound box search moves on. If only (b) fails, the T3 waits for the shared outfall-join fix (Core or ponding, its own experiment) and gets no workaround here.
5. **Cost.** CPU ~30 min, no GPU.

## Result (append only, never edit the lines above)
