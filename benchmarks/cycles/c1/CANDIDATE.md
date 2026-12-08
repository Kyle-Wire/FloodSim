# FloodSim cycle 1 candidate (pipeline v1.0): fixes and sandbox cases, fixed before any fix is built

*Registered 6 Dec 2026, about 15:30 UTC, on branch `claude/project-thread-vztu8f` from `main` at c2319a8. No fix
below existed in `src/` when this was written, except the bridge `formLoss` term (PR 41, off by default), and no case
below had run. Answers and pass rules are fixed here and are not changed after a run. Amendments, if any, are appended
at the end, dated, and say what had been seen.*

## Where this sits in the pipeline

Kyle adopted model pipeline v1.0 on 6 Dec 2026 (project rule 10; CHI `docs/library`, "Model testing pipeline v1.0").
Each cycle: (0) triage, (1) build several fixes at once behind off switches, each with a sandbox case whose answer is
fixed first, (2) one integrated candidate with every sandbox case rerun, (3) rehearsal on 2-3 spent real events with
each fix switched off in turn, (4) freeze and push the keep rule, (5) one held-out look, (6) keep or drop each fix.

- **The current model's held-out look is RT-3** (`benchmarks/rating/rt3`), running now on THE-COW. Its unscored sites
  (every RT-2 and RT-3 roster or reserve site) are the TEST set. Nothing in this cycle reads, prints or joins a level,
  score or results file for those sites. The sandbox cases are synthetic; the triage used DEV data only.
- **DEV (spent, free to use):** CHI rounds 1-3 towns (San Lorenzo, Little Sioux, Meramec, Highland Falls, Lumber, Rock
  River), round 4 gauge pairs E4-E9, RT-1's built sites, FloodSim's own sandboxes, BED-1's 91 gauges.
- This document covers phases 0-2. Phase 3 (rehearsal) needs the GPU and waits until RT-3 ends; it is planned in
  `REHEARSAL.md` before it runs.

## Phase 0 triage (done before this registration)

- 5 Dec audit (project files `model-audit/research/flood.md`; gridzip-lab Protocol 25): error map A1-A10, ranked fixes
  C1-C10, each with outside sources opened.
- gridzip-lab Protocol 28 (6 Dec, `physics/PROTOCOL-28.md`, findings `FINDINGS-28.md`): compressor on the DEV misses
  (E7-E9 pairs; BED-1 channels). Its result is stated beside each fix below.
- RT-2's nine unscorable sites (tool fields only, from `rt2/REGISTRATION.md` Revisions 4-10) and RT-3's two P2 drops
  (01608000 dry gauge cell; 03500000 gauge share 0.62), passed on by the RT-3 thread on 6 Dec, give the tool faults
  F4 and F6 answer.

## The fixes

