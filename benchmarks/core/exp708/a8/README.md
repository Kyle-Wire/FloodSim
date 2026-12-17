# EXP-2026-708 A8 (Core cycle 8): A6 SWMM patch + flap-gated outfalls start dry

Scratch builds as in `../a4/README.md` (A6 patch; vendor untouched). Patched runs ran in a scratch worktree with the
patched wasm copied into vendor/swmm-wasm; "base" = vendored build.
- `out/exp312-a8-{pat,base}-{A3,041801,041914}.json`: run312 modes G/S/R, `EXP312_HW` = the window's high water.
- `out/a8-tb523-{pat,base}{=dry,}.json`: `benchmarks/core/exp713/replay.mjs <TB523 network> <exchange> --start-stage[=dry] --tide-from=O331X`.
- `out/{pat,base}-K{1,8}.log`: `COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1 node benchmarks/compound/run.mjs --cases ...`
  (the two base halves wrote the same stamped results file; the logs carry every check).
- `out/npmtest-pat.log`: npm test with the patched wasm (phase1 needed `npm install` for proj4; passes after).
- Post hoc: `k5-trace.mjs` replays a K run's exchange log on a given wasm (K5 logs made with `COMPOUND_XLOG`);
  `k5-pipe.mjs` K5's pipe alone (did not reproduce K5: no surface ponding in SWMM alone).
