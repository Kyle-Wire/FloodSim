# EXP-2026-514: Beach 35 St: how much depth can rain add at the sensor on 30 Oct 2025? (physics forecast, written before use)  (short proposal, T1)

Model / component: inputs + static volume budget (no solver)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV

Context: EXP-513 found 30 Oct 2025 (46 mm in ±6 h, 29.5 mm in the hour before an Inwood 1.591 m high water). A post-hoc look at the dry floods hints rain added < 1 in. That hint came after seeing the data, so it cannot decide anything. This test settles it from physics the logged depths don't enter.

1. **Question.** On 30 Oct 2025, how much water depth can rain add at the Beach 35 St sensor on top of the tide, given the ground and the real drains?
2. **Prediction.** Under 1 in. The sensor's low area is tide-filled at 1.591 m, so rain on its catchment spreads over a large wet area, and the real grates (J225 and neighbours) carry part of it.
3. **Test.** CPU, THE-COW, edgemere CR build, no solver. (i) Using lidar, find the area under the Inwood peak (1.591 m) that connects to the sensor cell, and its contributing catchment up to the land divide. (ii) Rain volume = MRMS hourly × catchment for the 3 h before HW, with no infiltration (upper bound) and with the build's infiltration tables (central). (iii) Subtract the static inlet capacity of the grates in the catchment (HEC-22 at 50 % open, same method as EXP-507) over the same 3 h, floored at 0. (iv) Added depth = remaining volume ÷ connected wet area at the peak, in inches. The logged depths are NOT read.
4. **Pass line (decision, fixed now).** If the upper-bound added depth is < 1.0 in, rain cannot add a measurable amount here (the sensor's dry-flood scatter is ~0.5 in, and an in-model I = C − T under 1 in is untestable). Beach 35 then stays tide-only for H3, and the second compound box moves on. If the central added depth is ≥ 1.0 in, write a T3 for 30 Oct 2025 (rain + tide, tidal's tide-only twin on the same window), after EXP-2026-304 is scored and with full-window uptime confirmed. Results between the two are reported as undecided, with no T3.
5. **Cost.** CPU ~20 min, no GPU.

## A1 (12 Dec 2026 17:46Z, tidal): uptime item
The FloodNet raw feed is not used (licence unknown; open commercial-use data only). For 30 Oct 2025 the logged 10.67 in flood shows the sensor was live through the peak, and no verdict rests on a dry reading, so EXP-513's sensor-live item counts as met for this event. If a later test scores dry tides at Beach 35, it uses the open-data proxy instead: logged floods on neighbouring tides that week, with gaps called "unknown", never "dry".

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~18:00Z, THE-COW via RC, CPU, no solver; sparc-scratch\compound-probe\exp514\ exp514.json, exp514-map.png; no independent review)

**By the written line: upper bound 0.0 in < 1.0, which reads "tide-only". Recorded as INVALID TEST (method fault in my proposal), not as a verdict. The second box does not move on this result.**

| Input (30 Oct 2025, 3 h to 20:00Z, tide 1.591 m) | Value |
|---|---|
| low ground joined to the sensor at 1.591 m | 21,231 m² (no land path to the bay at this level) |
| catchment incl. the low ground | 115,912 m², all inside the box |
| MRMS rain | 2.7 + 5.3 + 29.9 = 37.8 mm |
| rain volume | 4,377 m³ (no infiltration); 4,261 m³ (build table); Green-Ampt would take 735 m³ instead of 116 |
| grates | 88 in the catchment, 56 in the low ground |
| static inlet capacity (HEC-22, 50 % open) | 8.3 m³/s = 90,008 m³ over 3 h |

| Added depth at the sensor | no infiltration | build infiltration |
|---|---|---|
| written method | 0.0 in | 0.0 in |
| same, grates taking nothing | 8.1 in | 7.9 in |

Why the written method is invalid: step (iii) credits the grate openings, not the pipes behind them. That's 20× the rain. At high water the outfalls sit at the street's own 1.591 m level, so there is no head to drive water out until the street rises. A steady-flow check of the wettest hour (0.96 m³/s) through the two open outfalls needs ~3.4 in of extra level, which ignores street storage and probably runs high. From above, at ~2.4 in over the tide (1.651 m) water spills away over land. So the static answer lies between 0 and ~2.4 in, which straddles the 1 in line. Both the 0 and the 8 in are outside physical reach. The mistake was mine, in the proposal design (inlet capacity used where pipe capacity under a tide tailwater was needed).

Notes: the script did not read logged depths, but the session running it already knew the 30 Oct peak from EXP-513, so a fresh checker who hasn't seen it should verify any follow-up. The rebuild without a solver (for infiltration layers) gave ground and drains identical to EXP-509; the temporary patch was reverted. Next: EXP-2026-515, the saved SWMM network alone with the tide curve, this rain and the low ground as storage, run with and without rain, line fixed first.