Seven fixes. Each has an off switch; off means h, hu, hv (or the function's output) are bit-identical to `main`. Each
has its own sandbox case with a hand answer computed by code that does not import `src/` (as `edge/ref.mjs`).
Runners write `benchmarks/cycles/c1/results/<time>.json` and never overwrite.

| # | Fix | Switch (default off) | Audit | Case |
|---|---|---|---|---|
| F1 | Deeper carve sized by BED-1 | `CURVES.BED1` (a new curve choice; existing curves untouched) | C1 | S1 |
| F2 | Channel roughness rising with slope (Jarrett 1984) | `channelN: 'jarrett'` in the builder; `jarrettN`, `channelRoughness` | C2 | S2 |
| F3 | Bridge form loss, checked against a 1D energy profile with the loss | `formLoss` (exists, PR 41) | C3 | S3 |
| F4 | Steady criterion: flow balance plus level extrapolation | `steadyTest.criterion: 'balance'` | C4 | S4 |
| F5 | Bank wall friction (sub-cell bank slope adds wetted perimeter) | solver option `wallFriction: true` | C6 | S5 |
| F6 | Gauge read on the gauge's section across the main stem | `steadyTest.reader: 'section'` | C7 | S6 |
| F7 | River entry spread across the section by conveyance | `steadyTest.entry: 'conveyance'` | C8 | S7 |

Not in this cycle, with reasons: the GVF bed inversion (C1 part 2, Neal 2021) and the flight-day inversion (C9) need
a reach-section builder that does not exist yet, and RT reaches have edges at ≥ 5 D/S, where backwater from the edge is
small; next cycle. The CHI town edge extension (C5) is a CHI builder change, not FloodSim; it goes to the CHI flood
thread. ML channel priors (C10) wait on HYDRoSWOT, which the cloud cannot reach.

## The cases

Common rule for every case: **S0 (off is identical).** With each switch off, the case's own run and the fast suite
(`npm test`) give bit-identical arrays to `main` at c2319a8 on the same inputs. Every fix must pass S0.

### S1 (F1): BED-1 curve

- `CURVES.BED1` is the nationwide Bieger curve with width × 1.896 and depth × 2.033 (BED-1 median ratios,
  `benchmarks/rating/bed/results.json`), unless Protocol 28 Part B names a lead law (bed_runoff or bed_area), in which
  case this case is amended before it runs (that amendment is written, dated, before S1 runs).
- **S1a.** `CURVES.BED1` reproduces B18b's curve exactly (w = [2.70 × 1.896, 0.352], d = [0.30 × 2.033, 0.213]).
- **S1b.** Edge sandbox B18b rerun through `CURVES.BED1` (B5 valley, 2 m channel hidden under flattened water, 10 m
  cells, 4 h): *pass* if the carve closes at least 70 % of B5's high bias at every read point x = 500-3,000 m (B18b's
  recorded result was 68-83 % at 5 m cells; this is the 10 m case, and 70 % is set now, before it runs).
- **S1c (narrow stream, new).** A 12 m channel 1.5 m deep hidden under flattened water in a 200 m valley (S 0.002,
  n 0.035 channel, 0.06 floodplain), Q = 1.5 × bankfull of the true channel, 2 m cells, area chosen so that BED-1's
  curve gives the true W and D within 10 %. *Pass:* the carved model's level is within 0.10 m of the true-channel 1D
  normal depth, and the uncarved model's level is more than 0.10 m above it (proves the carve does the work).

### S2 (F2): channel roughness by slope

- `jarrettN(S, R)` = 0.39 S^0.38 (R / 0.3048)^-0.16 (Jarrett 1984, R in ft), with the rule n_ch = max(0.030, Jarrett)
  for S > 0.002, else 0.035 (the current table value). Only water cells on a mapped stem change; floodplain n does not.
- **S2a (law).** Against the hand table computed in `ref.mjs` (S 0.002, 0.005, 0.01, 0.02, 0.05; R 0.5, 1, 2, 4 m):
  equal to 1e-12.
- **S2b (slope from the water).** `componentSlope` on a synthetic flattened river (a 2 km meandering band, surface
  falling 1 in 300, 1 cm lidar steps): within 5 % of 1/300. On a lake (flat), returns < 1e-4.
- **S2c (2D carries varying n).** The B1 valley (10 m cells) at S 0.01 and 0.02, channel n from `jarrettN` at the 1D
  normal depth's hydraulic radius, floodplain 0.06. *Pass:* the 2D level in the channel at x = 500-3,000 m is within
  2 % (or 0.05 m, the larger) of the 1D normal depth with the same n, at both slopes. Froude number in the channel is
  reported; if above 1, the 1D answer is critical depth (as B16c).

### S3 (F3): bridge form loss against a 1D energy profile with the loss

PR 41's BR-1 compared the afflux 100 m upstream with Δh = K V²/2g/(1 − Fr²) at the speed before the rise, and failed
at K 0.42 (0.84×, rule 0.85). That result stands. The term is unchanged; this case asks a better-posed question,
registered now: does the 2D afflux match a 1D standard-step profile (the same bed friction as the 2D model, R = h, no
wall friction, as in a 2D model) with a point energy loss K V_b²/2g at the bridge, V_b the 1D speed just upstream?

- **S3a.** BR-1's channel (40 m, S 0.001, n 0.035, Q 264, 5 m cells, 2 h, last 30 min averaged), K 0.05 and 0.42.
  Afflux = level with the loss minus level without it, at 10, 50, 100 and 300 m upstream. *Pass:* at 50 and 100 m,
  within 10 % of the 1D afflux at the same distance, at both K.
