# EXP-2026-700: why RT-3 03080000's dry run is never filed  (short proposal, T0-T2)

Model / component: FloodSim / steady-flow test gauge watch, rating run queues   Owner (thread): Core ("Fix shared FloodSim solver faults")   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate branch: claude/core-gauge-watch-12120131   Flood type: Core (reported by River, EXP-2026-107)

1. **Question.** River's P2 dry run of 03080000 (4 m) "ends after step 1 at model 20.25 h" with summary.json finished
   but no gauge_cells.json, twice. Is this an early end of the step plan (H1: `stepWindows` / `steadyEntryAt`), a fault
   in the gauge-cell writer (H2), or a run that finished normally whose gauge had no watch (H3)?
2. **Prediction (written before any probe).** H3. The runner's "model time" counts from the end of the fill, and the
   three steps are 3 × 405 min = 20.25 h, so 20.25 h is the planned end, not step 1 (the note added the 13.5 h fill to
   one 405 min hold and got the same number by chance; rt3/p1.json totalH 33.8 = 13.5 + 20.25). runFiles writes
   gauge_cells.json only when a gauge has readings, and gaugeWatchAt drops a gauge whose own cell is a wall, outside the
   area polygon or off the grid with no message. Expected for 03080000: its gauge cell at 4 m is a wall (a gauge house
   or bridge building over half the 4 m cell) or outside the ring. H1 dies if the step clock is right; H2 dies if the
   writer's only condition is the watch.
3. **Test.** T0: read the code path (steady.js step clock, map.js gaugeWatchAt / runFiles / save) and the river log
   (rerun-run-dry.log). T2: `node benchmarks/cycles/c3/exp700/gauge-cell-probe.mjs "RT-3 03080000 A dry"` on THE-COW
   (opens the project, no solver step, prints the reason and the nearest open cell's distance, no level), with
   10140700 (filed) as the control. DEV only; no water level is read.
4. **Pass line.** H3 confirmed if the probe gives a non-null reason for 03080000 and null for 10140700. Otherwise H3 is
   dropped and H1/H2 are probed next (a CPU replay of the step clock).
5. **Cost.** T0 done in the cloud (0 GPU). Probe: one project open, ~2-5 min, no solver; GPU use is the build only.

Fix (behind a switch, off = bit-identical outputs): `steadyTest.gaugeSnap` (m) reads an unwatchable gauge from the
nearest open cell inside the area; the app logs the unwatched gauge at run start (log text only); the three rating
run queues skip a run saved without gauge_cells.json after 60 s instead of waiting forever. River's
rt3/run-dry.mjs needs the same 3 lines on its own branch.

## Result (append only, never edit the lines above)
**12 Dec 2026 03:07Z, river thread on THE-COW (probe at 41d0908, no solver, no level read).**
- RT-3 03080000 A dry: cell 4 m, k 135231, "its cell is a wall (over half building at this cell size)", nearest open
  cell 5.66 m away, inside the area. Control RT-3 10140700 A dry: watched (why null).
- **H3 confirmed, pass line met.** The run finished all three steps; the gauge's own 4 m cell is a building wall, so it
  got no watch and no gauge_cells.json. Fix as built (warning, `steadyTest.gaugeSnap` off, queues skip) stands.
  River's rt3/run-dry.mjs carries the skip (cvmrwg c7f4c7c); EXP-107 stays on champion code without gaugeSnap.
