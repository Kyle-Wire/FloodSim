# EXP-2026-708 A4-A7: SWMM patch for flap-gated outfalls (scratch builds only)

vendor/swmm and vendor/swmm-wasm are NOT changed. Each `flap-dead-end-aN.patch` is a diff of vendor/swmm/src/solver
(base) against the patched copy; the code is inside `#ifdef FLAP_DEAD_END`.

    cp -r vendor/swmm/src/solver /tmp/a4/base && cp -r /tmp/a4/base /tmp/a4/pat && (cd /tmp/a4 && patch -p0 -d pat < flap-dead-end-a7.patch)   # or apply per file
    bash build.sh /tmp/a4/base /tmp/a4/wasm-base                 # emsdk on ~/emsdk; base must equal vendored numbers
    bash build.sh /tmp/a4/pat  /tmp/a4/wasm-pat -DFLAP_DEAD_END
    node a4-single.mjs /tmp/a4/wasm-pat/swmm.mjs pat              # (a) single pipe vs dead-end control
    node a4-falling.mjs /tmp/a4/wasm-pat/swmm.mjs pat             # (b) falling tide; a4-falling-v.mjs: J0INV/PL/PD
Tidal A3: copy the patched wasm into a scratch worktree's vendor/swmm-wasm and run benchmarks/tidal/c4/exp312/run312.mjs
there (EXP312_MODES=R,S). Native books: native/drvF.c (per outfall, modes R/S/G; G = startStage on ungated outfalls
only, gated ones start dry), native/drvW.c (WATCH=<outfall> step trace); build as benchmarks/core/exp713/native with
exp713's instrument.patch applied and dynwave_flapNet added (see the ledger).