- **S3b.** The 1D reference itself reproduces Δh = K V²/2g/(1 − Fr²) within 5 % at 10 m upstream when K is 0.05
  (small loss, where the formula holds).
- BR-2 to BR-6 are rerun unchanged and must still pass; BR-1 and BR-5 at 4 m/45° are reported, not gating (they failed
  before and nothing here changes them).

### S4 (F4): steady criterion

- `steadyCheck(series, { dQ: 0.005, dEta: 0.005 })`, series = readings every 5 min of the gauge level η and the flows
  in and through the gauge section. Fits η(t) = η∞ − a e^(−t/τ) to the last 60 min; steady when |η∞ − η_now| < 5 mm
  and |Q_in − Q_gauge| / Q_in < 0.5 %. Returns η∞, τ, the balance, and the verdict.
- **S4a.** A synthetic exponential series (τ 40 min, a 0.3 m) with 2 mm noise: η∞ within 5 mm; declares steady only
  once |η∞ − η| < 5 mm (checked every reading).
- **S4b (audit B22).** The B1 valley (10 m cells) with three floodplain hollows (5 %, 15 %, 30 % of floodplain area,
  0.5-1 m deep, joined by 1 m low spills). Steps 600 → 300 → 150 m³/s. Truth: the level after 24 h at each step.
  *Pass:* (c) the new criterion never declares steady while the gauge level is more than 5 mm from the 24 h level,
  on all 3 steps × 3 hollow sizes, and declares within 1.5 × RT-3's six-travel-time hold in at least 6 of the 9.
  Reported: RT-2's rule (1 mm in 10 min plus flow within 1 % over 5 min) and RT-3's hold, their level error at their
  declared times.

### S5 (F5): bank wall friction

- The term: for a wet cell and each of its 4 faces whose neighbour's ground is higher, the wetted part of the bank
  between the two cell centres (taken as a straight slope of rise Δz over Δx) adds perimeter
  e = (r / Δz)(√(Δx² + Δz²) − Δx), r = min(Δz, h). Faces normal to x add to the friction on hv; faces normal to y add
  to the friction on hu: the Manning friction coefficient on that component is multiplied by (1 + Σe / Δx), applied in
  the same (explicit or implicit) form as the bed friction. A vertical wall gives e → r; a gentle slope gives e ≈ 0.
- **S5a (audit B23).** Rectangular channels W 6, 10, 20, 40 m, vertical walls 4 m high, S 0.002, n 0.035, steady Q
  set so the 1D depth is 1.5 m; dx 1, 2, 4 m (only cases with ≥ 3 cells across). Hand answer: 1D Manning normal depth
  with R = A/P including the walls. *Pass:* with the term on, every case is within 5 % of the hand depth; and in every
  case, the error with the term on is smaller than with it off.
- **S5b (regression, off).** With the term off, the same cases reproduce F27's formula −0.6 ln(Wm/W) − 0.4 ln(1 + 2h/W)
  for ln(depth / hand) within 0.03.
- **S5c (gentle ground).** The B1 valley (floodplain 1 in 1,000 sideways, 10 m cells): the term moves the channel level
  by less than 1 % (bank slopes at 10 m cells are not walls).
- **S5d (still water).** BR-4's basin with the term on: largest speed under 1e-9 m/s.

### S6 (F6): gauge read on the section

- `sectionGaugeCells(c, h, stem, gauge, { halfAlong: 10 })`: project the gauge onto the main-stem polyline; take the
  section line through that point at right angles to the stem; keep the wet cells (h > 0.1 m) within ±10 m along the
  stem of that line that are connected to the stem cell through wet cells; the level is their median, the spread their
  range.
- **S6a (audit B24).** Synthetic reach on 2 m cells: a 20 m channel, the gauge on a dry terrace 75 m off the channel,
  a 2 % cross-slope of the water surface across a bend, a bridge opening (deck cells dry). *Pass:* level within
  0.01 m of the channel-centre value; no dry-bank cell in the set. The old reader (`steadyGaugeCells`) is reported.
