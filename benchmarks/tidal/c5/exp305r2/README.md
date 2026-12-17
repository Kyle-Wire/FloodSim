# FloodSim/EXP-2026-305-r2, run FLOOD-NYC-20261217-0001 (Beach 35 St tide-only twin, 19 Apr 2026)

The raw output and the numbers only. **No verdict is recorded here.** By EXP-305 section 6, the independent verifier scores this run before any verdict.

- Code: origin/claude/project-thread-9xce57 at 99ac1db (summary says `+dirty`: package-lock.json line endings changed by npm install, no code change). npm test: all 65 suites passed.
- Project: a copy of the 16 Dec r2 project (sparc-scratch/tidal-c3/exp305, left as it was) with ONE change, `startStage: true` (EXP-305 A4), plus `ckEvery: 4`.
  stageEdge stays off and the sides stay free, as in r2. gutterDrop is not set. The 16 Dec server cache was reused, with `FLOODSIM_OFFLINE=waterservices.usgs.gov`.
- CPU checks before the gate (live-log.txt): storm 2026-04-18, 0 mm, USGS 01311850; OSM: 1186 buildings, 715 roads; drains sha fe923cc1 (also on rebuild), 385 nodes, 349 pipes,
  472 city inlets, 12 city outfalls, startStage true (check305.json, from the instrumented copy of the same commit in scripts/check-instrument.patch).
- GPU: CHI wait_for_gpu.sh through the shared gpu_queue. Ran 03:02:09Z to 03:23:30Z on 17 Dec, 1281 s, 0.356 GPU h of the 0.84 cap, rc=0.
- Files: run/ (summary, watch points, .rpt, .inp, network, inlets, hgl); checkpoints/ck01 (first checkpoint, t = 28042 s) plus the meta.json of every checkpoint.
  checkpoints/LIST.txt lists the other four states (17-19 MB each, kept in sparc-scratch/tidal-c5-305r2/ckpts, not committed). run/NOT-COPIED.txt lists the rasters.
- Reads: score.txt / score.json (score.py, A5 read; the pathcheck layers came from scripts/dump-sw.mjs on the GPU-stubbed copy) and read305r2.txt (scripts/read305r2.py).
