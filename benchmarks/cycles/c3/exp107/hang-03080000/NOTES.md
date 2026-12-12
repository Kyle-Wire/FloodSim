# 03080000 (Laurel Hill Creek at Ursina, PA): P2 dry run "hang", EXP-2026-107 (no level read)

**Correction (12 Dec ~01:40Z, core thread EXP-2026-700 read the code): not a hang and not an early end.** Model time
restarts after the fill, so 20.25 h is the planned end of step 3: both runs finished. The app wrote no gauge_cells.json
because it drops a steady-test gauge whose 4 m cell is a wall, outside the ring or off the grid, and run-dry.mjs waited
for that file forever. P2 result: fail on RT-3's own rule (no gauge cell read). run-dry.mjs now reports such a run as
"FAILED, saved without gauge_cells.json" after 60 s (no rerun). The "end of step 1" reading below is wrong; kept as written.

Both P2 tries (rt3/run-dry.mjs, --dx 4, app at main c605000) froze at **model 20.3 h**, the end of step 1
(13.5 h fill + 405 min hold = 20.25 h). GPU fell to 1-3 %; the page stayed responsive (DevTools evaluate answered).

| try | build (UTC) | clock froze at | stopped | run folder the app wrote at the freeze |
|---|---|---|---|---|
| 1 | 22:58 11 Dec | 23:44 11 Dec | 00:17 12 Dec (stall rule) | runs/2026-12-11_184412 |
| 2 (one rerun) | 00:34 12 Dec | 01:17 12 Dec | 01:26 12 Dec (by hand, coordinator) | runs/2026-12-11_201700 |

What the app wrote at the freeze (file names and tool fields only; read 01:30Z 12 Dec):
- A full run folder (max_depth, hazards, lines.json, summary.json, grids/ …) but **no gauge_cells.json**, so the
  runner never saw the run as filed and kept waiting.
- summary.json `finished: true`, `savedUTC` 2026-12-12T01:16:54Z (the freeze moment), steadyFill 13.5 h settled.
- So the app **ended the run after step 1** instead of going on to steps 2 and 3, and did not write gauge_cells.json.
  Same on both tries: reproducible, not a random tool fault. Candidate places: the run-length / steady-step plan
  (`steadyEntryAt`, `stepWindows` in src/steady.js) or the gauge-cell writer when a run ends early. Not diagnosed.
- Project kept as is: `FloodSim Projects/RT-3 03080000 A dry` (rt1.json, both run folders, _checkpoint).

Files here: `rerun-run-dry.log` (runner log of try 2, metre values blanked by run-dry.mjs),
`rerun-page-snapshot.txt` (app log panel + console Edge held, numbers followed by m blanked).
Try 1's page was not snapshotted (its browser was left orphaned and closed at 00:35Z).
P2 record: rt3/p2.json, 03080000 fail, "tool failure twice: hang at step 1→2, model 20.25 h".
