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

### Result (12 Dec 2026 ~18:55Z, THE-COW via RC, CPU; sparc-scratch\compound-probe\exp517\ exp517.json, outfalls.json, verifier.md, CHOICES.md, exp517-chart.png; fresh verifier with no logged depths redid both parts, 93 % confident)

**(a) MET, (b) NOT MET: by the line, the T3 at Beach 35 waits for the shared outfall-join fix. No workaround here.**

(a) Added depth by local tide shift vs Inwood:
| shift | ×1 (≥ 1.0) | ×2 (≥ 0.7) | worst continuity |
|---|---|---|---|
| −20 min | 3.09 in | 1.54 in | −0.71 % |
| −10 | 3.54 | 2.49 | −0.77 % |
| 0 (516) | 3.08 | 2.18 | −0.83 % |
| +10 | 2.45 | 1.43 | −0.81 % |
×2 falls below 0.7 in beyond ~28 min early or ~16 min late. The −20 min case was predicted marginal and passed easily.

(b) City outfalls vs the model's O341X (1.2 m pipe):
| outfall | nearest street node | flow area vs O341X |
|---|---|---|
| ROC-651 (MS4, double 12'9" × 6') | 68.9 m | 12.6× (limit 4) |
| ROC-670 (9' × 4') | 69.5 m | 3.0× |
| ROC-638 (54") | 92.5 m | 1.3× |
J225 reaches ROC-651 via J240, J330, J331 at any join reach ≥ ~70 m (today 50 m). The verifier puts ROC-651 at ~70 % as the real outlet (by position; the city data doesn't say which streets drain to it). The invert half can't be tested: the city data has no inverts, and O341X's −3.35 m sits 2.7 m below its exit ground, which isn't realistic (raising it didn't change the unshifted peaks).

Outside the line (verifier, not a result): with ROC-651 joined at an assumed floor, rain adds 2.2-2.9 in (×1) and 1.4-2.2 in (×2), so the street pipes are the bottleneck, not the outlet. Tide gates are the bigger unknown: with gates on every outfall the tide-only street stays dry, yet the sensor logs dry-weather tide floods, so at least one path is open in reality.

For the shared outfall-join fix (Core / ponding): (1) a longer reach alone isn't enough, because the builder would still size its own ~1.05 m pipe; it needs the city's outfall size and an invert (as-builts or survey). (2) Skip abandoned outfalls: ROC-640X (ABND) is nearer (62 m), and the current code would take its location first. (3) This line's (b) needs an invert, which open data lacks. How to handle that is a decision for the fix's own experiment.
