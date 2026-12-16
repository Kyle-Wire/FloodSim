# One-system sandbox: results

*10 Dec 2026, `results/2026-12-10T00-23-39Z.json`, 22 runs (11 cases × 2 outfall rules), CPU reference solver + SWMM,
code at the commit that added this file. Cases and pass rules: CASES.md, fixed first. Chart:
`python benchmarks/compound/chart.py <results> <png>`.*

## Verdict

| | Cases passed | What fails |
|---|---|---|
| FloodSim as on main (`tailwater: 'stage'`) | **3 of 11** (K2, K4, K5) | water from nowhere wherever the tide comes up a drain (K3, K6); the drain ignores the river in every river case (K8–K11); pipe books (K1, K7) |
| With the outfall switch (`tailwater: 'local'`, app input `localTail`) | **8 of 11** (K2–K6, K9–K11) | pipe books in K1 and K7; the river level behind the sill in K8 |

The interaction checks themselves, which is what the sandbox is for:

| Interaction | Main | With the switch |
|---|---|---|
| Tide spreads from the edge, flat (K1) | yes (3.8 mm bump from phantom water) | yes (within 3.4 mm) |
| Rain drains at low tide (K2) | yes, 100 % out | yes, 100 % out |
| Tide comes up a drain onto a dry street and settles at the tide (K3) | level right (1.500 m); the water is not taken from the channel | level 1.498 m; 1,118 m³ taken for 1,128 m³ gained |
| Flap gate holds the tide out (K4) | yes | yes |
| Rain behind a tide-locked gate ponds at the bowl level (K5, K7 at 2 h) | yes (1.203 m in the 1.197–1.205 band) | yes (same) |
| Gate opens as the tide falls and the street drains (K7 at 5 h) | yes | yes |
| Rain + high tide, open: settles at the tide (K6) | level right; water from nowhere | yes; 896 m³ taken for 920 m³ gained (A2) |
| River standing above the street comes up the drain (K8, K11) | **no: street dry beside a river 1.1 m above it** | yes: street within 6 mm of the river level |
| Rain behind a river-locked gate ponds (K9) | **no: drains into the higher river** | yes (1.203 m) |
| Rain + tide + river (K10) | **no** | yes: within 4 mm of the river level |

## Keep rule

"`local` is kept as a candidate if it passes every case that `stage` passes and at least K8–K10." It passes every
case `stage` passes, and K9 and K10. K8 fails as a case under both rules on its *first* check, the river level
against the sill formula (F32, below), which the switch does not touch; K8's own interaction check passes. **Kept as
a candidate** on that reading, said plainly: by the letter of the rule K8 is not a pass. It goes to the real-event
fast loop (FASTLOOP.md, variant CL); no default changes.

## What failed and what it means

- **K8, river level 1.94 m against 1.54 m from the sill formula (0.40 m high), under both rules.** A diagnostic run
  (D1, `COMPOUND_RAMP=1`, not a case) with 1:5 faces on the same crest gives 1.69 m. So about 0.25 m is the abrupt
  bed step at 2 m cells, and the rest is within what a real weir loses against the ideal formula. Passed to the river
  thread as a lead (FINDINGS F32). The reference stays as written.
- **K1 and K7, SWMM continuity over 1 %.** K7: −1.17 % of 223 m³ (both rules). K1: −26 % / −53 % of the 13 m³ that
  fills the pipe from the outfall when the tide is first put on it. Small volumes, but over the line as written, so
  they stand as fails. Not yet explained.
- **On main, K1 put 63 m³ of water on the channel with nothing flowing** (FINDINGS F30).

## Amendments (dated, after seeing what)

- **A1, 10 Dec 2026**, after the first two runs (K1, K3): SWMM's continuity percentage is scored only when SWMM
  routed at least 10 m³. K1's first result was −26 % of a few cubic metres. K1 still routes 13–35 m³ and still fails.
- **A2, 10 Dec 2026**, after all 22 runs: the no-water-from-nowhere reference is (water in the neighborhood + water
  in the pipe − rain), compared with what the coupler took from the outfall cell net of what it gave back. The first
  form subtracted SWMM's outfall volume from the rain, and SWMM counts backflow in that volume (F30), which made K6
  read 896 m³ taken against 1,129 m³ "gained". Measurements unchanged; rescored with `--rescore`.
- The expectation written before the runs ("on main, K1–K7 pass their level rules") held for the level rules. It did
  not foresee the K8 sill reference failing or the K1/K7 pipe books.

## Limits

One made-up scene, one pipe, 2 m cells, the CPU solver. The GPU path has the same exchange rule but has not run
these cases (`localTail` is wired in the app; `test:gpu` not run from the cloud). Nothing here is a real-storm test.

## 10 Dec 2026, second run: K12 and the start-up ramp (results/2026-12-10T14-45-00Z.json)

K12's answer was committed before it ran (CASES.md). First run, no ramp: FAIL under both rules, manhole head 1.917 m
('stage') and 1.932 m ('local') at 8 s against a 1.50 m tide.