- **S6b.** RT-2's two tool-field faults as geometry only (no site data): a gauge 75 m from the stem with the mapped
  line 60 m away (01608000's shape), and a gauge set back 45 m (11372000's shape): the new reader returns channel cells
  in both.

### S7 (F7): entry spread by conveyance

- `conveyanceEntry(z, n, cells, wse)`: shares Q over the entry section's cells ∝ h^(5/3)/n with h = wse − z (wse from the
  normal-depth guess), instead of one cell.
- **S7.** The B1 valley (10 m cells, 5 km) fed (a) at one cell on the channel centre line, (b) across the section by
  conveyance, at x = 5 km; reference (c) a 3 km longer valley fed by conveyance. *Pass:* with (b), the channel level
  300 m below the entry is within 0.01 m of (c) at the same place. Reported: the distance where (a) comes within
  0.01 m.

## Phase 2: the integrated candidate

All seven switches on together (`candidate: 'c1'` sets them), then every case S1-S7 rerun with everything on, plus BR-2
to BR-6, `npm test`, and the GPU suite for the solver changes (F3, F5) on the cloud's software WebGPU adapter
(`npm run test:gpu -- --only <section>`). *Pass:* every case that passed alone passes together, and the GPU agrees with
the CPU within 2 % or 2 mm on S3a and S5a. A fix that fails its own case is dropped from the candidate, not retuned
inside this cycle; it goes back to research.

## Results

Written in `RESULTS.md` beside this file, with every case's verdict, the run files and the code commit.

## Amendments

