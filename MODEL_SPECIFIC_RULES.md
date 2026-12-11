# FloodSim — model-specific development rules

Under the SPARC Labs Universal Model Development & Experimentation Standard v1.0 (project rule 8, adopted 11 Dec 2026).
The shared standard is `docs/standards/MODEL-DEV-STANDARD.md` in climate-home-inspection; read it, then `STATUS.md`
here, then this file, before changing the model or launching a run. `CLAUDE.md` and `README.md` still apply.

## 1. Scope and ownership

FloodSim is one engine serving six flood types. Each type has one owning thread, and only the owner edits that type's
section of `STATUS.md`, its `benchmarks/<type>/FASTLOOP.md` and its experiments. The shared solver core has no type owner:
a change to the shared numerics needs a full proposal, a named independent verifier and a note to every type owner.

| Type | Section in STATUS.md | Fast-loop record | EXP numbers |
|---|---|---|---|
| River (riverine, gauges) | River | `benchmarks/cycles/c2/FASTLOOP.md`, `benchmarks/rating/` | EXP-YYYY-100 to 199 |
| Street ponding and drains (pluvial) | Street ponding | `benchmarks/pluvial/FASTLOOP.md` | 200 to 299 |
| Tidal (sunny-day) | Tidal | `benchmarks/tidal/FASTLOOP.md` | 300 to 399 |
| Storm surge | Storm surge | `benchmarks/surge/FASTLOOP.md`, `STORM2-PLAN.md` | 400 to 499 |
| Compound, and the one-run interface for all types | Compound | `benchmarks/compound/FASTLOOP.md`, `INTERFACE.md` | 500 to 599 |
| Sea-level rise | Sea-level rise | `benchmarks/slr/FASTLOOP.md` | 600 to 699 |
| Shared solver core, ingest, GPU parity | Core | `benchmarks/FINDINGS.md`, `benchmarks/physics/` | 700 to 799 |

The number blocks stop parallel threads picking the same ID (that happened with decision and protocol numbers).

## 2. The champion

- **Champion = `main` with every switch at its default.** Every fix lives behind a switch that is off by default and
  bit-identical when off (existing practice, kept). The commit is named in `STATUS.md`.
- **Product pin** is separate: climate-home-inspection `docs/product/DEPENDENCIES.md` (moves only with a decision line).
- A type's **candidate** is the champion plus named switches (for example river: `steadyTest.channelN 'bankfull'`, G3).
  A candidate becomes the champion only by flipping its default in a PR that carries the T4 result, the independent
  verifier's note and the regression tests below.

## 3. Test tiers for FloodSim

| Tier | What it means here | Commands / places |
|---|---|---|
| T0 | Syntax, shader compile, unit checks, input checks | `npm test` (every CPU suite, one line each, ~10 min in the cloud: run touched suites while iterating, the whole set before a PR) |
| T1 | Analytical and conservation | `node tests/run-tests.mjs` (core CPU solver: exact solutions in `src/analytic.js`, convergence, mass balance), `benchmarks/physics/conservation/`, water books |
| T2 | One process alone | `benchmarks/physics/street/` sandbox, `benchmarks/culvert/`, inlet and outfall cases, `benchmarks/tidal/sandbox/`, `benchmarks/compound/run.mjs --check` (14 cases × 2 rules) |
| T3 | Processes together, small boxes | one-system sandbox, CPU replays (dip-catchment, strip references), `npm run test:gpu` GPU-vs-CPU parity on THE-COW |
| T4 | Full model runs, frozen config, against the champion | GPU runs of real places on DEV events (`benchmarks/cycles`, `benchmarks/<type>/run*.sh`); EA 2D (`benchmarks/ea/score.mjs`), HEC-RAS comparisons (`benchmarks/gatec/`) |
| T5 | Held-out real observations | TEST / SEALED gauges, high-water marks, FloodNet sensors, tide gauges, each type's held-out set in its FASTLOOP |

**Stop before T4** if any of: `npm test` fails on a touched suite; GPU and CPU disagree (`test:gpu`); the T2/T3 case
for the switch has not passed; the box's land cover, OSM or rain failed to load (check every run's log for "Land cover
unavailable", missing frames, 429s); a scenario folder has spaces.

## 4. Verification areas and the measurable checks each owner keeps

- Mass conservation: water books close within 0.3 % on the registered cases; SWMM continuity under 1 % per run.
  Tide-edge surface books miss 2e-6 to 2e-4 (cause open, Core).
- Momentum and shallow-water implementation: analytic dam-break, bump, lake-at-rest and convergence order in the core suite.
- Wetting and drying, numerical stability: thin-film cases and the street sandbox.
- Grid sensitivity: 1 m vs 2 m on any reported box (sample-1m-vs-2m showed rear-yard depth 9 vs 27 cm).
- River conveyance and cross-sections: rating-curve slope at the gauge, bed depth from surveys where they exist.
- Drainage and inlet capture: inlet positions vs city maps (recall, precision), grate intake vs capacity, backflow books.
- Culverts and bridges: `benchmarks/culvert/`, deck backwater.
- Boundary conditions: stage edges, held edges, free outfalls; one-system sandbox K-cases.
- Tidal and coastal propagation, compound interactions: tide gauges, onset level per sensor, interaction term
  I = C − max(R, T) with its expected sign.

## 5. Data buckets (T5)

Each type keeps DEV / TEST / SEALED sets in its FASTLOOP file. A look is any read of held-out observed values, even a
print. TEST: at most one look per candidate per cycle; SEALED: once, before a buyer or public claim. FloodNet event
tables must be filtered to DEV storms before printing (lesson of 11 Dec). Spent sets become DEV and say so.

## 6. Heavy compute

- GPU work on THE-COW goes through climate-home-inspection `tools/gate2/wait_for_gpu.sh` with
  `SPARC_EXP=FloodSim/EXP-YYYY-NNN` approved in `tools/exp/exp.py` and a SPARC Live log
  (`~/sparc-live/logs/Flood--<name>.log`, "job 3 of 25" lines, closing `<UTC>  ALL_DONE` or `rc=`). The coordinator
  approves up to ~2 GPU h; Kyle above. Flood still has GPU priority among models.
- Size probes small: 2-4 picked sites first (Kyle, 8 and 11 Dec). Never queue dependent runs on an untested result.
- Short jobs go before long ones; hold scripts release on the exact `<UTC>  ALL_DONE` line.
- Cloud containers cannot reach USGS, 3DEP, Overpass or NCEI: data pulls and GPU runs happen on THE-COW.

## 7. Diagnostics

Residual tables in the `physlib/residuals.py` sidecar format (`src/residuals.js`, `npm run validate` writes
`benchmarks/validation/residuals/marks.csv`). No lead without `physlib.residuals.gate` (group = the event at a place).
Inputs before physics: lidar ground, roughness and infiltration tables, roof routing, inlet and pipe sizes, rainfall
source, gauge datum and position. Grid-Zip and BO are diagnostics; they never prove a fix.

## 8. Regression coverage an accepted change must add

A CPU test in the matching `tests/run-<name>-tests.mjs`, a sandbox case whose answer was fixed first, a bit-identical
check of the switch-off path, and the README section updated in the same PR (repo rule).

## 9. Independent verification

Required for T4 and up and for anything that reaches a report: a separate thread or subagent reads the code and the
evidence (not the owner's summary) and writes its note into the experiment file before the result is recorded.
