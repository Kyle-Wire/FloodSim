# Cycle 1 sandbox and integration results (phases 1-2)

Registration: `CANDIDATE.md` (A1, A2 written before the runs they touch). Every pass rule was fixed before its case
ran. Run files are in `results/`; none is overwritten. Code: this branch (`claude/project-thread-vztu8f`).
Board: project files `flood-cycle1/charts/c1_sandbox_board.png` (each case's error ÷ its tolerance).

| Case | Fix | Verdict | Number | Run file |
|---|---|---|---|---|
| S0 off = bit-identical | all | PASS | CPU valley (implicit friction off/on) and carve (USA, IPL) hashes equal main c2319a8 | `S0-2026-12-06T15-37-02.json` |
| S1a curve and laws | F1 | PASS | equal to hand values to 1e-12 | `…T19-50-36-653Z-S1.json` |
| S1b B18b hidden channel | F1 | PASS | closes 93 % of the hidden-channel bias at x 500-3,000 m (rule ≥ 70 %) | `…T19-50-36-653Z-S1.json` |
| S1c narrow stream | F1 | PASS | carved −0.021 m vs the true channel, uncarved +0.219 m (rules ≤ 0.10 and > 0.10); law W 12.0 m, D 1.46 m | `…T19-50-36-653Z-S1.json` |
| S2a Jarrett table | F2 | PASS | hand table to 1e-12 | `…T17-37-50-639Z-S2.json` |
| S2b slope on a meander | F2 | PASS | ratio 1.016 (rule ±5 %); run 1 failed at 0.767 from a 4-connected path (code bug, fixed with 16-move Dijkstra; log kept) | same; `run1-S2-killed-at-600s.log` |
| S2c S 0.01 | F2 | PASS | n 0.0466, levels within 0.006 m of yn 3.173 | `run2-S2-to-S2c-0.01-log-process-lost-in-restart.log` (process lost before JSON) |
| S2c S 0.02 | F2 | PASS | n 0.0610, levels within 0.009 m of yn 3.062 | `…T17-37-50-639Z-S2.json` |
| S3a/S3b bridge loss | F3 | PASS | 2D afflux 0.99× (K 0.05) and 0.975× (K 0.42) the 1D profile with the loss; 1D = formula 0.98× | `…T15-12-18-014Z-S3.json` |
| S4a planted exponential | F4 | PASS | η∞ within 4 mm, never steady early | S4 files |
| S4b hollows, 3 shares × 3 steps | F4 | PASS | never early (0 of 9); called within 1.5 × RT-3's hold in 6 of 9 (rule ≥ 6): 5.3-8.9 h, 0.1-0.2 mm from the 24 h level. **At 30 % hollows it never called steady in 24 h** (nor did RT-2's rule) | `…T22-10-10-359Z-S4.json`, `…T22-30-48-264Z-S4.json`, `…T23-59-37-536Z-S4.json` |
| S5a bank wall friction | F5 | **FAIL** | W 6 m: −9.3 % (1 m cells), −9.0 % (2 m) vs ±5 %; off −15 % | `…T15-49-41-931Z-S5.json` |
| S5b F27 formula (off) | F5 | PASS | within 0.0001 in ln depth | same |
| S6a/S6b section gauge reader | F6 | PASS | terrace gauge −0.003 m, no dry cell; RT-2 fault shapes read the river | `…T15-04-38-248Z-S6.json` |
| S7 conveyance entry | F7 | PASS | +0.005 m at 300 m below the entry (rule 0.01); a point entry needs ~400 m | `…T15-55-39-159Z-S7.json` |
| S8 integrated (A2) | c1 | PASS | section level −0.029 m vs the true channel (rule 0.10); steady at 0.42 h, fit within 4 mm; reader = centre; without the fixes the 1D level is +0.175 m | `…T19-11-20-197Z-S8.json` |

## What this means

- **F5 is out of candidate c1** (A2). The code stays off by default with its GPU kernel; the term goes back to
  research (gridzip-lab FLOOD_C1 `wall_deficit`).
- **Candidate c1 = F1, F2, F3, F4, F6, F7.** At the solver level only F3 acts, and only where a bridge field exists;
  the rest act in the build and the readers, so the S-case numbers above are already the candidate's. S8 is the one
  case where they all act at once, and it passes.
- **GPU.** The software-WebGPU walls section caught two bugs in the F5 kernel (a WGSL comma declaration and a
  missing buffer at binding 46); after the fixes it passes: GPU = CPU (1.1500 m), switch off bit-identical, still water
  unchanged (`gpu-walls-swiftshader-2026-12-06.log`). The bridge section was stopped after 50 min on the busy 4-core box;
  F3's code is unchanged since PR 41 (where the audit ran it), and the shared uniform change is covered by the walls run.
- **F4 finding.** With storage on 30 % of the floodplain the fit never settled to 0.5 % flow balance inside 24 h. It
  was never wrong, only silent. A3 (in CANDIDATE.md) therefore keeps RT-3's hold as the backstop when F4 is wired in.
- **App wiring.** F1, F2, F6 are wired into `app/map.js`; F4 and F7 are library functions (`src/steady.js`) used by
  the sandbox and still to be wired into the steady test before phase 3 (A3).
- **What this does not show.** Sandboxes say the code does what the physics says. Whether these fixes move real gauge
  errors is phase 3 (`REHEARSAL.md`, spent RT-1 sites + Rock River), then one held-out look on fresh sites after RT-3.

## Process notes

- The cloud box lost every background run twice (container restarts); the runs were restarted from scratch and their
  partial logs kept where they held a verdict line.
- The plumbing run of S8 at 0.1 h (`plumbing-S8-0.1h-…json`) tested the code path only; it could not declare steady
  in 6 minutes and is not a verdict.

## S7b (7 Dec 02:58Z, A4): F7 as wired in the app (dynamic shares)
Rule fixed before the run: within 0.01 m of the long valley at x 4700 (300 m below the entry).
**PASS.** Dynamic shares (recomputed every 60 s from live depth) +0.0041 m at x 4700 (static conveyance +0.0051, point entry -0.0111). Levels 4400-4800 m: -0.0010, +0.0002, +0.0018, +0.0041, +0.0073 m. F7 goes to rehearsal in its app form. Record: `results/2026-12-07T02-58-44-113Z-S7.json`.
