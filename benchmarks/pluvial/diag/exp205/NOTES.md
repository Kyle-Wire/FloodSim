# EXP-2026-205 / 206 run notes (THE-COW, 16 Dec 2026 UTC)

Run from C:\Users\kylew\FloodSim (cwd), scripts from this worktree. CPU only, no solver, no downloads, DEV storms only.
Approvals recorded with CHI tools/exp/exp.py: both proposed and approved `--by coordinator --ref "standing approval 12 Dec"`.

## Script fixes (diag scripts only; no src/ or app/ edit)
1. exp205-grates.mjs: the 39 runs were built in several worktrees with their own server disk caches, so the first run hit a
   3DEP cache miss from the main `.cache`. Added `CACHES` (path-delimited list, default `.cache`), searched read-only in order:
   FloodSim, FloodSim-pluvial, FloodSim-tidal, FloodSim-compound, FloodSim-coastal (real folders, not junctions). No misses after.
2. exp205-grates.mjs: inlets.json `grates` is a count (0/1/2), not a list, so `g.grates?.length` called every inlet synthetic.
   Now `real` = project starts with PLUVCB (the real DEP-basin runs), else `synthetic`.
3. exp206.py: the .hdr parser did `float()` on every value and failed on `byteorder LSBFIRST`, skipping every run. Text values
   are now kept as text.

## Run sets (runs.txt)
- 10 PLUV Oct 2025 boxes: newest Existing-conditions run of each (Bell 180829, Linden 172544 and Wallabout 111430 are the
  EXP-204 base runs; the other 7 are the newest of the same batch).
- 24 TIDE-* projects: newest Existing-conditions run with inlets.json (incl. TIDE-hamilton-2023-09-29-CI). No CMP-* projects exist.
- 5 PLUVCB real-basin projects with a 2025-10-30 Existing-conditions run with inlets.json (side set).

## Caveats seen while reading the output
- W flags miss Hamilton's J255/J257 (grate z -1.62 m, 2.84 / 1.94 m below their node, 56 % of capture together in -C).
  They are caught only by D. NLCD (30 m) does not mark that canal as water there, and fetchOSM keeps waterway LINES only
  (no natural=water polygons), so a canal or basin mapped as a polygon is invisible to W2. W is therefore a lower bound.
- PLUVCB D counts are high (10-28 per box, 14-45 % of capture). In those runs the inlet's node is the pipe node a DEP basin
  was joined to (within 30 m), so "drop below the node's ground" there partly measures that join distance, not a grate in a
  hole. Read the PLUVCB column as a side check only.
- TIDE capture shares swing between runs of one box (e.g. beach84 0 % to 100 %, cityisland 0 % vs 74 %) because total
  inlet capture is small in some runs; check capture_m3 before reading a share.
