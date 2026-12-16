# EXP-2026-417 A1 results: Westport S7, GPU stageEdge off vs on (16 Dec 2026)

Modelled data, DEV only: Sandy 2012 replay at Westport CT (CT-1371--1835), 2 m solver grid (616 x 612). Ran on THE-COW
GPU (Edge/WebGPU, fp32) and CPUSolver (fp64). FloodSim commit dac33c1, which is Core PR 93 (claude/project-thread-uuzfjw)
plus the 296bcd9 wiring that exposes `stageEdge` to the app (off by default). The third column is the saved EXP-2026-403
S7 run on 2c5ad67. Full numbers: `exp417-results.json`; script: `../../exp417-report.py`.

| | S7E0 off (run -0005) | S7E on (run -0006) | saved S7, 2c5ad67 |
|---|---|---|---|
| mark 5966 model / error (m) | 3.1216 / +0.0127 | 3.1216 / +0.0127 | 3.1216 / +0.0127 |
| mark 5968 model / error (m) | 3.1212 / +0.0122 | 3.1212 / +0.0123 | 3.1212 / +0.0122 |
| mark 5967 (dry) error (m) | -0.0180 | -0.0179 | -0.0180 |
| edge peak, held cells | 3.118 m, 119 | 3.118 m, 119 | 3.118 m, 119 |
| surface mass error | +2.86e-5 | +2.85e-5 | +2.86e-5 |
| SWMM continuity | none: drains off | none: drains off | none: drains off |
| GPU time | 949 s | 1018 s | 1347 s |

- Marks, on minus off: at most +0.008 mm. Prediction was <= 2 mm; the pass line is 5 mm.
- Whole-map peak depth, on minus off (1 m grids): max |change| 1.19 mm (north edge, mid box); 0.000 within 3 cells
  of a box corner; no cell over 5 mm. The saved 2c5ad67 S7 and the new off run have bit-identical max_depth grids.
- Held edge cells: 119 (north row 83 wet at the peak, south row 22 wet, the Saugatuck mouth; west and east edges none).
  No wet held cell lies within 3 cells of a corner, so the EXP-710 corner case does not arise at Westport. Peak depth at
  the held cells, on minus off: at most 0.063 mm.
- CPU reference, first 3 simulated hours (stage 1.92 -> 2.385 m at 2 h -> 2.15 m), 600 s samples, wet = CPU > 1 cm,
  1394 cell-samples: GPU off / CPU min 0.99887, median 1.00000, max 1.00002; GPU on / CPU min 0.99999, median 1.00000,
  max 1.00001; 100 % within 0.99-1.01 both ways. The one low value (0.99887) is cell N418 at 18.7 mm depth at 4800 s.
- Inputs of the GPU off and on captures are identical (bed, n, mask, infiltration, rain multiplier, start depth, held
  cells, edges); CPUSolver replays the GPU's frame-by-frame stage and rain. CPU 137,067 steps, 389 min wall.

Runs: -0005 off, -0006 on, -0011 GPU 3 h probes, -0013 CPU. Failed or cancelled before giving any result: -0001
(no .cache in the new worktree), -0002 to -0004, -0007 (capture lost when the browser closed), -0008, -0009 (in-page
save refused: no x-floodsim header; browser left open until closed at 13:47Z), -0010, -0012 (stopped to add
per-sample writes). Raw captures: `C:/Users/kylew/sparc-data/scratch/FLOOD-VDSANDYM-20261216-0011/` (EXPERIMENTAL).