**Amendment A3 (after seeing that):** `stageRamp` 900 s is on in every 'local' run, as the app now sets it with
`localTail`, and in K12 under 'stage'. Gated outfalls are not ramped. The first form ramped them too and K5 failed
(7.7 % of the rain left past the gate in the first 15 minutes); that form is dropped.

| rule | cases passing | still failing |
|---|---|---|
| 'stage' (main) | 3 of 12 | as before, plus K12 (backflow water from nowhere) |
| 'local' + ramp | 10 of 12 | K7 SWMM continuity −1.17 % (limit 1 %); K8 sill reference (F32) |

K1 and K7's earlier pipe-book fails were the start-up shock (K1 now passes; K7 is gated, so it keeps its 1.17 %).
Gated cases K4, K5, K7, K9 under 'local' were rerun after the gated rule; the other runs just before it, where the rule
changes nothing. The keep rule (every case passes under 'local') is still NOT met: `localTail` stays a candidate.

## 11 Dec 2026, third run (diagnostic): hot start and the shut-gate rule (results/2026-12-11T02-20-00Z-hot-hold.json)

The tidal thread fixed two pipe faults on its own sandbox (branch fu9288, 9d3e31a): pipes behind an open tidal outfall
start full (`toINP` option `hotStage`), and a tide-gated outlet is given the tide only while the node above it holds
water (SWMM books a stage held above a shut gate as stored water). Question written before the run: under 'local', does
a hot start do the ramp's job, and does the shut-gate rule on every gated outfall (new Coupler option `gateHold`, off
by default) clear K7's pipe books? Both switched on with `COMPOUND_HOT=1 COMPOUND_GATEHOLD=1`, ramp off.

| setting ('local') | cases passing | failing |
|---|---|---|
| ramp 900 s (kept, A3) | 10 of 12 | K7 SWMM continuity −1.172 %; K8 sill reference |
| hot start + gateHold, no ramp | 9 of 12 | K7 −1.157 %; K8; K12 manhole head 1.554 m at 4,936 s (limit 1.550) |

- **Hot start: no gain here.** The start-up surge is gone (no early peak), but a slow swing later in the run tops the
  line by 4 mm. The ramp stays the setting with `localTail`. With `shoreOutfalls` on, the app follows the tidal thread
  (hot start, no ramp); expect the same few-millimetre swing there.
- **Shut-gate rule: not K7's fault.** K7's manhole holds rain water behind the gate, so the rule never applies, and the
  books move by 0.015 points. K7's −1.2 % is still unexplained. `gateHold` stays off and unused by the app.
- Normal setting rechecked after the merge (K5, K7, K12 under 'local'): unchanged. `npm test`: all 60 suites pass.

## 11 Dec 2026, K13: a pipe buried under its outfall cell (results/2026-12-11T12-45-00Z-k13.json)

Answer in CASES.md before the run. 'stage' passes all five rules. 'local' passes the drain and loop rules (97.6 % of
the rain out, nothing taken back) but **fails SWMM continuity, −3.17 %**: 12 m³ stands in the pipe below the bed at the
end and about 7 m³ of it was never supplied (FINDINGS F34). The loop seen in the Linden run is not reproduced, because
this channel drains the discharge away. Count is now 'stage' 4 of 13, 'local' 10 of 13 (K7, K8, K13).

**K13 amended and fixed, same day (results/2026-12-11T13-20-00Z-k13-fix.json).** Amendment A5, after the first K13
run: the K13 outfall is now marked as placed on dry ground, not on mapped water, as in the real run it stands for
(its numbers under 'local' without the fix are unchanged: −3.172 %). With the buried-outfall rule (FINDINGS F34) K13
passes under 'local': 223 m³ out, nothing taken back, SWMM −0.018 %. The other twelve cases use an outfall on mapped
water, which the rule does not touch: 'local' is 11 of 13 (K7, K8 still fail), 'stage' 4 of 13.

## 11 Dec 2026, K14: off-site tide-gated outlet (results/2026-12-11T13-50-00Z-k14.json)

Answer in CASES.md before the run. Levels are right under both rules (locked at the bowl level 1.203 m at 2 h, dry at
5 h, surface books closed), but **SWMM continuity is −1.157 % under both, against the 1 % limit**: the same miss as K7,
about 2.6 m³ on 223 m³. So K7's pipe-book miss is not special to an outfall inside the area or to 'local'; it belongs
to a gate held shut by a stage while its manhole is full. The limit is not moved. Count: 'stage' 4 of 14, 'local' 11 of
14 (K7, K8, K14). The gate itself works, which is what the real-storm variant below relies on.

## Sheet case S1 (11 Dec 2026): pass

`node benchmarks/compound/sheet.mjs` (CPU, 2 min). Reference (separate 1-D local-inertial, 0.5 m cells) peak 1.400 m
at 130 m; FloodSim 1.400 m; front at 130 m 72.5 min vs 69.7 min. All three rules pass. Reading (as written in
CASES.md before the run): the solver carries a thin tide sheet over a flat street, so run CI's 0.17 m loss over the
last 130 m to 102nd St is water taken on the way (inlets to the free off-site outlets, storage, infiltration) or a
ground difference, not a slow solver. Not yet checked which. Paused here on Kyle's word (11 Dec 3:44 PM ET).
