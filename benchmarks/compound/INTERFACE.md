# One flood system: the shared run setup

*10 Dec 2026. For every flood thread (street ponding and drains, river, tidal, storm surge, sea-level rise, compound).
Kyle: "we need to make sure that they work as a collected system."*

## The rule

Every kind of flooding is **forcing or structure in one FloodSim run**, never a separate model whose depths are added
or maxed afterwards. Water from each source shares the same ground, the same pipes and the same clock, so they can
block, back up and pile on each other. A flood thread improves its own block below and leaves the others alone.

## The five blocks of a run

One batch job (`src/batch.js`: `storm.inputs` + `variant.inputs`, applied by `applyInputs` in `app/map.js`) carries all
five. The ids are the app's own input ids, so the same job runs in the app, headless (`tools/batch.mjs`) and from
Climate Home Inspection (`tools/gate2/run_study.mjs`).

| Block | Owner thread | Inputs (app ids) | In the run | Recorded in `summary.json` |
|---|---|---|---|---|
| **Rain** | street ponding | `stormSrc` (`a14`, `hist`, `radar`), `ari`, `a14dur`, `uplift`, `histDate` | rain on every cell | `storm` |
| **Drains** | street ponding | `drainSrc`, `designAri`, `spacing`, `twoWay`, `csoOn`, `csoGates`, inlet and SWMM settings, **`localTail`** (new) | SWMM pipes exchanging with the street every 2 s | `drainage`, `drainSettings`, **`coupling`** (new) |
| **River** | river (cycle 2) | `inGauge<i>`, `inFlow<i>` (`event`, `storm`, a return period), `inScale<i>`, `inLag<i>`, `startWater`, the `steadyTest.*` fixes | flow in at river entries, starting levels | **`inflow`** (new: entries with peak flow), `startWater` |
| **Coast** | tidal, surge, sea-level rise | `tCoast` (observed tide on the edges of a historic storm), `tCoastSrc` (`gauge` default, or `regional`: the level from FloodSim's own regional surge solve, owner surge) with `tCoastFile` (per-box level file in the project folder), `dtMode` (`off`, `still`, `cycle`, `predicted`), `dtPhase`, `dtDate`, `dtSurge` (`none`, `custom`, `ewl:<T>`), `dtSurgeM`, `slrScen`, `slrYear`, `slrHist` | one water level held on tidal edge cells, and on stream outfalls | `tide` (with `design` and `slr`; `source`, `file`, `sha256`, `peakS` for a regional level), `boundary` |
| **Ground** | street ponding | `infilModel`, `wetness`, `wtDepth`, `gwShare`, `gwLag` | soaking, the water table | in the forcing fingerprint |

Sea-level rise is not a mechanism of its own: it is the coast block's level, higher. Surge is the same level with a
storm's residual on it. So the tidal, surge and sea-level threads share one block and one code path (`designTide`,
the stage edge), and a fix by one must be rerun by the other two.

## How the blocks meet (and where they don't yet)

Read from the code at main `6a0a3ba` and shown by the sandbox (CASES.md, RESULTS.md):

1. **Rain + drains**: two-way exchange at every inlet. Works; capacity is the open question (street-ponding thread).
2. **Tide or surge → surface**: one level on open-water edge cells; it spreads over connected ground. Works (K1).
3. **Tide or surge → drains**: the level is put on outfalls *marked as stream outfalls*; it comes up the pipe and out
   of the grates (K3), a flap gate stops it (K4), and rain behind a held outfall ponds (K5–K7). Works.
4. **River → drains: missing on main.** An outfall never sees the water standing where it discharges. A river in
   flood, a surge that has run inland past the edge, or a full pond does not hold its pipe back, and the street drains
   into water higher than itself (K8–K11 fail). Fixed behind `localTail` (`Coupler` option `tailwater: 'local'`).
5. **Backflow books: wrong on main (finding F30).** SWMM reports an outfall's inflow as positive whichever way the
   pipe runs, so water running up a pipe from its outfall is *also* added to the outfall's cell: it appears twice.
   Under `localTail` the pipes are read signed and the outfall's cell gives the water up.
6. **River outlet + tide: one or the other.** The solver holds one external level; with a tide on the edges the river
   outlet rating is not used ("River outlet: not used with a tide on the edges"). Fine where tidal water is the
   downstream control; a gap for a box with a tidal edge and a separate non-tidal river leaving it. Not fixed.
7. **Pipes leaving the box** end 100 m off-site at a normal-depth outlet and never feel the tide or surge. In a low
   coastal box most outfalls are of this kind, so the tide may not reach the drains at all. Not fixed; the compound
   fast loop measures how much it matters (variant CE).
