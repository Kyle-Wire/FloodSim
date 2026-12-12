# EXP-2026-411: Regional surge solver: analytical checks before any storm  (short proposal, T1)

Model / component: regional storm-surge solve (new, `src/regional-surge.js`)   Owner (thread): Run storm surge with our own model   Date: 12 Dec 2026   Status: Proposed
Champion commit: main ea6fae7   Candidate branch/commit: claude/project-thread-216y9a   Flood type (FloodSim only): storm surge

1. **Question.** Kyle (12 Dec): "i'd rather our model be able to run for storm surge ... I don't want to default to
   just reported levels." Last cycle showed the 1 m box carries an edge level inland to 1-3 in, but every open edge
   source read Michael 16-39 in low. The new piece is our own coarse regional solve (depth-averaged shallow water on a
   ~1 km lat/lon grid over the shelf, driven by a parametric hurricane's wind and pressure) whose peak sets the box
   edge. Before it meets a storm: does the solver get textbook answers right? Kills the solver (not the idea) if not.
2. **Prediction.** All four cases within 2 % of the exact answer; lake at rest moves < 1 mm.
3. **Test.** T1, CPU, `node tests/run-regional-surge-tests.mjs`:
   (a) lake at rest with dry land and a step bed (no forcing): max |eta| < 1 mm after 24 h;
   (b) steady wind setup in a closed flat basin (depth h, length L, stress tau): end-to-end rise = tau L/(rho g h);
   (c) inverse barometer: a steady 50 hPa low over a deep closed basin raises the centre by dP/(rho g) relative to
       the edge;
   (d) mass: volume change in a closed basin = 0 to 1e-9 relative.
4. **Pass line.** (a) < 1 mm; (b), (c) within 2 %; (d) < 1e-9. Any fail: fix the solver before EXP-412 runs.
5. **Cost.** CPU seconds. No GPU, no data.

## Result (append only, never edit the lines above)
12 Dec 2026, `node tests/run-regional-surge-tests.mjs` (commit after 9112b89): (a) lake at rest 0 mm; (b) wind setup
0.0984 vs exact 0.0985 m; (c) inverse barometer 0.4973 vs 0.4973 m (after the test's impulsive start was replaced by a
2-day ramp: the first form left a free seiche in a near-frictionless 4 km basin, 0.577 m; no solver change);
(d) volume change 1.2e-15 with 56 land cells wetting and drying; vortex helpers pass. **PASS.** Later speed change
(h^(7/3) as h*h*cbrt(h)) reran all checks: pass.
