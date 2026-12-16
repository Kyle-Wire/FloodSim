# EXP-2026-509: Beach Channel Dr / Beach 59th St: does the real drain network give the tide a pipe path to the sensor?  (short proposal, T0)

Model / component: FloodSim drainage build (real NYC drains, shoreOutfalls, shoreLow, shore grate guard)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: tidal's synthetic build of the box holding this sensor (benchmarks/tidal/boxes.json)   Candidate: CR settings there   Flood type: compound (H3 second box)

1. **Question.** Second H3 box (tidal, 12 Dec): this sensor floods ~0.47 m from below (onset 1.23 m, Inwood scale; land path needs 1.70 m on 3DEP 2013), and with synthetic drains its pipe path ended at a gated off-site outlet, so it stayed shut. Does the real-drain build give it an open pipe path to tide-fed water? If not, H3 cannot be tested here.
2. **Prediction.** Real build: a city basin ~4 m from the sensor (desk scan) whose pipe reaches a shore outfall with tide stage (MS4 outfalls 128 m and 199 m away); its grate ground at or below ~1.25 m; land sill >= 1.6 m. Synthetic build: path ends tide-blind or gated (as tidal found).
3. **Test.** T0 static, CPU, DEV, THE-COW: the box from tidal boxes.json holding Beach Chn Dr/Beach 59th St, built twice from one cache (tidal's synthetic settings; CR settings: real NYC basins/outfalls + shoreOutfalls + shoreLow -0.5 + shore grate guard), no solver. Report per build: grates within 50 m and each one's outlet (type, invert, tide stage / gate / tide-blind), grate ground; the land sill from open water to the sensor cell; the CR gate items; FloodNet delta and tidal's position flag. If tidal's backup boxes are cheap to add (Beach 35 St/Beach Channel Dr, Beach Channel Dr/Beach 38th St, edgemere box), report the same for them.
4. **Pass line.** Fit for H3 if (a) the real build passes all CR gate items, (b) >= 1 grate within 50 m drains to a tide-feeling outfall with grate ground below the observed onset + 0.10 m, (c) the land sill is above the onset by >= 0.3 m. Otherwise not fit; report which item failed.
5. **Cost.** CPU ~15-30 min, no solver, no GPU.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~17:25Z, THE-COW via RC, CPU, no solver; files sparc-scratch\compound-probe\exp509\ exp509.json, exp509-map.png; no independent review)

**Verdict: NOT FIT for H3 as built (fails (a) and (b)).** Backup sensors were added as the proposal allowed; neither passes the full written line.

| Real NYC drains | Beach Chn Dr/Beach 59th St | Beach 35 St/Beach Channel Dr | Beach Channel Dr/Beach 38th St |
|---|---|---|---|
| (a) CR gate items | FAIL: 2 of 258 grates 0.52 m below their node (limit 0.5), 396 and 490 m from the sensor | FAIL: 1 of 446 grates 0.61 m below its node, 236 m away | FAIL: same grate, 433 m away |
| (b) grate ≤ 50 m to an open tide-feeling outfall | FAIL: 7 grates, all to flap-gated off-site outlets | PASS: J225, 7 m | PASS: J119, 3 m |
| lowest such grate ground / limit (onset + 0.10) | 1.17 / 1.33 m | 1.14 / 1.40 m | 1.16 / 1.48 m |
| outlet | O27X, -3.98, 565 m of pipe, gated | O341X, -3.35, 253 m, open, tide stage | O343X, -2.35, 323 m, open, tide stage |
| (c) land sill ≥ onset + 0.3 | PASS 1.71 vs 1.23 | PASS 1.65 vs 1.30 | FAIL 1.65 vs 1.38 (0.27) |

No grate or node on the water mask in any box; no grate to a tide-blind outlet. A flap-gated outlet counts as a fail on (b) (the question asks for an open path).

Synthetic drains: Beach 59th one grate ≤ 50 m, also to a flap gate (O19X), as tidal found. Edgemere: grates near both sensors reach an open shore outfall (O165X); at Beach 38th the only grate ≤ 50 m is on 1.50 m ground (limit 1.48).

Why Beach 59th fails: the city maps four outfalls in the box, but the app joins a mapped outfall only to a street node within 50 m; the nearest nodes are 65-121 m away, so none is used and water goes off-site. That is an app limit, not evidence the street lacks a tide path.

Caution on Edgemere: O341X and O343X are outfalls the app placed at the shore; the nearest city-mapped outfalls are 42 m and 75 m away and went unused.

Sensor position (FloodNet lowest-point delta 0.59 / 6.97 / 6.50 in; tidal's rule): -0.01 / +0.10 / -0.06 m against the 0.10 m limit. Beach 35th sits at the limit: tidal to confirm.

Decision: the written line is not changed after the fact. Beach 35th's only failure is one grate 236 m away; whether gate item (a) should be judged only on grates in the sensor's drainage path is a new rule, so it goes into a new proposal written before any run (EXP-2026-511), not into this result. Beach 59th could come back with a longer outfall-join reach (~125 m): shared drainage code, CPU sandbox first, ponding owns drainage settings.
