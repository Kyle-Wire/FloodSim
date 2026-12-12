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
