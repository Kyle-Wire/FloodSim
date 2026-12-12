# Surge pin for Michael 2018 (12 Dec 2026, before any Michael level is read)

STORM2-PLAN.md: "pin: one FloodSim commit, one builder, one scorer. No change after the first Michael elevation is
read." This file is that pin. The pinned commit is the one that adds this file (see `git log -1 -- PIN-MICHAEL.md`).

- **Split** (EXP-2026-406, done): data/michael-marks-loc.json, 480 marks, TEST 202 / SEALED 278 by 3 x 4 km cell.
  SEALED stays unread; every fetch cuts SEALED rows to their id while parsing.
- **Step 1, CPU data check** (EXP-2026-407): `fetch-michael-test.py` (THE-COW), `fetch-michael-gauges.py` (cloud),
  then `data-check-michael.py` once. Formulas, the sensor flag and the pass line are in that script's docstring.
- **Step 2, model** (only if step 1 is clean; GPU on a Kyle card): `node benchmarks/surge/build.mjs --storm michael
  --variant G|S` on the 3 picked boxes of sites-michael.json. G = gauge edge (as a report would run it), S = + sensor
  lift. Both: wlGuard, replayInflow recorded, stageHead. Solver and app = this commit.
- **Scorer for step 2**: `score.mjs` classes as frozen on 11 Dec (deck / cannot-be-wet / wet-able; dry wet-able marks
  scored at lidar ground and flagged). Allowed after the read: only the mechanical change that lets it read Michael
  project and mark files (paths, storm name), no rule, threshold or class change. Any such change is listed here.
- **Pass lines** (STORM2-PLAN.md, 10 Dec): sensor edge beats the gauge by >= 2 in (step 1, non-wave marks); model on
  sensor edge: median miss <= 12 in, lean within 8 in, no more than 2 in worse than the sensor peak alone at the
  same marks (non-wave). Gauge-edge model: reported, no pass line. Wave-flagged marks scored apart.
- **Known thinness** (written now): only 2 non-wave boxes (sound, river; 10 marks) can carry the step 2 line; all
  picked boxes share one gauge (Apalachicola 8728690, 38-89 km). Step 1 over all scorable TEST marks is the stronger test.

## Changes after the pin (mechanical only)
- 12 Dec, after the first TEST fetch (no value looked at): STN peak summaries carry the datum as `vdatum` (an id into
  /verticaldatums/, `abbreviation`), not `vdatum_id`, so every sensor datum came back empty and step 1 had 0 usable
  sensors. Fixed the two field names in fetch-michael-test.py and kept `time_zone` (peak times may be local);
  the sensor fetch is rerun. Found from the schema keys only; no peak, stage or mark value was printed.
- 12 Dec: STN sends peak_stage as text; data-check-michael.py casts it to a number on load (the crash showed only the type).
