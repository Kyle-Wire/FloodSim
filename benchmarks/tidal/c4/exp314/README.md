# EXP-2026-314 results: stageEdge off vs on, Hamilton tide box, sides closed

Proposal: `experiments/proposed/EXP-2026-314-stageedge-walled-hamilton.md` (8afcc1a). Run id FLOOD-NYC-20261216-0005
(both runs), coordinator approval cap 1.0 GPU h. FloodSim 0dd24fb (branch claude/project-thread-gx33xv), THE-COW
RTX GPU through CHI `tools/gate2/wait_for_gpu.sh`; `npm test` 65/65 suites passed before the runs.

Projects (Documents/FloodSim Projects): `TIDE-hamilton-2024-11-15-E0` and `-E1`, made from EXP-304's `-TR2` by
copying only project.json and tidal.json, then `inputs.sideEdges = "closed"`, `inputs.ckEvery = "4"`, and
`inputs.stageEdge` false (E0) / true (E1). Everything else as TR2: stageNet, real NYC drains (utilities=all), 15 Nov 2024,
Rockaway Inlet tide (USGS 01311875), 1,674 stage cells. Pre-gate `batch.mjs --check --require utilities`: rc 0 both.

## Runs

| run | stageEdge | GPU wall s | summary: solver.sides | tide.stageEdge | utilityData (inlets / outfalls) | combined books | SWMM fullyCorrectedPct (errorPct) |
|---|---|---|---|---|---|---|---|
| E0 | off | 1515 | closed | absent | 327 c554c840 / 154 b9ee6592 | -2.050e-4 (-0.020 %) | -0.123 (-1.523) |
| E1 | on | 1194 | closed | true | 327 c554c840 / 154 b9ee6592 | -2.050e-4 (-0.020 %) | -0.123 (-1.523) |

Total 2709 s = 0.75 GPU h of the 1.0 h cap. `max_depth.asc` E1 minus E0: 0 m in every cell (289,786 wet cells).
The two runs' combined books differ only in the 9th significant figure.

## Sensor reads (score.py, A5 read, observed vs modelled)

| sensor | obs in | E0 A5 in | E1 A5 in | E1 - E0 | EXP-304 TR2 (sides free) |
|---|---|---|---|---|---|
| Q - 102nd St/160th Ave | 9.2 | 13.11 | 13.11 | 0.00 | 13.10 |
| Q - 161st Ave/99th St | 7.6 | 10.22 | 10.22 | 0.00 | 10.21 |
| Q - Russell St 1 | 12.8 | 14.78 | 14.78 | 0.00 | 14.75 |
| Q - 1st St/104th St | 12.9 | 7.54 | 7.54 | 0.00 | 7.53 |
| Q - Davenport Ct 1 | 19.0 | 23.79 | 23.79 | 0.00 | 23.79 |

score.py gives 5 scored rows (as for EXP-304 TR2); median |miss| 3.90 in both runs (TR2 3.89). Closing the sides
moves the reads by at most 0.03 in versus EXP-304 (prediction iv: < 0.3 in).

## Ghost ratio (compound EXP-521 method: saved checkpoint, one 1 s advance, SwiftShader GPU off and on vs fp64 CPU)

Share of scored stage cells (|CPU depth change| > 1e-5 m) with GPU/CPU in 0.98-1.02; rows 0 = edge cell, 1-2 inside.

| state | stage m | wet stage cells | scored (row 0/1/2) | off: within / median / range (row 0) | on: same |
|---|---|---|---|---|---|
| E0 first checkpoint, t=13832 s | -0.29 | 1525 | 1465 / 1453 / 1449 | 100 % / 1.0001 / 0.9979-1.0026 | identical |
| E1 first checkpoint, t=15972 s | -0.48 | 1511 | 1453 / 1442 / 1433 | 100 % / 1.0004 / 0.9923-1.0035 | identical |
| E1 rising, t=32862 s (diagnostic) | 0.77 | 1571 | 1489 / 1523 / 1549 | 99.93 % / 1.0000 / 0.977-1.019 | identical |
| E1 near high water, t=46652 s (diagnostic) | 1.45 | 1647 | 334 / 1203 / 1603 | 94.0 % / 0.9987 / 0.965-1.021 | identical |

Rows 1-2 at high water: 95.9 % and 99.6 % within band. In every state the on and off ratios agree in every scored cell
to 4 decimals. High water at Rockaway is ~12:06Z (t ~43,560 s); the nearest kept checkpoint is t=46,652 s. E0 kept only
its first checkpoint (the app clears `_checkpoint` at the end); the extra E1 checkpoints were copied by a read-only
watcher (scripts/keepck.sh), at the coordinator's request, with no change to the run. Chart: `exp314-ghost.png`.

## Reading against the pass line (fixed in the proposal)

- Off already has >= 99 % within band at the first checkpoint (100 %), so this is reported as "no ghost on this box"
  and the pass line is read on (ii)-(iii): every sensor moved 0.00 in (< 0.1 in) and both runs' combined |raw| is
  0.020 % (<= 0.1 %). By the written rule: PASS.
- Caveat for Core (not part of the verdict): the flag changed nothing measurable here, in the run (identical max depth
  and reads) or in the ghost check at any of four states, including near high water, where off has 94 % of edge
  cells in band and on is the same. E1's checkpoint and summary both record stageEdge true, so the input reached the
  solver. Either this box has no wall-corner stage cells where the mirrored ghost differs from the edge cell, or the
  branch does not act on these cells. Worth a check before the result is used as evidence that stageEdge fixes ghosts;
  it is evidence that stageEdge does not move tidal reads or books here.

## Files

summary-E0/E1.json, score-E0/E1.json and .txt, ghost-*.json (per-cell tables), gpu-seconds.txt, live-log.txt,
check-E0/E1.out, exp314-ghost.png, scripts/ (run314.sh runner, keepck.sh, dump/unpack/ghost copies of compound
EXP-521's scripts with paths changed, chart314.py). Checkpoints and the 26 MB grid dump stay in
C:/Users/kylew/sparc-scratch/tidal-c4/exp314 (not committed).
