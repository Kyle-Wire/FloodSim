# One-system sandbox: rain, drains, tide and river in one run

*Written 10 Dec 2026, before any case below was run. Each case fixes its expected answer and its pass rule here first;
`run.mjs` scores against this page and never changes it. Failures are results.*

Why: FloodSim's flood kinds were each built and unit-tested alone. This sandbox is the smallest place where all of them
meet, so it can say whether they act on each other the way water does: a high tide or a high river holding a storm
drain shut, water coming up a drain onto a dry street, rain that cannot leave. It runs on the CPU reference solver with
the production `Coupler`, `LinkHub`, `InflowLinks`, the `.inp` writer and SWMM, in about a minute, so every flood thread
can rerun it after any change (`node benchmarks/compound/run.mjs`).

## The scene (made up; 120 m × 80 m, 2 m cells, no infiltration)

- **Channel**: the southern 12 m (rows 0–5), bed falling east at 0.2 % from −0.76 m to −1.00 m, Manning 0.03. Its east
  end is the only open edge: the tide (one level) is held there. Walls elsewhere.
- **Berm**: rows 6–8 at 3.0 m. Nothing crosses it on the surface.
- **Neighborhood**: rows 9–39, a bowl z = 0.80 + 0.02 × max(|x − 60|, |y − 48|) m, Manning 0.02. Its lowest cells (the
  sag) are at 0.82 m. Rain falls only here (7,440 m²).
- **Drain**: one manhole at the sag (6 grates, invert −0.30 m), one 0.6 m pipe, 44 m, to an outfall in the channel
  (invert −0.60 m, marked as discharging to a stream). Full-pipe capacity about 0.5 m³/s. The pipe is the only path
  between the sag and the channel.
- **Scene B** adds a sill across the channel 30 m downstream of the outfall (two cells, crest +0.30 m) and a river
  flow of 30 m³/s entering at the west end. The sill makes the river stand high at the outfall whatever the tide does.

Rain where used: 30 mm in 1 h at a constant rate (223.2 m³), far under the pipe's capacity (0.062 m³/s).

## References (none uses the solver)

- **Bowl level for a volume, L(V)**: from the terrain array, the level at which Σ max(0, L − z) × 4 m² over the
  neighborhood equals V. For the rain volume it is about 1.21 m. The pipe and manhole hold up to 14 m³ of it, so the
  reference is the band [L(V − 14), L(V)].
- **River level at the outfall, scene B**: critical flow over the sill, q = Q / 12 m, h_c = (q²/g)^⅓, energy level
  E = 0.30 + 1.5 h_c; upstream depth h from h + q²/(2 g h²) = E − z_bed. For 30 m³/s: h_c 0.86 m, level about 1.54 m.

## Cases, expected answers and pass rules

All runs are 3 h unless stated. "Sag level" is the water level at the sag's lowest cell at the end; "dry" is under 1 cm.
Two-way exchange is on (water can come back up through the grates) as in the app.

| Case | Scene | Rain | Tide at the edge | River | Flap gate | Expected at the end | Pass |
|---|---|---|---|---|---|---|---|
| K1 still tide | A | none | +0.50 m | none | no | channel flat at +0.50 m, sag dry | channel within 5 mm everywhere, sag dry |
| K2 rain, low tide | A | yes | −0.80 m (below the outfall) | none | no | the sag drains | sag dry; at least 95 % of the rain has left through the outfall |
| K3 tide up the drain | A | none | +1.50 m | none | no | the tide comes up the pipe and stands in the sag at +1.50 m | sag level 1.50 ± 0.03 m |
| K4 tide, gated | A | none | +1.50 m | none | yes | the gate holds; sag dry | sag dry |
| K5 rain, tide-locked | A | yes | +1.50 m | none | yes | the rain cannot leave: sag level L(V) | sag level inside the band ± 0.02 m; under 2 % of the rain through the outfall |
| K6 rain + tide, open | A | yes | +1.50 m | none | no | sag settles at the tide, +1.50 m | sag level 1.50 ± 0.03 m; peak not under 1.47 m |
| K7 falling tide | A | yes | +1.50 m for 2 h, falling to −0.80 m by 3 h, held to 5 h (run 5 h) | none | yes | locked while the tide is above the pond, then drains | at 2 h: sag level inside the K5 band ± 0.02 m; at 5 h: sag dry |
| K8 river up the drain | B | none | +0.50 m (below the sag) | 30 m³/s | no | the river, not the tide, sets the outfall: sag fills to the river level at the outfall | river level at the outfall 1.54 ± 0.08 m (the reference); sag level within 0.05 m of the model's own river level at the outfall |
| K9 rain, river-locked | B | yes | +0.50 m | 30 m³/s | yes | as K5: the river holds the gate shut | sag level inside the band ± 0.02 m |
| K10 all three | B | yes | +0.50 m | 30 m³/s | no | sag settles at the river level at the outfall | sag level within 0.05 m of the model's river level at the outfall |
| K11 river, no tide edge | B, east edge a free outflow, no tide | none | none | 30 m³/s | no | as K8 | sag level within 0.05 m of the model's river level at the outfall |
| K12 shore outfall start-up (added 10 Dec, answer written before the run) | A | none | +1.50 m from t = 0, pipes start empty | none | no | as K3, and the empty pipe must not overshoot: the manhole head never rises above the level that drives it | sag level 1.50 ± 0.03 m at the end; manhole head at every 2 s exchange ≤ tide + 0.05 m; sag level at every sample ≤ 1.53 m |