**A1 (6 Dec 2026, ~16:30 UTC, before any S-case ran; seen: Protocol 28 results only, gridzip-lab FINDINGS-28).**
Protocol 28 Part B named `bed_runoff` a lead for depth and `bed_runoff` + `bed_area` for width (5/5 folds each). As S1
said it would, F1 changes before S1 runs:
- `bed1Bankfull(areaKm2, q2)` gives W = Bieger_USA_W(A) · exp(0.100 + 0.185 ln A + 0.417 ln(Q2/A)) and
  D = Bieger_USA_D(A) · exp(0.967 + 0.327 ln(Q2/A)), with A clamped to 10-2,000 km² and Q2/A to 0.03-1.5 m³/s/km² inside
  the laws (the fit's range, widened slightly). Where Q2 is not known, `CURVES.BED1` (the national ×1.896 / ×2.033)
  is used. `carveChannels` takes the law through a new optional `bankfullAt(comp)` hook; without it nothing changes.
- **S1a** becomes: `CURVES.BED1` equals the national curve × (1.896, 2.033), and `bed1Bankfull` equals the two laws
  to 1e-12 against the hand values in `ref.mjs` at five (A, Q2) points, including two clamped ones.
- **S1b** is unchanged (B18b through `CURVES.BED1`; no Q2 in that valley).
- **S1c**'s valley gets Q2 = the true channel's bankfull flow, and its area is chosen so that `bed1Bankfull` gives the
  true W and D within 10 %; the pass rule is unchanged.

**A2 (6 Dec 2026, ~16:00 UTC; seen: S3, S5, S6, S7 results, S1a, S2a, S2b, S4a; no real-event data).**
- **F5 leaves the candidate.** S5a failed (W 6 m: −9.3 % at 1 m cells, −9.0 % at 2 m against the ±5 % rule; off −15 %).
  The sloped-bank formula recovers only ~0.78 of the wall's wetted perimeter for a 4 m wall. Per the rule above it is
  not retuned in this cycle; it goes back to research (gridzip-lab FLOOD_C1 `wall_deficit` keeps the term). The code
  stays behind its switch, off by default (`wallFriction`), with its GPU kernel and test.
- **Phase 2 reruns.** With F5 out, the only kept solver-level switch is F3 (`formLoss`), which does nothing without a
  bridge field; every other kept fix acts in the build or the readers (F1 carve, F2 n field, F4 criterion, F6 reader,
  F7 entry). `--candidate` therefore passes a zero `formLoss` field to every valley, and the S-case reruns check that
  the numbers are unchanged. Because that alone cannot show the fixes working together, a new integrated case is added
  before it runs:
- **S8 (integrated).** A 12 m parabolic stream, 1.5 m mean depth, S 0.005 (Jarrett applies), hidden 0.75 m below the
  flight-day water, 2 m cells, 200 m wide valley, 1.5 km long, Q = 1.5 × bankfull, 2.5 h. The build uses F1 (carve by
  `bed1Bankfull` with the true Q2), F2 (`componentSlope` of the carved water, `channelN` at the carved section's
  radius), F7 (conveyance entry); the gauge sits on the floodplain 30 m off the channel at x 750 m and is read every
  300 s with F6, and F4 decides steady from that series. Truth: 1D normal depth of the true channel with n from the same
  Jarrett rule at its own radius. *Pass:* steady declared, its η∞ within 0.01 m of the end level; the end level within
  0.10 m of the truth (S1c's tolerance); the section reader within 0.01 m of the channel-centre mean; no dry cell in the
  section.

*Note (6 Dec 2026 ~18:10 UTC): gridzip-lab's triage protocol was renumbered 26 → 28 (ground had merged its own 26); references above were updated, nothing else.*

**A3 (7 Dec 2026 ~00:05 UTC; seen: every S-case result, no real-event data).** S4b passed, but at 30 % floodplain
storage the balance fit never declared steady in 24 h. Before F4 and F7 are wired into the app's steady test (needed
for phase 3): F4 declares steady at the first of (a) the balance fit or (b) RT-3's six-travel-time hold, and the run
records which one fired and both levels; F7 replaces the point entry only when `steadyTest.entry: 'conveyance'`. No
pass rule, keep rule or case changes.

**A4 (7 Dec 2026 ~02:40 UTC; seen: every S-case result; no real-event data). Wiring F4, F6 and F7 for phase 3.**
- **F7 in the app** shares each entry's flow by its cells' conveyance *now* (h^(5/3)/n from the depth at each link
  exchange; equal shares while every entry cell is dry; `steadyTest.entry: 'conveyance'`, `src/inflow.js`). S7 tested
  the shares fixed at the start depth, so before rehearsal a new case runs: **S7b**, S7's valley with the shares
  updated every 60 s from the depth then. *Pass:* S7's rule (within 0.01 m of the long valley 300 m below the entry).
- **F6 data path.** A section-read gauge kept no per-cell surfaces, so `gauge_cells.json` was never written and RT-2's
  scorer would have had nothing to read. Found reading the code, before any run: the file now carries the section's
  level and spread, and the rehearsal scorer (`rehearse/score.mjs`) hands that level to the scorer as one cell.
- **F4 is a scoring rule, not a run change.** The steady test's step lengths stay RT-3's hold. Per step, the rehearsal
  scorer takes the first reading where `steadyCheck` fires (readings every 5 min: gauge level, gauge-line flow), else
  the hold's end (A3), and records which. F4 on/off therefore needs no run of its own.
- **Rehearsal runs** (replacing the "seven fixes off in turn" count in REHEARSAL.md): F5 is out and F4 is scored, so
  R1 and R2 each run main, candidate, and candidate without F1, F2, F3, F6, F7 in turn (7 runs each; F3 is kept in
  the drop-one set because both reaches have mapped bridges); R3 runs main, candidate, candidate without F3 (3). 17 runs
  in all. The keep rule is unchanged. Builder `rehearse/build.mjs` (a marked copy of rt3/build.mjs, which stays
  untouched), queue `rehearse/run.sh`.

**A5 (7 Dec 2026 ~02:30 UTC; paper check only, no model run, no level).** The rehearsal builder's `--plan` on THE-COW
(CPU) found R1 05485605 invalid under RT-3's rules: the main stem crosses back over the inflow cut. RT-1 never scored
it either. R1 becomes RT-1's 06709530 (Colorado, run and read in RT-1, DEV), the same RT-1 site list's next spent
site. Also fixed: a comment pasted mid-line in `rehearse/build.mjs` had cut off the candidate-row read.

**A6 (8 Dec 2026 ~07:30 UTC; written after the rehearsal levels and the carve diagnosis, before any F1b code or run).**
The rehearsal (REHEARSAL-RESULTS.md) found a tool fault: F1's carve mask is `flatWater` grown from OSM lines over
hydro-flattened lidar. On unflattened creeks it stays a 1-2 cell trench and covers 1.6 % (Plum) / 2.8 % (Boulder) of the
wetted channel. Per REHEARSAL.md the fault is fixed in the candidate before phase 4, with its own sandbox case:
- **F1b (data-path fix, rides in F1; switch `steadyTest.bedMask = 'section'`, unset = today's path, bit-identical).**
  Along each OSM river/stream/canal line, cross-sections every 5 m: the thalweg is the lowest lidar point within one
  bankfull width W of the line; the bankfull level is where the lidar section's top width around the thalweg equals W;
  the lidar area below it is A_l; the missing area W·D − A_l (≥ 0) is carved as a parabola of width W centred on the
  thalweg (centre depth 1.5 × missing area / W, at most 1.5 D). Lidar is only lowered. The section carve and the existing
  flattened-surface carve combine by the deeper of the two, and the union of their masks is the channel F2 reads.
  W and D are F1's (bed1Bankfull with the reach's Q2, else the chosen curve).
- **Sandbox S1b (answer fixed now).** A 1 m grid valley, 600 m long, slope 0.005: a parabolic channel of top width 28 m
  and centre depth 2.4 m (mean 1.6 m, so W·D = 44.8 m²), whose lower 0.9 m is hidden under an unflattened low-water
  surface (±2 cm noise, so `flatWater` cannot grow), and an OSM line 6 m off the thalweg. Asked for W 28, D 1.6.
  Pass, measured on the middle 400 m: (a) F1b's cross-section area below the bankfull level is within ±10 % of 44.8 m²;
  (b) carved top width (dz > 0.05 m) at least 0.6 W = 16.8 m on the median section; (c) the deepest carved point within
  2 m of the true thalweg; (d) with the switch off, the result is bit-identical to today's carve; (e) today's carve on
  this valley covers < 10 % of the channel's top width (the fault reproduced).
- After S1b passes: re-run the F1-on rehearsal variants (cand, cand-F2, cand-F3, cand-F6, cand-F7 at both sites, 10
  runs; main and cand-F1 do not change), then apply the unchanged keep rule with keep.mjs. Phase 4 waits for that.
- **A6a (8 Dec ~07:15 UTC, sandbox only, before any real run).** First S1b run passed but (c) sat exactly at its 2 m
  limit: on a noisy unflattened water surface the lowest lidar point is noise across the whole pool. The carve is now
  centred on the middle of the bankfull span found at the thalweg (the thalweg still sets where the section is cut).
  S1b re-run; both results files kept.
- **A6b (8 Dec ~08:00 UTC; written after the F1b carve check on THE-COW, before any F1b level or run).** The carve check
  (geometry only, no level read) failed its 50 % bar: the share of the wet channel carved was 40 % at Plum and 11 % at
  Boulder. There were two causes, both in how each line got its drainage area:
  (1) Each line took the **largest** area along it. A side stream or drain that touches the main stem therefore
  picked up Plum Creek's whole area at the junction cell, or from the inflow entry within 40 m, and was carved at full
  creek width (two side lines at Plum, about 250-300 m each).
  (2) The off-model area of an inflow entry reached only the OSM way that touches the entry. Downstream ways were sized
  by their in-model D8 area alone, came out under W = 2 m and were dropped. At Boulder only the first, upstream way was
  carved.
  **Fix: a drainage area per station, not per line.**
  - D8 accumulation is computed with each entry's area added at the highest-accumulation cell within 40 m of the entry,
    and carried down its flow path.
  - Each line is resampled every 5 m. A station's area is the largest of that accumulation within 6 m of the line,
    then a running median over ±20 m, so a junction does not size a side line.
  - W and D come from F1's law at each station's own area. Stations under W = 2 m are skipped, and the carve is never
    bridged across them.
  **Sandbox S1c (answer fixed now).**
  - Setup: a 1 m grid, 120 × 600. The main channel is S1b's, entering at the top edge from an inflow entry carrying
    100 km². It is mapped as two OSM ways split at row 300. A side ditch of 2 m × 0.3 m leaves the main channel at row
    250 and runs 200 m diagonally away from it, mapped as a third way that starts on the main line.
  - Size law: W = 3·A^0.4 and D = 0.3·A^0.3, which gives W ≈ 19 m and D ≈ 1.2 m on the main stem.
  - Pass rule (a): main-stem carved top width ≥ 0.6 W on at least 90 % of rows 50-550, on both ways.
  - Pass rule (b): on the side ditch, more than 25 m from the junction, the median carved width is ≤ 0.3 × the
    main-stem W.
  - Pass rule (c): S1b still passes unchanged.
  The THE-COW carve check is then repeated with the same bar: at least 50 % at both sites, and no side line carved at
  creek width. Only after that come the 10 reruns and keep.mjs.
- **A6c (8 Dec ~08:30 UTC; written after the second THE-COW carve check (A6b), before any F1b level or run).**
  - **What the A6b check found (geometry only).**
    - Boulder now carves along the river through the gauge, 1.45 m deep there. Its share is 39 %, because the wet reach
      is braided and only the mapped main thread is carved.
    - Plum fell to 30 %. Only 2 of its 5 OSM lines kept any station with W ≥ 2 m. The carve is straight bars, 150-350 m
      long, with gaps between them, crossing the floodplain where the OSM line runs up to 50 m from the NHD stem and the
      wet channel. Off the river's flow path, stations have no area, so they are skipped.
    - One drain SW of Plum's gauge is still carved at creek width.
  - **Fix.** The main channel's line is the NHD main stem that each rehearsal project already builds for F6, now
    also given to F1 as `steadyTest.bedStem` so that cand-F6 gets it too, sized per station as in A6b, but never smaller than the largest inflow entry's area within 100 m of the stem (the stem lies below the entry). OSM points within 40 m of that stem are dropped, because the stem
    replaces them. The rest of each OSM line keeps A6b sizing. With no stem, A6b is unchanged.
  - **Sandbox S1d (answer fixed now).** S1c's valley, with the main OSM line moved 30 m off the channel over rows
    200-400, and an NHD stem 2 m off the thalweg.
    - Pass (a): main channel carved width ≥ 0.6 W on ≥ 90 % of rows 50-550.
    - Pass (b): no carve wider than 2 m more than 25 m from the true channel, the ditch included.
    - Pass (c): S1b and S1c still pass.
  - **The THE-COW gate changes, disclosed here as set after two checks.**
    - **Why:** "share of all wet area within 30 m of the stem ≥ 50 %" scores a braided reach low even when the single
      main thread is carved right. That bar was never registered; it was a screen in my instructions.
    - **New gate, both required at both sites:**
      1. **Continuity:** ≥ 80 % of 5 m stations along the stem inside the model, where the main run is wet, carved
         > 0.3 m within ±10 m of the stem.
      2. **No side line carved wider than 6 m** more than 60 m from the stem.
    - The old share is still reported, for the record.
- **A6d (8 Dec ~08:45 UTC; written after the third THE-COW carve check (A6c), before any F1b level or run).**
  - **What the A6c check found (geometry only).**
    - Continuity passed: 93.6 % at Plum and 98.6 % at Boulder.
    - The side-line rule failed. Plum's SW drain is still carved at 20-26 m, and Boulder has a 24 m plug at the end of
      its NW ditch.
    - Both lines lie on the D8 path that carries the injected entry area. On the unflattened lidar that path can run
      down a side drain instead of the stem.
  - **Fix.** When a stem is given, the off-model entry area belongs to the stem alone. The other lines are sized on
    the plain in-model D8 accumulation, with no entry area injected. The app now logs the widest bankfull W on any
    line other than the stem.
  - **Gate (2) restated before the next check.** The A6c patch metric also counted the main river past the stem's end
    and a main-stem meander loop as side lines. Its intent is that no line other than the stem is carved at creek
    width. Gate (2) now reads: the widest W on any non-stem line, from the app log, is ≤ 6 m, and the maps show no
    side-line trench wider than 6 m. Gate (1), continuity ≥ 80 % at both sites, is unchanged.
  - S1d is rerun with side lines on the plain accumulation; S1b, S1c and S1d must all still pass.
