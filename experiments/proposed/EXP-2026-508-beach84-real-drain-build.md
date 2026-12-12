# EXP-2026-508: Beach 84 St box: does the real drain network give the tide a path to the sensor?  (short proposal, T0)

Model / component: FloodSim drainage build (real NYC drains, shoreOutfalls, shoreLow, shore grate guard)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: the beach84 probe build (synthetic drains, 11 Dec)   Candidate: CR settings at beach84 (+ Core's stageNet once merged)   Flood type: compound

1. **Question.** H3 ("real drains bring the tide up") is unresolved at Hamilton: the model floods 102nd St at the storm tide, where the sensor logged nothing. Beach 84 St (FASTLOOP A4) is a pocket behind a crest that floods only up a drain (16.7 in on 29 Sep 2023). Does the real-drain build there give the bay a pipe path to the pocket, and the synthetic build not? If the real build has no tide-feeling outfall connected to the pocket's grates, H3 cannot be tested at beach84 and the box is dropped for this question.
2. **Prediction.** Synthetic build: the pocket's inlets drain to off-site free outlets (as at Hamilton), no tide path. Real build (CR settings, shoreLow -0.5): >= 1 pocket grate connects through pipes to a shore outfall with tide stage; the land route from the bay to the sensor has a sill above the 29 Sep peak (a crest), so the only path at the peak is the pipe.
3. **Test.** T0 static, CPU, DEV, on THE-COW: build the beach84 box twice from one cache (CI-equivalent settings; then + real NYC basins/outfalls + shoreOutfalls + shoreLow -0.5), no solver. Report per build: grates within 50 m of the sensor and each one's outlet (type, invert, tide stage or not); the lowest land sill between open water and the sensor cell (vs the 29 Sep edge peak at the box's gauge); the CR gate items (no grate/node on the grown mask; grates > 0.5 m below their node; tide-blind outfalls' share of grates); the sensor's FloodNet lowest_point_height_delta and tidal's position flag.
4. **Pass line.** beach84 is "fit to test H3" if (a) the real build passes all CR gate items, (b) >= 1 grate within 50 m of the sensor drains to a tide-feeling outfall, and (c) the land sill is above the edge peak. If (b) fails in the real build, drop beach84 for H3. If (c) fails, it tests land + drain together (still usable, weaker).
5. **Cost.** CPU ~15 min, no solver, no GPU. Cheaper: none (needs a build).

## Result (append only, never edit the lines above)
