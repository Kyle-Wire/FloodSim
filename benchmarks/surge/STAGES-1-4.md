# Storm surge under the Model Development Standard: Stages 1-4 (11 Dec 2026)

New owner thread: "Improve storm surge flooding under the new standard". Earlier record: `FASTLOOP.md` (P1-P6),
`STORM2-PLAN.md` (Michael, approved by Kyle 11 Dec), PR 65. Everything here is Sandy (DEV, all elevations already read).

## Stage 1: understand
- Champion: `main` c605000, every switch off. Surge runs = a dated replay with a NOAA gauge level held on the box edge.
- Candidate switches on PR 65 (all off by default): `wlGuard` (dead-gauge skip), `wlBlend`/`wlLiftM` (test only),
  `replayInflow` (no automatic river inflow in a replay), `stageHead` (held-edge fix), `edgeGaps` (report).
- THE-COW, 11 Dec 21:35 UTC: no surge hold or run alive (hold-p5b.sh gone; nothing stopped). Last run, probe 5, failed in
  the GPU suite's bridge section (BR-4 still water 4.5e-6 vs 1e-6 m/s) before the stageHead section; the Westport run
  never started. Worktree FloodSim-surge holds 2 unpushed launcher commits (2c5ad67), not needed now.
- Problem classes: input (edge sea level), boundary condition (held edge), geometry (Keyport wall), validation (marks).

## Stage 2: diagnose (`decompose.py`, chart `results/11-surge-error-split.png`)
miss = (edge level - mark) + (model level - edge level) = edge error + transfer.

| Edge | wet marks / boxes | typical edge error | typical transfer | typical miss |
|---|---|---|---|---|
| Nearest NOAA gauge (what a report can do) | 19 / 6 | 9.7 in | 0.8 in | 9.4 in |
| Nearby USGS storm sensor (tests the physics) | 8 / 3 | 5.6 in | 2.9 in | 6.4 in |

Facts: with a gauge edge, FloodSim carries the edge level to the marks almost unchanged (median transfer +0.0 in); the
edge level is the score. Large transfers are local: Keyport bay marks 6159/6160 (-1.4 to -1.5 m behind a 4.02 m wall,
marks 0.4 m above its crest), NY-1358--1851 6080/6081 (-0.4 m; the two marks, 72 m apart, disagree by 0.8 m), Westport
CT-1371--1835 (+0.14 m: inside above the edge level), CT-1372--1828 (-0.15 m, which happens to help).
Mark noise (EXP-2026-401): one Sandy bay/sound/river mark's noise is ~1.3 in (low bound; ~1.7-2.4 in across sites),
with a heavy tail (1 pair in 10 differs by a foot or more). The 2.9 in transfer is therefore not mostly mark noise.

## Stage 3: research (sources opened)
- Over-land attenuation: Grant & Cooker 2023 (Coastal Engineering 183, 104328) find saltmarsh reductions up to
  45 cm/km for a surge rising 2 m in an hour, smaller for longer surges and for narrow low land that fills like a
  bathtub; they warn that higher published rates come from extrapolation.
  ([UEA record](https://research-portal.uea.ac.uk/en/publications/reductions-in-water-level-over-coastal-wetlands-during-storm-surg/))
  Our boxes are under 3 km2, mostly built land, and Sandy's surge rose over hours, so near-zero transfer is expected;
  attenuation is not where the surge error is.
- Edge conditions: Dazzi, Vacondio & Mignosa 2020 (Adv. Water Resour. 137, 103525) impose discharge at subcritical
  inflow and level only at outflow or supercritical inflow
  ([paper](https://air.unipr.it/retrieve/c5eec033-554f-4cac-b0e6-090cd0bbf5a6/paper_IBC_SWEGPU_REV_V01_REV_ACCETTATE.pdf)).
  FloodSim holds a level at an inflowing edge, which is the case where the held level plus the inflow's velocity head
  can stand water above the sea inside: consistent with the Westport +0.14 m and with what `stageHead` corrects.
- Edge sea level: already researched on Sandy (FASTLOOP P2-P4, STORM2-PLAN): gauge 10.7 in, gauge + CORA shape 7.6 in,
  nearest sensor 6.6 in at 836 marks (data only).

## Stage 4: competing hypotheses for what is left
| # | Hypothesis | For | Against | Falsifying test | Cost |
|---|---|---|---|---|---|
| H1 | Edge sea level (input) dominates the product number | edge error 9.7 in vs transfer 0.8 in | none at Sandy | Michael TEST half data check (STORM2 step 1) | CPU |
| H2 | Held edge adds velocity head (boundary) | Westport +0.14 m, CPU sandbox P6 | one box only | EXP-2026-402 GPU parity, then Westport S7 | 3 min, then ~40 min GPU |
| H3 | Marks are the floor | heavy tail pairs | EXP-2026-401: floor ~1.3-2.4 in | done: rejected as the main cause | - |
| H4 | Wall overtopping by waves (Keyport bay) | marks 0.4 m over crest, open fetch | still-water marks ("seed line") | wave runup estimate from fetch and wind (CPU) | CPU, low priority |
| H5 | Over-land attenuation missing | CT-1372 / NY-1358 inside lower | Grant & Cooker: small for long surges, small boxes | none needed now | - |

Order (cheap to expensive): EXP-2026-402 (T3, ~3 min GPU) -> if it passes, Westport S7 as a frozen T4 run with the full
proposal and a verifier -> pin -> Michael location-only split and the CPU data check (H1). H4 stays parked.