8. **No wind setup, no waves** in the box (surge thread's stated limit), and **no river–tide interaction upstream of
   the box** (the river entry is a flow, the tide a level; between them the solver does it).

## What each thread must do so the system stays one

- **Keep your fix behind an app input that is off by default**, bit-identical when off, and add its row to the table.
- **Rerun the one-system sandbox** after any change to the coupler, the stage edge, the inflow links or the drains:
  `node benchmarks/compound/run.mjs --check` (about 6 minutes on 4 cores, CPU only).
- **Check every real run carried its blocks**: `node benchmarks/compound/verify.mjs <run folder> --want rain,coast,drains[,river][,localTail]`; add `cityDrains` on any run meant to use city drains (FASTLOOP A11: a failed utility fetch falls back to synthetic inlets with only a warning).
  FloodSim falls back quietly in several places (a tide that finds no edge water becomes a free outfall; a lost land
  cover layer becomes urban defaults; a scenario folder with a space runs existing conditions). A fast loop that
  scores a run missing a block is scoring the wrong model.
- **Score on the shared rule** where sensors are used: peak depth at the lowest cell within 5 m of the sensor, wet
  means 2 in, median |miss| and wet/dry agreement (as `benchmarks/pluvial`, `benchmarks/tidal`).
- **One storm, one role.** A date that is DEV, TEST or SEALED in one loop has that role in every loop
  (`benchmarks/compound/select.py` reads the pluvial roles; the tidal loop takes no-rain days, so it cannot collide).

## The end-to-end exam of the system

Sandbox first (known answers, minutes), then the compound fast loop (FASTLOOP.md): real rain-on-high-tide days at
NYC street sensors, each site run as rain only, tide only and both, so the *interaction* is scored and not just the
sum. Hurricanes with surveyed marks follow, with Florence 2018 as the exam.

## Rule for every flood thread (10 Dec 2026): tune with BO, explain with the compressor

Fast loops in every flood kind use the same loop: `benchmarks/cycles/bo/bo.py suggest` for 1-2 knobs (PR 56), then the
residuals at the best setting through the gridzip-lab compressor, then each named term as a new off-by-default switch
for the next round. Tuning reads DEV only; a pinned model is scored once on TEST. Detail: `FASTLOOP.md` amendment A2.

Helper (gridzip-lab PR 52, read `physics/BO-LOOP.md`): for GPU runs `python -m physlib.bo_loop suggest tried.json` one
setting at a time, then `compress_at_best` on the best run's residuals; for CPU work `tune_then_compress` does both. It
flags a knob whose best value sits on its bound and a score that plateaus while a term is still named. Log each turn
(knobs, budget, best, named term, verdict) in the test ledger.

## Polygon areas swallow an edge level (10 Dec 2026, found by the sea-level thread at LaPlace)

A project drawn as a polygon inside its box has a strip of sink cells between the polygon and the box (`o.sink`): they
remove whatever flows in. A tide, surge or river-outlet level is held on the box's edge ring, outside that strip, so
it is swallowed before it reaches the model. Read from the code; no run yet. Rules: coast and river-outlet runs use a
box area, or a polygon drawn to the edge at the water. The run summary now records `boundary.open` (edge cells whose
inward neighbour is modelled), the app warns when it is 0, and `verify.mjs --want coast` fails such a run. LaPlace is
also the first report place where the off-site outfall gap is real (16 outlets, inverts −2.87 to −0.85 m NAVD88,
below today's high tide of 0.29 m).

## Shared drain setting for New York boxes (10 Dec 2026, from the street-ponding thread)

Roof downspouts go 100 % to the sewer (`downspout: 100`; NYC plumbing code 1101.2), adopted as the drain baseline in
`benchmarks/pluvial/FASTLOOP.md` A4.1. The builders copy a Charlotte template with 0, which puts all roof rain on the
street. Every New York box in any flood loop is built with `--set downspout=100`; the compound probe does (probe.sh).

## Free off-site outlets below the edge level (11 Dec 2026, from the sea-level thread's LaPlace runs)

Pipes that leave the box end in free outlets that never feel the edge level. On low ground they are a large sink in any
coast or surge run: at the LaPlace box 16 outlets with inverts 0.85 to 2.87 m below datum took 842,000 and 1,122,000 m³
out in 12 h and let nothing in, and the site stayed dry under a 1.91 m edge. Every run's summary now records them
(`coupling.offsite`: count, inverts, volume taken), and `verify.mjs --want outletsAboveTide` fails a run where any lie
below the edge peak. A failing run is not a coast, surge or compound result until those outlets are given the edge
level (the tidal thread's `shoreOutfalls`, or a stage on off-site outlets: not built). Also open from those runs:
surface books of 2e-6 to 2e-4 on tide-edge runs (cause not found), and a start-up wave from a stage edge that begins
at full height on dry ground.