Checks on every case:
- **Books**: the surface solver's own balance within 1e-6 (relative); SWMM's continuity error within 1 %.
- **No water from nowhere** (K3, K6, K8, K10, K11): the water that ends in the sag came up the pipe from the channel,
  so the channel cell at the outfall must have given it up. Pass: the volume the coupler took from the outfall's cell
  is within 10 % of (water in the neighborhood at the end + water left in the pipe − rain kept).
- **Superposition** (derived): K6's peak sag level ≥ the larger of K2's and K3's.

## What is run

Each case twice: `tailwater: 'stage'` (FloodSim as it is on main, 6a0a3ba: the outfall sees the single external level,
and only if it is a stream outfall) and `tailwater: 'local'` (the switch added with this sandbox: the outfall sees the
water on its own cell, and backflow is taken from that cell). With the switch off the coupler's behaviour must not
change (`tests/run-coupler-tests.mjs` passes unchanged).

**Expected before running**: on main, K1–K7 pass their level rules (the tide reaches stream outfalls), the
no-water-from-nowhere check fails wherever water comes up the drain (it is not taken from the channel), and K8–K11
fail (the outfall never sees the river). With `local`, all pass.

## Keep rule for the switch (one line)

`tailwater: 'local'` is kept as a candidate if it passes every case that `stage` passes and at least K8–K10; it then
goes to the real-event fast loop (FASTLOOP.md) before any default changes.


## K12 (10 Dec 2026)

The tidal thread's `shoreOutfalls` switch puts drain outfalls on open tidal water, and its first real run showed a
start-up shock: empty pipes take the full tide head at t = 0. They ramp the edge stage (`stageRamp`), which does nothing
under `tailwater: 'local'`. K12 is K3 with the manhole head read at every exchange, so both outfall rules are checked
for an overshoot. If 'local' fails it needs its own start-up treatment before the two switches run together.

## K13 (11 Dec 2026, answer written before the run)

From a real run (street ponding thread, project PLUVCB Linden S2, main c7a9722): with `localTail` a box-edge outfall
drawn on dry ground handled 11,230 m³ against 374 m³ without the switch and drew 1,750 m³ back up its pipe. Suspected
cause: the outfall's cell stands above its pipe invert. While the cell is dry the pipe falls free at its invert, so its
water is lifted onto higher ground for nothing; once that water ponds, the outfall feels it and takes it back: a loop.

K13 is K2 (rain only, low water, no tide edge, channel free to drain east) with the pipe buried: manhole invert
−1.30 m, outfall invert −1.60 m, under a channel bed at −0.88 m. Expected, from the terrain and volumes only:

- the sag is dry at the end (the manhole can still stand above the bed, so the drain works);
- at least 90 % of the rain (223 m³) leaves through the outfall (the pipe below the bed keeps about 14 m³);
- **no loop:** water taken back up the pipe from the outfall cell is under 2 % of the rain, and the gross volume
  through the outfall is under 1.1 × the rain;
- surface books and SWMM continuity as in every case.

Under 'stage' there is no level to feel (no tide), so the loop checks pass trivially; the case is aimed at 'local'.

## K14 (11 Dec 2026, answer written before the run)

From the Hamilton Beach probe and the sea-level thread's LaPlace runs: free off-site outlets below the tide carry tide
and rain out of the model. The tidal thread's `shoreOutfalls` switch ends such a pipe in the same water behind a flap
gate (`tideGate`, with its shut-gate stage rule). K14 is K7 (rain on a tide that holds at +1.50 m for 2 h, then falls
to −0.80 m by 3 h; 5 h run) with the outfall made that kind of outlet: off-site (no outfall cell inside the area),
gated, `tideGate`. Expected, under both outfall rules, as K7:

- at 2 h the sag is locked at the bowl level for the rain (the gate holds, nothing leaves);
- at 5 h the sag is dry (the rain left once the tide fell);
- SWMM continuity within 1 %, surface books closed.

## Sheet case S1 (11 Dec 2026, written before it ran): a tide sheet over a flat street

Why: at Hamilton Beach (run CI) the tide reached 1.41 m in a canal, but over the last 130 m of street the peak level
fell to 1.23 m and the sensor at 102nd St stayed dry. Is the solver slow over a thin sheet, or does something take the water?

Scene: a 20 m wide dead-end street, flat at 1.23 m, 140 m long, walls on three sides, open to a bay (bed −1 m) held at
`1.40 − 0.9·(1 − cos(2π(t − 2 h)/12.42 h))` m for 4 h (peak 1.40 m at 2 h; above the street for about 2.5 h).
Manning n 0.02, cells 2 m (the grid CI ran on). No rain, no drains, no infiltration.

Expected: a street with no sink fills to the tide. A separate 1-D local-inertial solver in the script (0.5 m cells,
written without the FloodSim solver) gives the reference peak level 130 m from the bay. (Changed before any result:
the first reference, an explicit zero-inertia scheme, needs a 4e-5 s step on a flat surface and never finished.)

Pass rules: (a) the reference peak at 130 m is within 0.02 m of 1.40 m (if not, the scene itself loses head and the
case says nothing); (b) FloodSim's peak level at 130 m is within 0.02 m of the reference; (c) FloodSim's front
(depth over 0.05 m) reaches 130 m no more than 10 minutes after the reference's.

Reading: pass means the solver carries a thin tide sheet, so CI's 0.17 m loss is water being taken on the way
(inlets to the free off-site outlets, storage inland, infiltration). Fail means a solver or thin-depth setting fault.
