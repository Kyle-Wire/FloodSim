# BED-3b, 8 Dec 2026: CURVES.BED3 in FloodSim (CPU only)

**The ungauged model** (`../../export.py`, `bed3-ungauged.json`): no channel material; trained on the same 5,747 gauges and
scored with the same grouped 5-fold CV by state (4,101 gauges).

| Q2 | Depth R²(ln) | Median \|ln ratio\| | p10–p90 coverage (k 1) | Coverage at k 1.30 |
|---|---|---|---|---|
| The gauge's own | 0.709 | 0.217 | 72.3 % | 83.0 % |
| Scattered ×exp(N(0, 0.5)) | 0.665 | 0.236 | 69.4 % | **80.2 %** |

The widening factor is k = **1.30**, applied in ln depth about p50 (`band.Dwide`). It is the smallest k that reaches 80 %
coverage when Q2 is scattered (the middle of the 70–90 % band). See `ungauged-band-widening.png`.

**Export.**
- `src/bed3-model.js` (3.3 MB, loaded on first use): the trees, plus a 0.1° grid of the Fenneman divisions.
- `src/bed3.js`: the evaluator. On `tests/data/bed3-check.json` (509 rows × 9 outputs) it reproduces sklearn to **3.9e-10**.

**Off = bit-identical.**
- The S0 hashes (valley with implicit friction off and on; carves USA, IPL, BED1) are equal before (2f826c8) and after.
- `npm test`: 57 of 57 suites pass.
- `tests/run-bathymetry-tests.mjs`: 6 new BED-3 checks pass, including CURVES.BED3 with no hook = the nationwide carve bit for bit.

**Sandbox S1b and S1c with BED-3** (`benchmarks/cycles/c1/s1-bed3.mjs`; `../../../../cycles/c1/results/2026-12-08T03-40-58-874Z-S1-BED3.json`).
The synthetic valleys have no location, and BED-3 depends on location, so each case ran at four stated places. The cases
were built so that BED-1's law gives the true channel. BED-1's results: S1b closes 93 %, S1c carved −0.021 m.

| Place | S1b share closed (≥ 70 %) | S1b level vs true | S1c carved vs true (\|·\| ≤ 0.10 m) | BED-3 W, D at S1c |
|---|---|---|---|---|
| IPL Kansas | 136 % PASS | −0.13 m (over-carved) | −0.075 m PASS | 18.4 m, 1.60 m |
| AHI Pittsburgh | 88 % PASS | +0.04 m | +0.082 m PASS | 18.0 m, 1.14 m |
| APL east Texas | 139 % PASS | −0.14 m (over-carved) | −0.021 m PASS | 22.9 m, 1.47 m |
| RMS Colorado foothills | 74 % PASS | +0.09 m | **+0.155 m FAIL** | 19.2 m, 0.85 m |

**Result: 7 of 8 pass.**
- **Overshoot:** S1b's rule has no upper bound, so the Kansas and east Texas carves pass while overshooting by about 0.13 m.
- **Colorado:** for a mountain stream, BED-3 predicts a shallower channel (0.85 m) than this case's 1.5 m truth.
- **What this measures:** place-to-place spread in BED-3's answer against one fixed synthetic channel, not error against a real river.
