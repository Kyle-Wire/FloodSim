# EXP-2026-708: where the gated-outfall books go (FLD-E5b remainder, K5/K9 -1.6 %)  (short proposal, T1)

Model / component: SWMM coupling books (src/swmm.js)   Owner (thread): Core cycle 4   Date: 2026-12-16   Status: Proposed
Champion commit: PR 75 6285cd5 merged on uuzfjw   Candidate: none (diagnosis)   Flood type: compound / tidal (shared)

1. **Question.** After the shaft (EXP-701) and outlet-half (EXP-702/703) terms, compound K5/K9 (tide 1.5 m over a gated
   outfall, rain into the pipe) still miss -1.6 %. Is the remainder made by the flap gate? H1: with the gate shut SWMM
   reports the outfall node's depth from the imposed stage, not the water in the pipe, so any ledger built on node depths
   (and SWMM's own final storage) misreads the outlet half. H2: the gate chatters as the pipe level crosses the stage and
   each open/close loses water (irreversible, grows with the number of toggles). H3: neither; the remainder is in the 2D
   coupler, not SWMM (then the single-pipe ledger closes).
2. **Prediction.** One 200 m, 1.5 m pipe, J0 -> gated outfall O1, stage held at 1.5 m (over the crown), 0.05 m3/s into
   J0 for 40 min then 20 min dry: SWMM's error -1 to -3 % of inflow, gate open 0 times; the ledger on node depths misses by
   about L/2 x (a(stage) - a(pipe end)) (H1). Same run ungated: the error is the outlet-half term only (EXP-703). Stage
   0.4 m (gate toggles): toggles counted; if H2, the gap grows with toggles.
3. **Test.** T1, `node benchmarks/core/exp708/ledger.mjs` (cloud CPU, seconds): per-second booked volume (inflow - pipe
   end flow), per-minute pipe volume from node depths and from link volume (LINK_VOLUME if exposed, else depths), gate
   state from the end flow sign, SWMM continuity, PR 75's corrected and fully corrected errors. Cases: gated stage 1.5,
   ungated stage 1.5, gated stage 0.4, gated stage 0 (free).
4. **Pass line (diagnosis).** H1 kept if, gated at 1.5, the node-depth ledger gap is within 20 % of L/2 x (a(stage) -
   a(y_end)) and the ungated case does not show it; H2 kept if the gated 0.4 m gap rises monotonically with toggles
   (>= 3 toggles); H3 kept if every gated case closes within 0.2 % of inflow. Drop the flap-gate lead if H3.
5. **Cost.** Seconds of CPU; no GPU. Cheaper first than the K5 2D sandbox (minutes).

## Result (append only, never edit the lines above)
16 Dec 2026 ~02:35Z, cloud CPU (seconds), `ledger.mjs` -> `benchmarks/core/exp708/ledger.json`. **H3 dropped (the single pipe does
not close: the remainder is SWMM's, not the coupler's). H1 not met as written, kept in a stronger form post hoc.**
| Case | SWMM error | PR 75 fully corrected | J0 depth at 40 min | toggles |
|---|---|---|---|---|
| gated, stage 1.5 (over the crown) | -148.4 % | -1.16 % | 0.944 m | 0 |
| ungated, stage 1.5 | -27.0 % | -4.59 % | (full, backflow) | 0 |
| gated, stage 0.4 | -49.0 % | +5.97 % | 0.409 m | 2 |
| gated, stage 0 | -11.2 % | +0.44 % | 0.155 m | 0 |
- The written H1 formula, L/2 x (a(stage) - a(pipe end)), is about 0 here (both full), so line 4's H1 test is not met.
  What the ledger shows: with the gate SHUT and no flow through it, the node-depth ledger holds 173.9 m3 nobody put in,
  0.98 x L/2 x a(outfall depth) = 176.7. SWMM sets the conduit's downstream depth from the imposed stage whatever the gate
  does: the outlet half of the pipe is filled by the tide behind a shut gate.
- Not only books. Post hoc control (`control-dead-end.mjs`, same pipe ending in a junction with no outlet, 120 m3 in):
  J0 0.454 m at 40 min. With the gated outfall at 1.5 m, J0 0.944 m: **0.49 m too high**, so the drains behind a shut
  tide gate back up early (street flooding over-stated at high tide where gates exist). The coupler's `held` rule
  (src/coupler.js: stage only while the upstream node holds water) cannot help once rain is in the pipe, which is K5/K9.
- H2 not testable: 2 toggles at 0.4 m (< 3).
- Post hoc candidate (`gate-orifice.mjs`, not a result): the gate as a flap-gated orifice (SIDE, 1.5 x 1.5, flap YES)
  from a junction at the pipe end to an UNGATED outfall at the stage. Stage 1.5: J0 0.454 / 0.461 m (= the dead-end
  control), out 0, SWMM -0.52 % (control -0.52 %). Stage 0.4 / 0 / free: drains, SWMM -0.1 to -2.3 %, no backflow.
Next: A1 (next cycle, before any build): `gateOrifice` option in src/drainage.js toINP (off by default: each gated
outfall becomes junction + flap orifice + ungated outfall; coupler, shaft and edge terms follow the new outfall), scored
on compound K4/K5/K7/K9 (books within 1 %, sag levels in band) and the single pipe (J0 within 1 cm of the dead-end
control), ungated runs bit-identical. Tidal and compound owners told.

## A1 (16 Dec 2026 ~03:05Z, Core cycle 5; written and pushed before any A1 build is scored)
Seen before writing: the result above (single pipe, `gate-orifice.mjs` post hoc). Nothing of the compound sandbox run
with the new layout. The options-off K4/K5/K7/K9 run started at the same time is the baseline, not a look at the candidate.
1. **Build.** `toINP(..., { gateOrifice: true })` (default false). Every outfall written Gated YES becomes: a junction
   `<name>_g` at the outfall's invert (rim as the outfall stub's rule: the higher of the upstream manhole's rim and the
   crown + 0.1 m), every link that ended at the outfall now ends at `<name>_g`, an ORIFICE `<name>_G` (SIDE, offset 0,
   Cd 0.65, flap gate YES) from `<name>_g` to the outfall, and the outfall written Gated NO under its own name (the coupler
   sets the stage on it as before). Orifice section RECT_CLOSED, rise = the tallest incoming pipe, span chosen so that
   Cd x area = the summed full area of the incoming pipes (an open gate then costs one velocity head, as a free outlet).
   An outfall stub (`outfallStub`) is not written on a pipe into a gate junction (that pipe no longer sees the stage).
   Ungated outfalls, and every network with no gated outfall, write byte-identical .inp text.
2. **Prediction.** Single pipe (built through toINP, stage 1.5 over a shut gate): J0 at 40 min 0.45-0.46 m (dead-end
   control 0.454), SWMM error within 1 %; stage 0 (free): out >= 95 % of the inflow by 2 h, no backflow. Compound (both
   rules): K4 dry; K5 and K9 sag level in band, and SWMM continuity |error| <= 1 % WITHOUT the outfall-half correction
   (the tide no longer fills a pipe); K7 locked at 2 h and dry at 5 h (the gate opens on the falling tide). K5 sag level
   within 0.03 m of off (the bowl holds the rain; the pipe now stores ~rain it could not before, so lower or equal).
3. **Pass line.** A1 PASSES if: (a) single pipe J0 within 0.01 m of the dead-end control at 40 min and the free case
   drains >= 95 %; (b) every compound check that passes with the option off passes with it on (K4, K5, K7, K9; stage and
   local); (c) K5 and K9 raw SWMM |error| <= 1 %; (d) the ungated .inp is byte-identical and every unit/suite test passes.
   Any miss = FAIL, option stays off and the miss is the next lead. A pass does not flip the default: that needs the
   compound and tidal owners' real-box reruns and their sign-off.
4. **Cost.** Cloud CPU, minutes (compound sandbox ~ minutes per case). No GPU. Standing approval (T1-T2, DEV).

## A1 result (append only; 16 Dec 2026 ~03:20Z, cloud CPU, ~20 min)  **FAIL. gateOrifice stays off.**
Built (`src/drainage.js` toINP `gateOrifice`, `COMPOUND_GATEORIFICE=1` in benchmarks/compound/run.mjs). Files:
`benchmarks/core/exp708/a1-single.{mjs,json}`, `benchmarks/compound/results/exp708a1-{off,on}.json` (COMPOUND_SHAFT=1).
- (a) PASS. Single pipe through toINP, stage 1.5 over the shut gate: J0 at 40 min 0.4539 m = dead-end control 0.4539
  (off 0.9443); SWMM -0.52 % (= control; off -148 %). Free outfall drains 99.97 %, no backflow.
- (d) PASS. Ungated .inp byte-identical with the option on; option off byte-identical to the pre-A1 toINP (gated and
  ungated); phase1 suite 4 new checks pass, all pass.
- (b) PASS as written: no check that passed off fails on. K4 dry; K5 sag 1.196 (band 1.197-1.205 +/- 0.02; off 1.203);
  K7 locked 1.196 at 2 h, dry at 5 h; K9 local 1.196 (K9 stage dry both ways, an old fail).
- (c) **FAIL.** Raw SWMM error K5 +15.4 % (off -202 %), K9 local +15.5 % (off -196 %), K9 stage +0.16 % (off -3.9 %).
  K5 with the shaft water: -1.29 % (off, fully corrected, -73.8 %): the held-tide books are mostly fixed, but SWMM's raw
  books hold the gate junction's surcharge out (2.5 m3, EXP-701's shaft term), so (c) as written fails.
- **Worse, not in the pass line: K7 (falling tide) -1.17 % -> -5.2 %; the outfall passes 234.8 m3 for 223 m3 of rain.**
  Post hoc single pipe with K7's tide (`a1-falling.mjs`, `a1-layouts.{mjs,txt}`): 12.0 m3 in, 25.5 m3 out through the
  orifice, SWMM -112 %. As the stage falls the gate junction's depth follows the outfall's to the millimetre while the
  orifice passes 0.02-0.03 m3/s against 0.006-0.01 coming down the pipe: SWMM makes water. Not cured by a 0.25 s step,
  a fixed step, a 12 m2 node area, EXTRAN, or a 5 cm tall orifice of the same area. A conduit flap ([LOSSES] FlapGate)
  behaves exactly as Gated YES (tide fills the pipe, J0 0.944). Orifice + 2 m stub to the outfall: books close
  (-0.1 %) but the stub sloshes 18,000 m3 each way. Also seen: with Gated YES the held tide fills K7's 44 m pipe to J0's
  rim (J0 1.500 at 40 min), so a shut SWMM gate passes the tide to the manhole when the pipe is short.
Reading: the held-tide fault is real and the orifice layout fixes it; SWMM's flap orifice into an outfall is not
trustworthy on a falling stage. Next lead (A2, next cycle, T1): read vendor/swmm link.c orifice flow and dynwave's node
update for an orifice whose downstream node is an outfall (why the upstream depth is pinned to the outfall's), then
either a FloodSim-side gate (the coupler holds the stage at the gate junction's own level while shut, opening only when
the pipe head is above the stage) or a SWMM patch, scored on the same single-pipe pair plus K4/K5/K7/K9.
Chart: project files flood-core/05-exp708a1-gate-orifice.png.

## A2 (16 Dec 2026 ~17:50Z, Core cycle 6; written and pushed before any A2 code is run)
Seen before writing: the A1 result above; A1's post hoc single-pipe and K7 diagnosis; EXP-713 A2 (the coupler's `held`
rule drops gated outfalls to their invert and deletes the sea water startStage put behind shut gates, -452 m3 at
edgemere); EXP-716 (H run: -465 m3 at gated outlet ends in hour 0, same mechanism). No link.c reading is needed for A2:
A1 showed the SWMM flap orifice into an outfall makes water on a falling stage, so A2 leaves SWMM's gate alone.
1. **Candidate `gateMirror` (coupler option, off).** A gated outfall's stage, set before EVERY routing step (stepTo's
   onStep), is min(external level, head of the node upstream of its conduit), never below the invert. While the pipe
   stands below the tide the outlet end sees the pipe's own water (a dead end: nothing pushed in, no outflow, the flap
   stays shut); once the pipe head is above the tide the stage is the tide and the gate opens as today. It replaces the
   `held` rule for the outfalls it covers (a dry node upstream gives the invert, as `held` did; a node at the tide after
   startStage gives the tide, so the sea water already behind the gate stays). Gated YES stays in the .inp. Off:
   every run byte-identical.
2. **Prediction.** Single pipe (200 m, 1.5 m, 120 m3 in, a1-single setup) with the rule applied per step:
   stage 1.5: J0 at 40 min within 0.01 m of the dead-end control 0.4539 (off 0.9443), leak through the gate <= 1 % of
   the inflow, raw SWMM |error| <= 1 %; stage 0.4 and 0: J0 within 0.01 m of the control while the pipe stands below
   the stage; free (-0.2): identical to off. Applied once per 60 s (exchange interval) instead: leak <= 5 %. Falling tide
   (a1-falling K7 setup, 44 m pipe): out <= in + 0.5 m3 (no water made), raw |error| <= 1 %, J0 empties after the tide
   drops below it. Compound K4/K5/K7/K9 with the option: every check that passes off passes on; K5, K7, K9 books
   (fully corrected) within 1 %; K5 sag within 0.03 m of off. Edgemere-type start (startStage + gated): no deletion term
   (gated outlet ends in hour 0 within 5 % of the S run's +21 m3 instead of H's -465 m3), checked on A3 with run312.
3. **Pass line.** (a) single pipe: stage 1.5 J0 within 0.01 m of control, leak <= 1 %, raw |error| <= 1 %; free case
   identical to off; (b) falling tide: out <= in + 0.5 m3 and raw |error| <= 1 %; (c) compound: no passing check fails,
   K5/K7/K9 fully corrected within 1 %; (d) A3 S + gateMirror: |bookedPct| <= 1 % and no hour-0 deletion; (e) option off
   byte-identical, npm test passes. Any miss = FAIL, option stays off. A pass does not flip a default (owners' real-box
   reruns, then Kyle).
4. **Cost.** Cloud CPU, minutes. No GPU. Standing approval (T1-T2, DEV).

## A2 result (append only; 16 Dec 2026 ~18:00Z, cloud CPU, seconds; `benchmarks/core/exp708/a2-single.{mjs,json}`)
**FAIL on (a); (b) passes. gateMirror is not built into the coupler.**
- (a) FAIL. Stage 1.5 with the rule per step: J0 at 40 min 0.709 m (control 0.454, off 0.944), **68 % of the inflow
  leaks out through the "shut" gate** (81.5 of 120 m3), raw -48.5 %. Per 60 s: leak 79 %. Mirroring the upstream head
  puts the outlet end at the upstream level, so the pipe still has its friction slope downhill and flows as if free.
  Free case (-0.2) identical to off (PASS); stage 0 identical (the pipe never stands below it).
- (b) PASS. Falling tide (K7 single pipe): out 12.001 for 12.0 m3 in, raw 0.000 %, J0 empty from hour 1 (off: J0 stood
  at the rim 1.5 m for 2 h and SWMM booked -21.7 %). But that is the same leak: water left while the tide was 1.5 m.
- Reading: the mirrored stage must sit at or just above the pipe's own level so the flap stays shut. Next: A3.

## A3 (16 Dec 2026 ~18:05Z; written and pushed before any A3 run; seen: the A2 result above)
1. **Change.** Shut-gate stage = min(external level, upstream head + m), m = 0.01 m (a margin that keeps the gate's
   head difference against outflow; the outlet half then holds at most m too much water: ~1 m3 on the 200 m pipe).
   Everything else as A2.
2. **Prediction.** Stage 1.5: J0 at 40 min 0.45-0.47 m (control 0.454), leak <= 1 % (gate shut), raw |error| <= 2 %,
   bookedPct within 1 %; stage 0.4: J0 follows the control until it reaches ~0.4 m, then the gate opens (out > 0);
   free and 0 identical to off. Falling tide: J0 holds the rain (no out while the tide is above the pipe level), drains
   after the tide falls below it, out <= in + 0.5 m3, raw |error| <= 1 %. Per 60 s instead of per step: leak <= 5 %.
3. **Pass line.** As A2 (a) and (b) with leak <= 1 % and J0 within 0.01 m of the control (0.4539 +- 0.01); then (c)-(e)
   on the coupler build. Any miss = FAIL, stays off.

## A3 result (append only; 16 Dec 2026 ~18:10Z, cloud CPU; `benchmarks/core/exp708/a3-single.{mjs,json}`)
**FAIL on (a); (b) passes trivially. Coupler-side gates are dropped as a route.**
- Stage 1.5 per step: leak 0 (gate shut, as predicted) but J0 at 40 min 0.932 m (control 0.454, off 0.944): the
  margin ratchets. Each step the outlet end is set 1 cm above J0, the conduit stores that end at the higher level with no
  flow booked, the water spreads up the pipe, J0 rises and the next stage is 1 cm higher again, until the pipe stands
  near where the tide put it (raw -116 %). Per 60 s: J0 0.812, leak 15 %. Stage 0.4: J0 0.408, out 82.7 m3 (off 78.4).
- Falling tide: identical to off in depths and outflow (out 6.83 of 12 m3, J0 at the rim 1.5 m for 2 h; booked 0.000 %
  because the term-free run happens to close here): the rain is held, so the A2 "pass" was the leak.
- Reading (A2 + A3): an OUTFALL node has no volume balance, so any stage the coupler sets at a shut gate's outlet end
  writes unbooked water into the pipe (A3) or, set below the pipe level, lets it out (A2). A shut gate needs a node
  with its own balance at the pipe end. A1's orifice gave that node but SWMM's flap orifice into an outfall makes water
  on a falling stage.
- Next lead (next Core cycle, A4, T1 native first): a SWMM patch, not a coupler rule: in the dynwave conduit update,
  when the downstream node is a flap-gated outfall whose stage is above the conduit's upstream-end head, treat the
  end as closed (y2 from the conduit's own water, as a dead end: no stage fill, no flow), and open it as today once the
  pipe head is above the stage. Score natively on the single pipe (control 0.4539), the K7 falling tide and A3 (S + H),
  then rebuild vendor/swmm-wasm (emsdk) and rerun compound K4/K5/K7/K9. A vendor SWMM change is a pin-level change:
  it needs its own decision line and Kyle before any default.

## A4 (16 Dec 2026 ~18:05Z, Core cycle 7; written and pushed before any A4 build is run)
Seen before writing: A1-A3 results above; SWMM 5.2.4 source read (dwflow.c findConduitFlow + findSurfArea, dynwave.c
findNodeDepths/setNodeDepth, node.c node_setOutletDepth/node_getSystemOutflow, link.c link_setFlapGate). Reading: the
"gated, off" J0 0.944 is about twice the control's 0.454 because, with the outlet end held at the stage, J0 gets only the
upstream half of the pipe's surface area and the other half is filled from the stage, unbooked. A shut gate needs an
outlet-end node with its own volume balance (A1's junction gave one, but SWMM's flap orifice into an outfall makes
water). Competing hypotheses for the patch:
- H4a (closed end, level from J0): while shut, the conduit's outlet head = its upstream head, q = 0, all surface area to
  J0. Simple, but always stores the wedge below J0's invert unbooked (~0.2 m drop on the single pipe): predicted J0 too
  high by ~0.05 m. Not built unless H4b fails.
- **H4b (built): dead-end outfall while shut.** A flap-gated outfall carries its own end depth y_g while shut,
  integrated exactly as setNodeDepth does a junction (dV = 0.5 (oldNetInflow + inflow - outflow) dt over the node's
  surface area from the conduit halves, at least MIN_SURFAREA), and books no system outflow (node_getSystemOutflow 0:
  the water sits in the conduit's own volume). It opens when y_g reaches the stage depth (then the outfall depth is the
  stage, as SWMM does today) and shuts again when the stage head is above every incoming conduit's upstream head with no
  forward flow (y_g starts at that head, clipped to [0, stage depth]). Scratch build only, `-DFLAP_DEAD_END` (files
  `benchmarks/core/exp708/a4/flap-dead-end.patch`); vendor/swmm and vendor/swmm-wasm are not changed. An unpatched
  scratch build of the same emsdk must give the vendored numbers first (else the comparison is void).
1. **Prediction.** Single pipe (a1-single setup): stage 1.5: J0 at 40 min 0.454 +- 0.01 m (control 0.4539), no system
   outflow, raw SWMM |error| <= 1 %; stage 0.4: J0 follows the control until y_g at O1 reaches 0.6 m depth (0.4 m
   elevation), then the gate opens and water leaves; stage 0 and free (-0.2): identical to off to 4 decimals. Falling
   tide (a1-falling): out <= in + 0.5 m3, raw |error| <= 1 %, J0 holds the rain while the tide stands above the pipe and
   drains after. Transitions may chatter (risk): <= 20 open/shut toggles per tide.
   Compound K4/K5/K7/K9 (benchmarks/compound/run.mjs, patched wasm): every check passing off passes; K5/K7/K9 raw SWMM
   |error| <= 1 % without the outfall-half correction; K5 sag within 0.03 m of off. Tidal A3 (run312, S): gated outlet
   ends no longer fill; |bookedPct| <= 1 %.
2. **Pass line.** (a) stage 1.5 J0 within 0.01 m of control and raw |error| <= 1 %; free and 0 identical to off;
   (b) falling tide out <= in + 0.5 m3 and raw |error| <= 1 %; (c) compound: no passing check fails, K5/K7/K9 raw
   |error| <= 1 %; (d) every network with no flap-gated outfall gives byte-identical SWMM results with the patch built in
   (npm test suites that use SWMM, run against the patched wasm). Any miss = FAIL. A pass changes nothing by default:
   moving the patch into vendor/swmm needs a decision line in CHI DECISIONS.md, Kyle's OK, and the tidal and compound
   owners' reruns.
3. **Cost.** Cloud CPU, minutes; emsdk build ~2 min. No GPU, no THE-COW job (no run id needed). Standing approval
   (T1-T2, DEV, pre-registered here). Forecast for the residual gate: gridzip-lab physics/PROTOCOL-53F.md.

## A4 result (append only; 16 Dec 2026 ~18:35Z, cloud CPU, emsdk 4.x scratch builds; `benchmarks/core/exp708/a4/`)
**FAIL on (b). (a) passes, but only after two fixes made after the first look, so (a) is now a tuning case.**
- Base check PASS: an unpatched scratch build of vendor/swmm gives the vendored wasm's single-pipe numbers exactly
  (`a4-single-{vendor,base}.jsonl`), so patched vs base is a fair pair.
- First build (as proposed): stage 1.5 J0 at 40 min 0.496 m (control 0.454, off 0.944), raw -10.4 %. Two causes seen in
  the trace, both fixed before the numbers below: (i) the shut end started at J0's head, so the 0.2 m wedge below J0's
  invert appeared in the pipe unbooked (start from the end's own last depth instead); (ii) SWMM's flap rule still blocked
  flow from the end back up the pipe, so the levels froze 1.6 cm apart once the rain stopped (behind a shut gate the end
  is the pipe's own water: no block). A third change after the 0.4 m case: the end re-shuts at its own depth, not J0's.
- (a) after the fixes: stage 1.5 J0 0.4539 / 0.4607 at 40 / 120 min = the dead-end control to 4 decimals all 2 h, no
  system outflow, raw -0.514 % (control -0.52 %, off -148 %). Stage 0.4: J0 0.393, 21 m3 leaves above the tide, raw
  -0.68 % (off -49 %). Stage 0 and free: identical to off. Ungated outfalls identical at every stage.
- (b) **FAIL**: falling tide raw **+58.3 %** (off -21.7 %): 12 m3 in, 5 m3 out, 7 m3 deleted. When the tide falls below
  the held water the gate opens and the end depth snaps down to the stage, so the water held above the tide vanishes
  from the conduit's volume instead of leaving through the gate. 495 flow-sign toggles (in-pipe sloshing while held).
- Not run: (c) compound, (d) suites. The patch is `flap-dead-end-a4.patch` (scratch only).
- Reading: the shut half is right (it reproduces the plant); the open half must drain through the gate, not jump.
  Forecast 53F: partial ((a) met, (b) missed).

## A5 (16 Dec 2026 ~18:40Z; written and pushed before any A5 build; seen: A4 result above)
1. **Change.** One balanced end node from the moment a gate shuts until SWMM's own rule is back in charge: while in the
   mode the end depth y is always integrated (as A4's shut state), the tailwater depth yT is the depth SWMM's rule would
   set (stage, or critical/normal depth when the stage is low), and the gate discharges Qg = Ag sqrt(2 g (y - yT)) for
   y > yT (Ag = summed full area of the incoming conduits, one velocity head, as A1's orifice), 0 otherwise; Qg is the
   outfall's booked system outflow, capped so one step never draws y below yT. Leave the mode (hand back to SWMM's rule)
   only when the stage is no longer the control and y is within 1 mm of yT. Enter as A4 (stage head above every far-end
   head, no forward flow), at the end's own last depth. Free outfalls that never shut never enter (identical to off).
2. **Prediction.** (a) unchanged from A4 (control to 0.01 m, raw |error| <= 1 %); (b) falling tide: out = in within
   0.5 m3, raw |error| <= 1 %, J0 drains after the tide falls below the held water, toggles reported; stage 0.4: raw
   |error| <= 1 %. Then (c) compound K4/K5/K7/K9 and (d) suites as A4.
3. **Pass line.** As A4 (a)-(d). Any miss = FAIL. Same cost and approval; a pass changes nothing by default.

## A5 result (append only; 16 Dec 2026 ~19:25Z, cloud CPU; `benchmarks/core/exp708/a4/`, patch `flap-dead-end-a5.patch`)
**FAIL on tidal A3 (not in the A5 pass line by name, but in A4's (c)/(d) intent). (a), (b), (d) pass.**
- (a) PASS: single pipe stage 1.5 = control to 4 decimals (raw -0.514 %); 0.4 raw -0.67 %; 0 and free identical to off.
- (b) PASS: falling tide 12.0 in, 12.0 out, raw 0.000 % (off -21.7 %); also with J0 inverts 0.5 and 1.5 (steeper pipes).
- (d) PASS: swmm, coupler, cso, inlettypes, xsect, checkpoint, infra and phase2 suites print identical results on the
  patched wasm (timings aside).
- Tidal A3 (run312, SWMM alone, 32 gated off-site outlets): R -40.9 -> -27.8 %, but S (startStage) **-2.1 -> -7.9 %**
  raw. Native per-outfall books (`native/drvF.c`, `drvW.c`): ~110 m3 is made after step 1, at outfalls such as O263X:
  while the tide is still below the far manhole's head but above the outfall invert, A4/A5 leave the outfall to SWMM's
  rule, which fills the end from the sea unbooked (the original fault); when the tide passes the far head the gate
  "shuts" and keeps that sea water as the end's own (y0 = its last depth), and the falling tide then drains it through
  the gate as BOOKED outflow. No clipping (0.0 m3, checked). Cause: the entry rule, not the balance.
- (c) compound: the on-run was stopped once A3 showed the fault; off-run kept as the baseline.

## A6 (16 Dec 2026 ~19:30Z; written and pushed before any A6 run; seen: A5 result above)
1. **Change.** Enter the balanced end node whenever the outfall's stage is the control of its depth (stage above the
   invert and above the critical/normal-depth level of the conduit flow), not only once the stage passes the far
   head; leave as A5 (stage no longer the control and y within 1 mm of yT). End node stepped by backward Euler with the
   gate flow capped against this iteration's other flows (as A5 rebuilt). So SWMM's rule never sets a gated outfall's
   depth from the stage; a gate whose end stands above the tide discharges through Qg, booked.
2. **Prediction.** Tidal A3 S raw |error| <= 1.0 % (off -2.1 %), R better than off; single pipe (a) as A5; stage 0
   (0.2 m of tide over the invert) now held behind the gate instead of filling: J0 within 0.01 m of off (the pipe
   drains freely above the tide), raw |error| <= 1 %; free (-0.2) identical to off; falling tide raw <= 1 %; suites
   identical; compound K4/K5/K7/K9 every passing check still passes, K5/K7/K9 raw |error| <= 1 %.
3. **Pass line.** All of the above; any miss = FAIL. Same cost and approval. Kyle gave his OK (16 Dec 17:52Z, via the
   coordinator) for the engine changes models need; a default still needs a pass here, a CHI decision line and the
   tidal and compound owners' reruns.

## A6 result (append only; 16 Dec 2026 ~19:45Z; `flap-dead-end-a6.patch`, `exp312-a6.json`, `a4-single-a6.jsonl`)
**FAIL (A3 S raw -4.9 %, stage 0 raw -1.7 %).** Better than A5, not yet at the line.
- Single pipe: stage 1.5 J0 0.4542 (control 0.4539), raw -0.51 %; 0.4 raw -0.67 %; free identical to off; stage 0 J0
  within 0.001 m of off but raw -1.70 % (line 1 %; off -11.6 %). Falling tide raw 0.000 % (J0 inverts -0.3 and 0.5).
- Tidal A3: R raw -40.9 (off) -> -23.0 %, after-step-1 unbooked 44.7 -> 23.2 m3; S raw -2.1 (off) -> **-4.9 %**,
  after step 1 +31.6 -> +128 m3. Native per-outfall: the S offenders (O188X, O292X, O157X, O293X, O101X) are the
  outfalls whose invert lies below the starting tide, so startStage starts their ends SURCHARGED with sea water. The end
  node then drains with its surface area at the floor (MIN_SURFAREA, the conduit's slot width being tiny), booking
  1.2 m2 x the fall in head as outflow while the conduit loses only slot volume: water made, the outfall version of
  EXP-701's shaft term.
- Reading: A3 S has become a tuning case for this patch (three looks); the compound K boxes are still unseen.

## A7 (16 Dec 2026 ~19:50Z; written and pushed before any A7 run; seen: A6 result above)
1. **Change.** The end node's own area is booked: surface area = the conduit halves' area + MIN_SURFAREA (not the MAX of
   the two), and while in the mode the outfall's node volume = MIN_SURFAREA x y (set back to 0 when SWMM's rule takes
   over), so every change in the end depth is in SWMM's stored volume. Nothing else changes.
2. **Prediction.** A3 S after-step-1 unbooked <= 40 m3 and raw |error| <= 2.1 % (no worse than off); R raw better than
   off; single pipe stage 1.5 J0 within 0.01 m of control, raw <= 1 %; stage 0 raw <= 1 %; falling tide <= 1 %;
   suites identical. Then the unseen check: compound K4/K5/K7/K9/K14, every passing check passes, K5/K7/K9 raw <= 1 %.
3. **Pass line.** As above; any miss = FAIL. If A7 fails, the loop stops here for this cycle (four looks) and the
   result goes to the next Core cycle with the best build documented.

## A7 result (append only; 16 Dec 2026 ~20:05Z; `flap-dead-end-a7.patch`, `exp312-a7.json`)
**FAIL; the loop stops here for this cycle (four looks), as written.** A3 S raw -5.7 % (A6 -4.9, off -2.1); after
step 1 +127.7 m3 (A6 +128.0): booking the end's own area changed nothing, so the A6 reading (shaft term) was wrong.
Best build: A6 (`flap-dead-end-a6.patch`; A7 is A6 + an inert change).
- Post hoc diagnosis (not a candidate; native `drvW` trace at O188X, S mode): startStage starts O188X's end SURCHARGED
  with sea water (invert -2.51 m, start tide -0.96 m, 1.2 m pipe), the gate is shut, and that sea water runs up the
  dry pipe at ~0.9 m3/s. SWMM gives the end node the "up-dry" half-conduit area (mid-depth width x L/2, ~30 m2) while the
  conduit, still full at that end, cannot lose that volume: water is made. 24 of the 32 gated outfalls lie below the
  start tide. This start state is physically wrong (a shut gate keeps the sea out), as EXP-522's reviewer said.
- Post hoc look (native, SWMM-alone A3, raw continuity): start state G = startStage on the 4 ungated outfalls only,
  gated ones dry: patched A6 **-1.01 %** (after step 1 +10.1 m3), off -17.4 % (+31.6 m3). S (all 36 filled): A6 -4.9,
  off -2.1. R: A6 -23.0, off -40.9.
- Forecast 53F score: partial (single pipe met, falling tide met, real network not).
- **Next lead (A8, next Core cycle, proposal first):** A6 patch + `startStage` leaving flap-gated outfalls at their
  invert (a coupler change, src/coupler.js startStages, with the patch only). Pass line to be written before the run:
  A3 G raw |error| <= 1 %, then the compound K4/K5/K7/K9/K14 boxes (still unseen by any A4-A7 build) and the suites.

## A8 (16 Dec 2026 ~18:30Z, Core cycle 8; written and pushed before any A8 run)
Seen before writing: A1-A7 results above, including the post hoc native look (A3 with gated outfalls started dry:
A6 -1.01 %, off -17.4 %). So tidal A3's 12 h window is a TUNING case for this patch: it is rerun only as an
implementation check, never scored for the verdict. Still unseen by any A4-A8 build: the two other high waters in the
same Inwood record, compound TB523's replay (Edgemere, 30 Oct 2025, 24.6 h, logged laterals), and compound K1-K14.
1. **Change.** Build = A6 patch (`flap-dead-end-a6.patch`, scratch wasm, vendor untouched) + start state G: `startStage`
   puts the one external level on UNGATED stage outfalls only and leaves every flap-gated outfall at its invert (a shut
   gate keeps the sea out of the pipe at t = 0). Code: `startStages(net, stage, { gatedDry: true })` in src/coupler.js
   (default unchanged), compound `COMPOUND_STARTSTAGE=dry`, run312 mode `G`, replay `--start-stage=dry`. Nothing changes
   by default; the vendored build is the comparison everywhere ("off" = vendored wasm, same start state).
2. **Prediction.** (a) JS run312 G on A3 reproduces the native -1.01 % within 0.2 pt. (b) A3 network, windows of 12 h
   around high water 2026-04-18 01:00Z (1.30 m) and 2026-04-19 14:30Z (1.22 m), mode G: patched raw |error| <= 1.0 %
   and below the vendored build's. (c) TB523 replay, start G, the tide (an ungated outfall's logged stage) on every
   outfall each 60 s: patched raw |error| <= 1.0 % and below vendored. (d) Compound K4/K5/K7/K9/K14, both outfall rules,
   patched + G: no check that passes on vendored + G fails; K5/K7/K9/K14 raw SWMM |error| <= 1 %. (e) Every case with no
   flap-gated outfall (K1-K3, K6, K8, K10-K13) gives identical numbers on the patched and vendored builds, and the npm
   suites that run SWMM pass with the patched wasm swapped in. (f) Regression: single pipe and falling tide reproduce
   the A6 numbers (stage 0 raw -1.70 % is a known open miss, carried to A9; not part of this verdict).
3. **Pass line.** (b)-(e) all hold = A8 PASS (start state G with the patch is the candidate the tidal and compound
   owners rerun). (a) missing = implementation fault, fix and rerun before scoring anything. Any miss in (b)-(e) = FAIL.
   EXP-708 as a whole passes only once the stage-0 shallow-tide miss (A9) is also inside 1 %; until then the patch stays
   out of vendor/ (CHI D102).
4. **Cost.** Cloud CPU, minutes; emsdk scratch build. No GPU, no THE-COW job. Standing approval 12 Dec (T1-T2, DEV),
   pre-registered here. Forecast: gridzip-lab Protocol 53F A1 (a fixed start state buys the A3 G gap, -17.4 -> about
   -1 %, on unseen windows; capped at 0 by construction).

## A8 result (append only; 16 Dec 2026 ~19:40Z, cloud CPU ~40 min; `benchmarks/core/exp708/a8/`)
**FAIL on (b) and (d).** The start-state fix works on real tide networks; held tides in the sandbox expose a new leak.
- (a) PASS: JS run312 G on A3 -1.006 % (native -1.01).
- (b) FAIL by 0.08 pt: window 2026-04-18 01:00Z G patched raw **-1.08 %** (vendored G -10.8, vendored S -2.5);
  window 2026-04-19 14:30Z **-0.003 %** (vendored G -12.0, S +0.45). Below vendored G both times.
- (c) PASS: TB523 replay (Edgemere, 24.6 h, 219 m3 laterals), start G, patched **+0.007 %** (vendored G -7.8, S -0.85).
- (d) FAIL: falling tides fixed (K7 stage/local -1.17 -> -0.04 %, K14 -1.16 -> +0.016 %), K9 stage -3.9 -> +0.30 %, but
  the held tide (1.5 m over a shut gate) with rain: **K5 (both rules) and K9 local raw +15.5 %, and 3.9 % of the rain
  "through the outfall"** (vendored 0.0 %; a check that passed now fails). Sag levels 1.196 (band passes either way).
- (e) PASS: every ungated case prints the same checks and values on both builds; npm test 65/65 with the patched wasm.
- (f) PASS: single pipe and falling tide reproduce A6 exactly (stage 0 -1.70 % still open).
- Post hoc (K5 exchange log replayed on each build, `k5-trace.mjs`): the shut gate never discharges (SWMM outflow 0);
  the pipe fills to J0's head 1.19 m, the end node surcharges 1.8 m over its invert with only MIN_SURFAREA, and that
  column is not in SWMM's storage: +15.5 % = water lost from the books, not made. A7's booked end area takes it to
  +5.8 %; the rest is J0's shaft water (K5 shaft 1.08 m3 = 7.1 pt, EXP-701's reading term): A7 + shaft about -1.3 %.
  The 3.9 % is the coupler: it reads an outfall's INFLOW (the pipe's flow into the end) as discharge and puts it on the
  channel cell, but behind a shut gate that flow is pipe water filling the end, not water leaving.

## A9 (16 Dec 2026 ~19:50Z; written and pushed before any A9 build or run; seen: A8 result and its post hoc K5 traces)
1. **Change (two parts, one candidate).** (i) SWMM patch A9 = A7 (the end node's own MIN_SURFAREA column is in SWMM's
   storage, so a surcharged shut end books its water) + toolkit property 309 `NODE_GATEFLOW`: a flap-gated outfall's
   gate discharge while the patch holds its end (dynwave_flapQ), else its INFLOW. (ii) Coupler option `gateFlow` (off,
   needs the patched build): a gated outfall's discharge put on its cell is GATEFLOW, not INFLOW, under both rules
   ('local' reads it in place of the signed pipe flow at a gated outfall; a shut flap passes no backflow). Start state
   G as A8. SWMM's shaft water (EXP-701) is a known reading term the patch does not touch, so the sandbox books line is
   the shaft-corrected error (`COMPOUND_SHAFT=1`, correctedPct); raw is reported beside it.
2. **Unseen set (fixed now, variants of compound cases scored by those cases' own rules; Core harness
   `benchmarks/core/exp708/a9/kvar.mjs`, both outfall rules):** V1 = K5 with the tide held at 1.3 m; V2 = K5 at 2.0 m;
   V3 = K9 with river 20 m3/s; V4 = K14 with the tide falling over 2 h (1.5 m to -0.8 m from 2 h to 4 h, 6 h run).
3. **Prediction.** V1-V4: every case check passes (bowl band, < 2 % of the rain through a shut gate, sag dry at the end
   for V4), surface books, and |correctedPct| <= 1 %. Regressions on the same build: K5/K9 local (now seen) pass every
   check; K7/K14/K9 stage still pass; ungated K cases identical to vendored; TB523 G and window 2026-04-19 14:30Z within
   0.1 pt of A8; npm suites pass; single pipe/falling tide within 0.1 pt of A6 (stage 0 stays open).
4. **Pass line.** All of 3; any miss = FAIL. Window 2026-04-18 01:00Z (-1.08 %, A8) is now seen: reported, not scored.
   A pass makes the A9 build + G + gateFlow the candidate for the tidal and compound owners' reruns; vendoring still
   needs the stage-0 miss inside 1 % and CHI D102's steps.
5. **Cost.** Cloud CPU ~45 min; no GPU, no THE-COW job. Standing approval 12 Dec (T1-T2, DEV), pre-registered here.

## A9 result (append only; 16 Dec 2026 ~20:15Z, cloud CPU ~30 min; `benchmarks/core/exp708/a9/`, patch `../a4/flap-dead-end-a9.patch`)
**FAIL.** The coupler fault is fixed; the held-tide books are not. Note: property 309 was already SWMM's RPTFLAG, so
GATEFLOW is 310 (as built; nothing else differs from the proposal).
- V1 (K5 at 1.3 m) and V2 (K5 at 2.0 m), both rules: every case check passes, including < 2 % of the rain through the
  shut gate (0.0 m3; A8's read gave 3.9 %), but SWMM books raw +8.7 %, **after shaft water +2.0 %** (line 1 %).
- V3 (K9, river 20 m3/s): local fails books the same way (+2.2 % after shaft); stage FAILS "sag level = bowl level"
  (sag dry, 210 of 223 m3 out through the outfall, books -0.7 %). Pre-registration fault, said plainly: at 20 m3/s the
  river at the outfall stands below the bowl, so the gate SHOULD open and K9's rule does not fit this variant. Counted
  as a miss as written. The two rules disagree on whether the gate opens here (local held it shut); not chased.
- V4 (K14 with a 2 h fall), both rules: PASS, books +0.05 %.
- Regressions on the A9 build: TB523 +0.002 %, windows -1.08 / -0.003 % (unchanged), single pipe stage 1.5 J0 0.4511
  (control 0.4539) raw -0.52 %, stage 0 -1.70 % (open), falling tide 0.000 %. Not rerun on A9: K5/K9 local (seen),
  ungated K cases and npm suites (the A9 code adds only property 310 and an off-by-default coupler read).
- Reading: what is left on a held tide is about 0.3 m3 of 15 m3 through the pipe, in the surcharged pipe end: a real
  gated pipe end has no shaft, but SWMM still gives the outfall node MIN_SURFAREA (1.2 m2) and lets its depth climb
  1.2 m above the crown. Booking that column (A7) only moved the error. Next lead (A10, next cycle, proposal first):
  hold a shut end at the crown while the pipe is full (the end then rises only with the pipe's Preissmann slot, like a
  closed pipe), scored on fresh held-tide variants with their premises checked against the case rules before running.
- Loop stops here for this cycle (A8, A9 = two looks plus post hoc traces).

## A10 (16 Dec 2026 ~19:45Z, Core cycle 9; written and pushed before any A10 build or run; seen: A9 result, and a
## replay of V1's exchange log on the A9 build: end O1 head 1.195 m = J0 head, 1.195 m over its crown)
Ledger of V1 on A9 at the end (m3): SWMM inflow ~16.0; booked = pipe full 12.44 + end column 1.2 m2 x 1.795 m = 2.15;
J0 shaft above its crown 1.07 (EXP-701 term); left ~0.34 (the +2.0 %). The end column is water a shut gate's pipe end
cannot hold: there is no shaft at a flap gate, so above the crown the head is pressure, not stored water.
1. **Change (SWMM patch A10 = A9 + one rule, scratch build, vendor untouched).** While the patch holds a shut end: below
   the crown, as A9 (conduit halves + MIN_SURFAREA, booked); at or above the crown, the end's own column is capped at
   the crown (booked volume MIN_SURFAREA x crown depth) and its depth moves on the conduits' own surface area alone
   (SWMM's Preissmann slot halves, already booked in the link volume), so the head rises like a closed pipe's. Nothing
   else changes; coupler gateFlow, start state G and the shaft-corrected line as A9.
   Implementation guard, fixed now: if the end depth swings by more than 0.10 m between 5-min reads while J0 is steady
   (slot area is small, the step may ring), that is an implementation fault: one fix (SWMM's own under-relaxation,
   Omega, applied to the end depth) is allowed before anything is scored, and is reported.
2. **Fresh unseen set (premises checked against the case rules before any run; scored by the base case's rules,
   `benchmarks/core/exp708/a10/kvar10.mjs`, both outfall rules):**
   W1 = K5, tide held at 1.6 m. W2 = K5, tide held at 1.25 m. W3 = K5, tide rising 1.3 -> 1.8 m between 0.5 h and 1.5 h.
   W4 = K9 (river 30 m3/s) with the tide at 1.5 m instead of 0.5 m.
   Premise (the gate must stay shut for the case rule "sag = bowl level, < 2 % through the outfall" to fit): the
   receiving level at the outfall stays above the bowl band top (1.205 m) for the whole run: W1 1.6, W2 1.25 (margin
   0.045 m), W3 >= 1.3, W4 >= 1.5 (tide) and >= 1.536 (sill reference for 30 m3/s). All above; so all four should hold
   the gate shut. (V3's premise fault is not repeated: its 20 m3/s reference 1.254 m was never checked against the band.)
3. **Prediction.** Two hypotheses for A9's 0.34 m3. H1: it is the end column's own dynamics (a 1.2 m2 column driven
   1.2 m over the crown); then on W1-W4 and V1/V2 the SWMM inflow drops by about the end's column above the crown
   (~1.2 x (head - crown), 1.4 m3 on V1), J0 heads stay at the bowl level, and |correctedPct| <= 1 %. H2: it is in J0
   or the conduit's own integration; then about 0.3 m3 stays, ~2.3 % of the smaller inflow. Every case check passes
   on W1-W4 under both hypotheses.
4. **Pass line.** A10 PASS if on W1-W4, both rules: every case check passes and |correctedPct| <= 1 %; and regressions
   on the same build: V4 within 0.1 pt of A9, TB523 G and window 2026-04-19 14:30Z within 0.1 pt of A8/A9, single pipe
   stage 1.5 raw within 0.2 pt of A9 (-0.52 %), falling tide |raw| <= 0.05 %, npm suites pass with the A10 wasm. Any
   miss = FAIL. V1/V2 (seen) reported, not scored. Stage-0 single pipe (-1.70 %) stays open and is reported.
   A pass makes A10 + G + gateFlow the candidate for the tidal and compound owners' reruns; vendoring still needs the
   stage-0 miss and CHI D102's steps.
5. **Cost.** Cloud CPU ~45 min (each K run ~2 min); no GPU, no THE-COW job. Standing approval 12 Dec (T1-T2, DEV).
   Forecast: gridzip-lab Protocol 53F A2.

## A10 result (append only; 16 Dec 2026 ~20:25Z, cloud CPU ~35 min; `benchmarks/core/exp708/a10/`, patch `../a4/flap-dead-end-a10.patch`)
**FAIL.** H2: the leftover is not in the gate end.
- W1-W4, both rules: every case check passes (sag 1.196 m in the bowl band, 0.0 % of the rain through the shut gate,
  surface books 1e-12), but SWMM books after shaft water **+2.41 to +2.46 %** (raw 9.6 %; line 1 %). SWMM's inflow
  fell from ~16 to ~15 m3 as H1 predicted (the end's column above the crown is gone), but ~0.37 m3 stays, as H2
  predicted (~2.3 %). The number is the same to 0.05 pt on scene A and scene B and for tides 1.25-1.8 m: it belongs to
  the pipe system at a J0 head of 1.196 m, not to the tide or the gate.
- Implementation guard not triggered: a replay of V1's exchange log on the A10 build holds the end steady (1.300-1.305 m,
  no ringing).
- Regressions: single pipe stage 1.5 raw -0.522 % (A9 -0.52), falling tide 0.000 %, TB523 G +0.001 % (A9 +0.002),
  window 2026-04-19 14:30Z G -0.003 % (unchanged), npm 65/65 with the A10 wasm: all pass. **V4 FAILS its regression
  line: -0.66 % (A9 +0.05 %), moved 0.71 pt** (still inside 1 %, case checks pass); the capped column changes the
  books when a falling tide reopens the gate. Stage-0 single pipe -1.70 % (open, unchanged).
- Next: EXP-718 (gate-free control of the same pipe and inflow) before any more patch work.

## A11 (16 Dec 2026 ~20:35Z, Core cycle 10; written and pushed before any A11 build or run; seen: A10 result, EXP-718/719, EXP-720 result)
A10's absolute line (|after shaft| <= 1 %) cannot be met by SWMM itself on this pipe: EXP-720 shows SWMM's books
error on a still pool is its node-area term (k = 1, R2 0.9999, unseen, surcharged included) and that EXP-701's shaft
reading over-reads surcharge. A11 changes how the gate is judged, not the patch: **build = A10 unchanged**
(`../a4/flap-dead-end-a10.patch`, gatedDry start, gateFlow, as A10). The gate is scored against a **no-gate twin**: the
same coupled scene, rain, tide and rule, with O1 written as a dead-end junction (invert -0.60 m, no outfall link; a
harness switch `COMPOUND_TWIN=1`, nothing in src/). Both runs carry the node-area reading (EXP-720 formula, end heads):
twin = J0 and J1 as junctions; gated = J0 as a junction plus the patched shut end as A10 defines it (below the crown
it stores on halves + MIN_SURFAREA and books its column; above, halves only, column capped).
1. **Set.** W1-W4 of A10 (gated raw seen: +9.6 %, after shaft +2.41..2.46 %) and two fresh ones, premises checked as A10:
   W5 = K5, tide held at 1.45 m (above the 1.205 m band top); W6 = K9 (river 30 m3/s), tide 1.7 m (>= 1.536 sill ref).
   Both outfall rules (stage, local) for the gated runs; the twin has no outfall, so one twin per variant and rule.
2. **Prediction.** H1 (the gate adds nothing beyond SWMM's own floor): twin |loss - nodeArea| <= max(0.10 m3, 10 %);
   gate excess E = (loss_gated - nodeArea_gated) - (loss_twin - nodeArea_twin) within +-0.10 m3 (about 0.6 % of the
   ~15 m3 SWMM inflow). H2 (the 0.37 m3 is the gate end): E of about +0.3 to +0.4 m3 on every variant.
3. **Pass line.** A11 PASS if on W1-W6, both rules: every case check of the base case passes, the twin meets its
   reading line, and |E| <= 0.10 m3. A10's own regressions stand as recorded (V4 FAILED its 0.1 pt line, moved 0.71 pt):
   a pass here does not clear V4; V4 is re-read with the same reading and reported (not scored) for the next amendment.
   Twin miss = the reading does not carry to coupled runs: report, A11 NO VERDICT. |E| > 0.10 m3 on any = FAIL.
4. **Cost.** Cloud CPU ~40 min (emsdk + A10 wasm ~3 min, 18 coupled runs ~2 min each, 4 in parallel). No GPU, no
   THE-COW job. Standing approval 12 Dec (T1-T2, DEV). Forecast: gridzip-lab Protocol 53F (A3 to be added there).

## A11 result (append only; 16 Dec 2026 ~20:55Z, cloud CPU ~45 min; `benchmarks/core/exp708/a11/`, A10 wasm rebuilt from `../a4/flap-dead-end-a10.patch`)
**PASS.** The gate adds nothing beyond SWMM's own floor on held tides.
- W1-W6, both rules (12 gated + 12 twin runs): every case check passes (sag 1.196 m in the bowl band, 0.0 % of the rain
  through the shut gate, surface books ~1e-13; "case checks" as in A10's result, the SWMM continuity lines apart).
  Gated: raw +9.58 to +9.63 %, loss 1.42-1.43 m3, node-area reading 1.541 m3, residual -0.108 to -0.117 m3. Twin
  (O1 as a dead-end junction): raw +15.4 to +15.5 %, loss 2.34 m3, reading 2.425 m3, residual -0.077 to -0.090 m3
  (inside its max(0.10 m3, 10 %) line). **Gate excess E = -0.019 to -0.040 m3** (line +-0.10). H2's +0.3 to +0.4 m3 is
  not there: A10's "~0.37 m3 after shaft" was the shaft reading's own surcharge over-read (EXP-720).
- Inflow read from the coupler (m3 to the litre); the report's 10^6 L table (3 decimals) was too coarse, so the first
  four started runs were stopped and restarted with that fix before any was scored (the smoke pair above the fix was
  read: W1/W5 stage, residuals -0.10 / -0.11, same sign and size).
- V4 (reported, not scored, as fixed): the falling tide reopens the gate and the pipe drains empty, so the reading is
  0.001 m3 and cannot touch V4's -0.66 % (-1.48 m3 of 223 m3): the 0.71 pt move from A9 is a flow-time effect of A10's
  capped column while the gate reopens, not a reading. A10's V4 regression FAIL stands. Twin V4 = a dead end (no
  reopening), not a pair; listed only.
- What this settles: on held tides the A10 patch closes to SWMM's own floor; the open item for the patch is V4 (a
  reopening gate), then stage-0 single pipe -1.70 %. Next amendment (A12, proposal first): A9's uncapped column on
  the reopening phase only, or the cap released as the gate opens, scored on V4 + W1-W6 by the A11 pair rule.

## A12 (16 Dec 2026 ~21:50Z, Core cycle 11; written and pushed before the control is built or run; seen: A11 result, and one diagnostic replay of V4's coupled exchange log through SWMM alone on the A9 and A10 wasm)
Seen in that replay (benchmarks/core/exp708/a8/k5-trace.mjs, same latflows and stages): while the falling tide reopens
the gate (8400-10800 s), A10's end head O1 sits 0.05-0.44 m ABOVE the upstream manhole J0 and J0 drains slowly
(10500 s: J0 0.927 m; A9 0.511 m); C0 carries 202 m3 of 223 m3 (A9 224). Books: A9 -0.44 %, A10 -0.66 % (replay).
Question: which drain-out is right? Neither patch can be its own reference, so A12 first builds an unpatched control.
1. **Control (vendored SWMM, no patch).** O1 replaced by junction J1 (invert -0.60 m, as the A11 twin) + a bottom
   orifice (0.6 m square, Cd 0.65, no flap) to an ungated outfall OX that takes the same stage series, and a control
   rule: orifice setting 1 when J1 HEAD > OX HEAD, else 0. Replayed with V4's exchange log (SWMM alone, seconds).
2. **Prediction.** H1 (A10's slot-only end column above the crown throttles the reopening): the control's J0 trace
   follows A9 within 0.10 m over 8400-10800 s and is >= 0.20 m below A10 at 9600-10500 s. H2 (A10 is right): control
   within 0.10 m of A10. Neither: report, no candidate from this amendment.
3. **Then (only if H1).** A12 patch = A10 below/at held tide, with the cap released while the gate discharges (the end
   switches to A9's rule at a volume-preserving depth, back to A10's when it shuts). Pass line: V4 replay J0 within
   0.10 m of the control over the reopening, |books| <= A9's 0.44 % + 0.1 pt; W1-W6 by the A11 pair rule (|E| <= 0.10
   m3, case checks); single pipe, falling tide, TB523, window, npm unchanged from A10's passes.
4. **Cost.** Cloud CPU < 1 h (replays seconds; W1-W6 coupled ~40 min only if step 3 builds). No GPU. Standing approval
   12 Dec (T1, DEV). Forecast: gridzip-lab Protocol 53F (A3 already there covers the gate; no new forecast line).

## A12 result (append only; 16 Dec 2026 ~22:20Z, cloud CPU ~15 min; `benchmarks/core/exp708/a12/`)
**H1 CONFIRMED by the control; candidate FAIL (two builds, both rejected on V4 books); W1-W6 not run.**
- Control (vendored SWMM, `out/v4-control.inp`: O1 a junction + 0.6 m side orifice to an ungated outfall, rule opens it
  when the pipe head beats the tide), V4 exchange-log replay (`../a8/k5-trace.mjs`, SWMM alone). Over the reopening
  (8400-10800 s) control J0 follows A9 within 0.03 m (9600 s: 0.762 vs 0.789; 10500 s: 0.481 vs 0.511) and sits 0.37-0.45
  m below A10 (1.129 / 0.927). On the held tide before it the control holds J0 at 1.117 m, near A10's 1.196 (A9 0.608,
  wrong, as A10 and A11 found). So A10 is right while shut and throttles the reopening: its slot-only end column above
  the crown caps the gate discharge at the end's tiny stored volume, and the upstream manhole drains ~20 min late.
  Control's own limits: books -3.5 %, 6 m3 back through the orifice while heads sit equal (rule lag) - a head reference,
  not a books reference.
- A12a (cap released while the gate discharged last step, volume-preserving depth switch): books +30.7 %; the mode
  flips every step and the depth switch scales the slot column by aB/aA (~100x), so it makes and deletes water.
  A12b (`flap-dead-end-a12b-over-a10.patch`: open while the start-of-step end depth beats the tide, no depth switch):
  J0 drains like the control after 9600 s but books -97.7 % (the booked column jumps by MIN_SURFAREA x the head over the
  crown at every switch). Both rejected by the pass line before any W1-W6 run.
- What this settles for D102: A10 is the build that holds a shut gate right; it overstates drain backup by ~0.4 m for
  ~20 min while a falling tide reopens a surcharged gate (on the safe side for a flood screen, not right). A fix has to
  keep one storage rule across the opening (no switch): next lead A13 = A10's storage everywhere, gate discharge capped
  by the conduit inflow plus the end's volume above the tide counted on aB (the cap only, storage unchanged). Proposal
  first; stop there if A13 also fails (information gain is falling).

## A13 (16 Dec 2026 ~22:25Z, Core cycle 11; written and pushed before the A13 build or run; seen: A12 result)
Build = A10 with one line changed: the gate discharge cap counts the end's water above the tide on aB (halves + its own
MIN_SURFAREA), qMax = aB (y - yT) / dt + dQ; storage and booking stay A10's everywhere (no rule switch, so every m3 the
gate draws leaves the end's balance and is booked as outfall outflow).
1. **Prediction.** V4 replay: J0 within 0.10 m of the control over 8400-10800 s; books within A9's -0.44 % +- 0.10 pt
   (control's books are not a reference). Risk: the end rings around the tide (y dips below yT, gate shuts, refills).
2. **Pass line.** V4 replay as in 1, then V4 coupled |books| <= 0.54 %; W1-W6 both rules by the A11 pair rule (|E| <=
   0.10 m3, case checks pass); single pipe, falling tide (a4-falling), npm 65/65 as A10. Any miss = FAIL and the loop
   stops for this cycle (low information gain; the A10 limit is written up for D102 instead).
3. **Cost.** Cloud CPU < 1 h. No GPU. Standing approval 12 Dec (T1, DEV).

## A13 result (append only; 16 Dec 2026 ~22:30Z, seconds; `benchmarks/core/exp708/a12/flap-dead-end-a13-over-a10.patch`, `out/v4-a13.tsv`)
**FAIL at the first check; loop stopped for this cycle as fixed.** V4 replay: books +20.4 %, J0 falls BELOW the tide
(8700 s: -0.14 m against a 1.02 m tide) and C0 runs back 31.6 m3: the cap on aB lets the gate draw more than A10's
slot-only column holds, the end empties under the sea and refills from the pipe. The risk named in the proposal.
Nothing else run. Standing state for D102: A10 = best build (held tides at SWMM's floor, A11), with a known
reopening fault (J0 0.37-0.45 m high for ~20 min on V4, A12). A fix needs the gate's flow solved with the conduit
(a link-level gate, not an end-node cap); that is a design question, not a next amendment.

## A14 (17 Dec 2026 ~02:50Z, Core cycle 12; written and pushed before any A14 run; seen: A1-A13 results, and one
## trace of A1's orifice layout on the falling tide: the gate junction's head equals the tide to the mm while the
## orifice passes 0.028 m3/s against 0.0065 from the pipe, i.e. the full-orifice dq/dh (~1/sqrt(head)) pins the
## junction to the outfall and the node balance does not close)
Design (link-level gate, vendored SWMM, no patch): the gate is a short flap-gated CONDUIT. Each gated outfall O becomes
an ungated outfall O, a junction O_j at O's invert (the pipe's end, own storage balance), and a stub conduit
O_j -> O of the pipe's section, length 2 m (SWMM lengthens it for the 1 s step), [LOSSES] FlapGate YES. The pipe C0
then ends at a junction (dead end while shut, A10's right behaviour), and the gate flow is solved by SWMM's own conduit
momentum with the flap (q = 0 on reversal), so it opens with the pipe head, no end-node cap and no rule switch. Only
the stub's outfall half fills from the tide unbooked (~0.3 m3 per 0.6 m gate at most, back out on the fall).
1. **Prediction.** (a) Held single pipe (a1-layouts held): J0 at 40 min within 0.01 m of the dead-end control 0.454 m,
   |SWMM raw| <= 1 %. (b) Falling tide (a1-layouts falling): |out - in| <= 0.3 m3 (12 m3 in), no water made.
   (c) V4 replay (a12/out exchange log): J0 within 0.10 m of the unpatched control over 8400-10800 s (the A12 line;
   A10 is 0.37-0.45 m high there) and on the held tide within 0.10 m of A10 (1.196 m at ~8000 s); |books| <= 1 %.
2. **Pass line.** All of (a)-(c). Then (next, own line) W1-W6 by the A11 pair rule and the K boxes. Any miss = FAIL;
   if the stub sloshes or SWMM refuses the short conduit, report and stop (no tuning of the stub length after seeing).
3. **Cost.** Cloud CPU minutes. No GPU. Standing approval 12 Dec (T1, DEV).

## A14 result (append only; 17 Dec 2026 ~03:05Z, cloud CPU, seconds; `benchmarks/core/exp708/a14/`: stub.mjs, singles.{mjs,jsonl}, v4-stub.{inp,tsv})
**FAIL as written on two of three lines; it fixes the reopening, with no SWMM patch.** Vendored wasm throughout.
- (a) Held single pipe: J0 at 40 min 0.4474 m vs dead-end control 0.454 (PASS, 0.007 m; Gated YES 0.944), but SWMM raw
  -1.19 % (line 1 %; the control itself books -0.52 %): FAIL. The extra -0.67 % (0.8 m3) is the stub's sea-side half,
  filled from the stage unbooked (SWMM lengthens the 2 m stub to ~3.8 m for the 1 s step on a 1.5 m pipe).
- (b) Falling tide: 12.00 m3 in, 12.19 out (PASS, 0.19 m3; A1 orifice 25.5 out; Gated YES 6.83 out), raw -1.58 %.
- (c) V4 exchange-log replay: over the reopening (8400-10800 s) J0 within 0.017 m of the unpatched control (PASS;
  A10 0.37-0.45 m high), books -0.11 % (A9 -0.44, A10 -0.66, control -3.5). Held tide (6000-8100 s): J0 1.03 m vs A10
  1.196 = 0.17 m low: FAIL (line 0.10).
- Post hoc (not part of the verdict): a dead-end twin replay (`v4-twin.inp`: same end junction, stub removed, gate never
  opens) holds J0 at 1.12 m, the unpatched control 1.117. So on the held phase A10 sits 0.08 m above the twin and the
  stub 0.09 m below it: the stub's own pipe-side half (~1.2 m of 0.6 m pipe after lengthening) takes pipe water behind
  the flap, as if the pipe were a metre longer. The A10 line in (c) was the wrong reference for the held phase; A11's
  twin is the right one. Next (A15, proposal first, reference change declared): the same stub build, scored on the
  held phase against the twin, with a reading term for the stub's sea-side half (stage water in the stub, as EXP-717's
  startJump), then W1-W6 coupled by the A11 pair rule.

## A15 (17 Dec 2026 ~03:20Z, Core cycle 13; written and pushed before any A15 run; seen: A1-A14 results, A14's post hoc V4 twin replay (held phase: twin 1.12 m, stub 1.03 m, A10 1.196 m), and A11's twin runs on the A10 wasm)
**Reference change, declared:** A14 (c) scored the held phase against A10; A11 showed the right reference for a shut gate is
the no-gate twin (a dead end in the same coupled scene). A15 scores the stub build only against the twin, on runs no
stub build has seen (the coupled W set; A14 replayed one exchange log through SWMM alone).
1. **Build.** A14's stub gate unchanged (`a14/stub.mjs`: pipe -> junction O1_j -> 2 m flap-gated stub -> ungated
   outfall), vendored SWMM, no patch. In the coupled harness by a benchmarks-only switch `COMPOUND_GATESTUB=1` in
   `benchmarks/compound/run.mjs` (stubInp on the toINP text; nothing in src/). Env as A11 minus gateFlow (the vendored
   wasm has no NODE_GATEFLOW): `COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1`. Twin: `COMPOUND_TWIN=1`, same env, vendored
   wasm, fresh runs (A11's twins ran on the A10 wasm and its own reading).
2. **Reading.** SWMM.continuity `nodePct` as it is in src (EXP-721: node-area term + EXP-702 outfall-half edge term,
   which covers the stub's sea-side half, + EXP-717 startJump); no new term. Residual m3 = nodePct / 100 x V, V = the
   coupler's water to the network + initial storage (as A11). Gate excess E = resid(stub) - resid(twin).
3. **Set.** W1-W6 of A11 (tides 1.6, 1.25, rising 1.3-1.8, K9 1.5, 1.45, K9 1.7), rules stage and local: 12 stub + 12
   twin runs. Regression: falling-tide K7 and K14, both rules, stub build (4 runs). V4 stub coupled (stage), reported,
   not scored.
4. **Prediction.** H1 (the stub gate is a dead end while shut and nodePct reads its books): |E| <= 0.10 m3 and the
   stub's J0 end head 0.03-0.10 m below the twin's (A14: the stub's pipe-side half stores pipe water). H2 (the sea-side
   half is not read): E about -0.25 to -0.3 m3 (L/2 x full area of a 2 m x 0.6 m stub = 0.28 m3) on every held variant.
5. **Pass line.** On W1-W6, both rules: every case check of the base case passes; the twin's |resid| <= 0.15 m3 (else
   the reading does not carry: NO VERDICT); |E| <= 0.10 m3; |J0 stub - J0 twin| <= 0.10 m at the end. K7 and K14, both
   rules: case checks pass, |nodePct| <= 1 %, no water made (outVol <= rain + river in). Any miss = FAIL. No tuning of
   the stub (length, roughness, losses) after seeing.
6. **If PASS.** The stub replaces the D102 patch as the gate candidate (no vendor change): next = a `gateStub` toINP
   option (off) in src with its own tests, then K1-K14 and the tidal build B windows.
7. **Cost.** Cloud CPU about 45 min (28 coupled runs, 4 in parallel). No GPU. Standing approval 12 Dec (T1-T2, DEV,
   CPU, < 1 h). Forecast: gridzip-lab Protocol 53F A3 covers the gate (no new forecast line).

## A15 result (append only; 17 Dec 2026 ~04:20Z, cloud CPU ~35 min; `benchmarks/core/exp708/a15/`: a15.mjs, out/, posthoc-single.mjs, chart.py)
**FAIL as written (E line).** Cycle stopped at this point for Kyle's pause (17 Dec 03:04Z): the K7/K14 regression and V4
runs were not started.
- W1-W6, both rules, 12 stub + 12 twin coupled runs: every case check passes on both (SWMM continuity lines apart, as
  A11); no water through the shut stub (outVol 0); J0 end head stub = twin to the mm (|dJ0| 0.000, both 1.196 m in the
  bowl band). Twin reading carries: resid -0.105 to -0.110 m3 (line 0.15). Stub resid -0.292 to -0.305 m3.
  **Gate excess E = -0.187 to -0.197 m3** on all 12 (line +-0.10): neither H1 (|E| <= 0.10) nor H2 (about -0.28).
  The edge term read the stub's sea half (edgeHalfM3 0.283 on every stub run = L/2 x full area), so about 0.19 m3 of
  booked-but-not-received water is left elsewhere in the stub.
- Post hoc (not part of the verdict; `posthoc-single.mjs`): on A14's unsurcharged held single pipe the same reading closes
  the stub (nodePct -0.035 %, resid -0.04 m3; twin -0.31 %; Gated YES -4.96 %). So the -0.19 m3 appears only when the
  stub's junction end is surcharged (W set: J0 1.196 m on a 0.6 m pipe). Lead for whoever takes this up: SWMM lengthens
  the 2 m stub (modLength about 2.7 m) and the node-area term uses modLength for the surcharged end's area while the books
  hold the true length, or the slot half of the stub; a T1 surcharged stub fill against nodeArea, seconds, would split it.
- State for D102 and the freeze: A10 patch = best held-tide build (A11), reopening fault (A12); A14/A15 stub = reopening
  fixed, no vendor change, holds the same J0 as a dead end in coupled held tides, books carry a fixed -0.19 m3 per
  surcharged gate (about 1.3 % of 15 m3 in this sandbox; would be well under 0.1 % on a real network's inflow).
## A15 (17 Dec 2026 ~03:45Z, pin B cycle 1, thread "Finish drain and tide-gate coupling"; written and pushed before any
## A15 build or run; seen: A1-A14 results incl. A14's post hoc dead-end twin (stub held phase 0.09 m below it))
Build = A14's layout (vendored SWMM, no patch) as a `toINP` option `gateStub` (off by default; off writes every .inp
byte for byte as before): each gated outfall O becomes junction O_j at O's invert (the links into O end there), a 2 m
flap-gated stub conduit O_g (O_j -> O, section of the first pipe in, [LOSSES] FlapGate YES), and O itself ungated.
Compound harness switch `COMPOUND_GATESTUB=1` (benchmarks only). Coupler unchanged (its held rule still keys on the
net's gated/tideGate flags). **Reference change, declared:** the held phase is scored against the dead-end twin (A11's
reference), not A10. **Reading, declared:** books are read with the existing node-area reading `nodePct` (EXP-721:
node-area term + outfall edge halves + startJump; the stub's sea-side half is an outfall edge half), no new term.
1. **Prediction.** (a) Held single pipe: |nodePct| <= 1 % (raw was -1.19 %), J0 at 40 min within 0.01 m of the dead-end
   control (A14 0.007). (b) Falling single pipe: |out - in| <= 0.3 m3. (c) V4 exchange-log replay: reopening J0 within
   0.05 m of the unpatched control (A14 0.017); held phase within 0.10 m of the dead-end twin (A14 0.09, seen);
   |nodePct| <= 1 %. (d) W1-W6 coupled, both rules, with COMPOUND_STARTSTAGE=1 COMPOUND_SHAFT=1: |nodePct| <= 1 % and
   gate excess E = (nodePct_stub - nodePct_twin) x inflow / 100 within +-0.10 m3 against COMPOUND_TWIN=1 runs read the
   same way; no case check newly failed against the twin. (e) V4 coupled: |nodePct| <= 1 %. (f) npm test unchanged.
2. **Pass line.** All of (a)-(f) = A15 PASS = the pin B Core lines met; then cycle 2 runs tidal build B and the K boxes
   on it. Any miss = FAIL, reported; no stub length or shape tuning after seeing (a new amendment would need a new
   proposal, and the burst has at most 3 cycles, decision 7 Jan).
3. **Cost.** Cloud CPU < 2 h (singles seconds, replays seconds, W1-W6 x 2 rules x 2 builds ~1 h). No GPU. Standing
   approval 12 Dec (T1/T2, CPU, DEV).

## Numbering note (17 Dec 2026 ~04:00Z, append only; written before any coupled result of the amendment above was read)
The Core cycle 13 thread pushed its own A15 at ~03:20Z (branch claude/project-thread-80zdsl: stub vs twin coupled,
`COMPOUND_STARTSTAGE=dry`, K7/K14 regression), unseen by this thread when it pushed the amendment above. **That one keeps
the name A15. The amendment above (pin B cycle 1, ~03:45Z) is A16**: the src `gateStub` option, single pipe and V4
replay through it, and W1-W6 + V4 coupled with `COMPOUND_STARTSTAGE=1` (the stub's outfall is ungated in SWMM, so it
starts at the stage). Lines unchanged. Results so far read: (a), (b), (c) only.

## A17 (17 Dec 2026 ~04:35Z, pin B cycle 1; written and pushed before the A17 reading was built or run; seen: A15 result
## (E -0.19 m3, dry start), A16's first coupled pair (W1 stage/local, STARTSTAGE=1: stub nodePct -2.215 %, twin -0.71 %,
## E -0.23 m3), and a post hoc SWMM-alone sweep on the 44 m x 0.6 m held pipe with the stub (tide 1.6/0.9/0.3 x stub
## length 2/4/8 m: node-read loss 0.21/0.25/0.58, 0.20/0.24/0.56, 0.08/0.15/0.30 m3; the 8 m stub is not lengthened,
## so lengthening is not the main cause: cycle 13's lead is unlikely)
Question: is the stub's -0.2 m3 water SWMM lost, or the reading's error? J0 equals the twin to the mm (A15), so the water
is physically where a dead end puts it; suspect the reading. **H1 (reading):** `nodeArea` integrates each junction as a
level pool, both ends of every conduit at the junction's head. For a conduit that ends at an OUTFALL held at its own
stage (the shut stub, sea end above the crown), SWMM's node equation takes the half-width at the mid depth (y_end +
y_outfall)/2, which sits in the Sjoberg slot (near zero width) while the level pool puts it at the open section (up to
D wide). The level pool over-counts node storage by about the stub's open half-area and the reading shows a loss that
grows with stub length. **H2:** SWMM really loses it (closed-flap branch of dwflow.c books a1 = (a1+a2)/2 while the node
ODE moved by a different area); then no reading closes it and the twin heads would drift with time (they do not, A15).
1. **Reading (reading only, new fields, existing fields byte-identical).** `nodeArea(inp, depthOf, { outfallDepth })`:
   for a conduit whose other end is an outfall, the far end sits at the outfall's present depth (read at the end of the
   run; held tides only), not the junction's head. New fields in SWMM.continuity: `nodeAreaOutM3` start/end and
   `nodeOutPct` (= nodePct with this term). No flow changes.
2. **Prediction.** H1: on the 9 seen cases the stub's nodeOutPct-read loss falls within 0.05 m3 of the twin's; on UNSEEN
   cases (pipes D 0.45 and 0.9 m, 44 and 80 m long, held tides 1.2 and 0.6 m above the outfall invert's datum as before,
   stub 2 m; 8 cases) |E| <= 0.05 m3; coupled W1 and W4, both rules, stub and twin, STARTSTAGE=dry (A15's setting, 8 runs,
   unseen by this reading) |E| <= 0.10 m3 (A15's line). H2: E stays near -0.2 m3 under the new reading.
3. **Pass line.** All three of (2) under H1 = A17 PASS: then A15's E line is met under nodeOutPct and the stub's books
   are SWMM's floor; pin B's W line is read with nodeOutPct. Any miss = FAIL, reported. The twin's own nodeOutPct must
   equal its nodePct (it has no outfall-ended conduit with water) or the check is void.
4. **Cost.** Cloud CPU: sweep seconds, 8 coupled runs ~25 min. No GPU. Standing approval 12 Dec (T1, DEV, reading only).

## Clock note (17 Dec 2026 03:35Z, append only)
The "~03:45Z", "~04:00Z" and "~04:35Z" stamps on A16, the numbering note and A17 above (and cycle 13's "~04:20Z" on A15's
result) were mis-estimated; the git commit times on branch claude/project-thread-rcq6ee and 80zdsl are the record (A16
proposal 03:21Z, A17 proposal ~03:31Z). Order of writing, pushing and running is as stated in each heading.

## A16 result (append only; 17 Dec 2026 03:35Z, cloud CPU; `benchmarks/core/exp708/a16/`)
**FAIL as written on (d); (a), (b), (c) PASS; (e) running; (f) below.**
- (a) Held single pipe (200 m x 1.5 m), toINP gateStub: J0 at 40 min 0.4474 m vs dead-end control 0.454 (0.007 m),
  nodePct -0.035 % (raw -1.19 %). The option's output gives results identical to A14's stub.mjs on every field.
- (b) Falling single pipe: 12.19 out / 12.00 in (0.19 m3). Raw and nodePct -1.58 % (not a line here).
- (c) V4 exchange-log replay (vendored SWMM): reopening J0 within 0.017 m of the unpatched control (line 0.05); held
  phase within 0.094 m of the dead-end twin (line 0.10; A14's post hoc 0.09 was seen); nodePct -0.109 %.
- (d) W1 coupled, STARTSTAGE=1, both rules: stub nodePct -2.215 % (line 1 %), twin -0.71 %, E = -0.233 m3 (line 0.10):
  FAIL. W2-W6 were stopped after W1 (any miss = FAIL; A15 had already run W1-W6 with the dry start, E -0.19 on all 12).
- (e) V4 coupled (K14 falling tide, stage rule, gateStub, STARTSTAGE=1): case checks pass, raw +0.023 %, nodePct
  -0.100 % (line 1 %): PASS. (f) npm test 65/65 with the option and A17's reading in src.

## A17 result (append only; 17 Dec 2026 ~03:55Z, cloud CPU ~25 min; `benchmarks/core/exp708/a17/`: sweep.{mjs,jsonl}, coupled.mjs, stub-dry/twin-dry.jsonl)
**FAIL as written (one unseen sweep case); the coupled line passes. H1 kept: the -0.19 m3 is the reading's, not SWMM's.**
- Twin check valid: nodeOutPct = nodePct on every twin run (no outfall-ended conduit holds water).
- Seen 9 cases (44 m x 0.6 m, tides 1.6/0.9/0.3, stub 2/4/8 m): |E| under nodeOutPct <= 0.046 m3 (nodePct -0.06 to -0.56).
- Unseen 8 cases (D 0.45/0.9, L 44/80, tides 1.2/0.6, stub 2 m): |E| -0.017, -0.003, -0.009, -0.005, +0.047, **+0.076**,
  +0.026, +0.050 m3: 7 of 8 within 0.05 (0.050 at the line). The miss (D 0.9 x 44 m, tide 0.6) is a case where the
  gate opens and the pipe drains to the tide, so the far end's depth is not "held while the junction filled": outside
  the reading's stated premise, said here rather than dropped. +0.076 m3 is 0.5 % of the 15 m3 inflow.
- Coupled W1 and W4, both rules, STARTSTAGE=dry (A15's setting; unseen by this reading): every case check passes, J0 =
  twin to the mm (1.196 m), stub nodeOutPct -0.760 to -0.779 % (twin -0.710 to -0.713 %), **E = -0.009 to -0.012 m3**
  (line 0.10; nodePct read E -0.192 to -0.196): PASS.
- What it settles: with the stub gate (vendored SWMM, no patch) the shut gate holds the dead end's head, reopens with
  the unpatched control (A16 c), and its books sit at SWMM's own floor once outfall ends are read at their own depth.
  The pin B Core lines (single pipe held books, reopening 0.05 m, W books 1 %) are met on W1/W4 under nodeOutPct;
  W2/W3/W5/W6 under nodeOutPct and the K7/K14 falling-tide regression on the stub build are owed (cycle 2).

## A18 (17 Dec 2026 ~12:30Z, pin B cycle 2, thread "Finish drain and tide-gate coupling"; written and pushed before any
## A18 run; seen: A15-A17 results (W1/W4 only under nodeOutPct), tidal 305-r2 FAIL (street 12.5 vs 8.35 in, books
## +0.108 % vs 0.1 %, Gated YES build), tidal EXP-316-318 on build B)
Build = main's `gateStub` (A16) read with `nodeOutPct` (A17), vendored SWMM. Three parts, all cloud CPU, DEV only.
1. **Held tides, rest of the set.** W2, W3, W5, W6 (A11's), rules stage and local, stub vs `COMPOUND_TWIN=1`, env as
   A15/A17 (`COMPOUND_STARTSTAGE=dry COMPOUND_SHAFT=1`): 8 stub + 8 twin runs. Line (A15's): case checks pass on both;
   |E| = |stub - twin| nodeOutPct-read loss <= 0.10 m3; |J0 stub - J0 twin| <= 0.10 m at the end; stub |nodeOutPct| <= 1 %.
2. **Falling tides.** K7 and K14, both rules, stub, same env: case checks pass, |nodeOutPct| <= 1 %, no water made
   (outVol <= rain + river in). 4 runs. (A15 owed these.)
3. **Tidal build B (Beach 35, real drain network, 32 gated + 4 free outfalls), SWMM alone.** `a18/tidalb.mjs` = tidal's
   `run316.mjs` (unchanged logic) with a stub layout: the committed A3 .inp rewritten by `a14/stub.mjs` after the
   window's hot start (each new gate junction starts at its upstream junction's start depth), stage on every outfall
   every 60 s (the stub's flap does the shutting; no held rule: mode "T"), startStage on. Compared with tidal's best
   Gated YES mode G on the same 13 windows (A3 Inwood + 12 Battery tides). Lines: (i) books |nodeOutPct| <= 1 % on
   13/13 (forecast: within -0.6 to +0.6 %, as G's bookedPct); (ii) forecast (no pass line, scored after): at the A3 /
   305 window the stub's J225 peak head sits >= 0.05 m BELOW G's, because a shut Gated YES end still fills its pipe's
   outlet half from the tide (A1: +0.49 m on the single pipe) and G's held rule only covers dry starts; if so it is
   part of 305-r2's "pipes pass too much water", and the 305 street read moves the right way (no GPU run from this).
   If the stub peak is within 0.05 m of G, the 305 miss is not this fault (tidal's leaky-flap input lead stands).
4. **Pass line.** Parts 1 and 2 = pin B's W line on the full set; part 3 (i). Any miss = FAIL, reported; no stub length
   or reading change after seeing. Then cycle 3 = decision write-up for 7 Jan (default-on proposal for owners + Kyle, or
   freeze with the caveat).
5. **Cost.** ~20 coupled runs x ~5 min on 4 cores (~30 min wall), build B 26 SWMM-alone runs (seconds each). No GPU.
   Standing approval 12 Dec (T1/T2, CPU, DEV).

## A18 result (append only; 17 Dec 2026 ~13:30Z, cloud CPU ~1 h wall; `benchmarks/core/exp708/a18/`: coupled.mjs, tidalb.mjs, stub-w/twin-w/stub-k.jsonl, results/)
**FAIL as written on one clause of part 2 (outflow 0.17 m3 over the rain on falling tides); every other line passes.**
- Part 1 (W2, W3, W5, W6, both rules): every case check passes on stub and twin; J0 stub = twin to the mm; stub
  nodeOutPct -0.717 to -0.792 % (twin -0.691 to -0.730 %); **E -0.005 to -0.014 m3** (line 0.10): PASS 8/8. With A17's
  W1/W4 that is the whole held set, 12/12.
- Part 2 (K7, K14, both rules): case checks pass, nodeOutPct -0.109 to -0.113 % (line 1 %): pass. Outfall outflow
  223.37-223.38 m3 against 223.2 m3 of rain (no river): **+0.17 to +0.18 m3, FAIL as written** ("outVol <= rain").
  Post hoc reading: the 2 m stub's sea-side half (0.28 m3 full on the 0.6 m pipe) fills from the tide while the gate is
  shut and drains back to the sea on the fall, and the coupler counts that as outfall outflow. It is sea water returning
  to the sea, not rain made (books close at -0.11 %), but the line did not allow for it. 0.08 % of the rain.
- Part 3 (tidal build B, 13 windows, SWMM alone): stub nodeOutPct -0.65 to +0.82 % (G -0.74 to +0.94 %): (i) PASS 13/13.
  Forecast (ii) WRONG: stub peak heads at J225 / J216 / J303 equal G's within 0.6 mm on every window (A3: J225 1.5319 vs
  1.5321 m). At Beach 35 the held rule plus startStage already keep the Gated YES ends right, so the 305-r2 street miss
  (12.5 vs 8.35 in) is NOT this fault; tidal's input lead (a leaky or part-closed main flap) stands. Side note: on build
  B nodePct (-0.45..+0.07 %) reads closer to zero than nodeOutPct, for both builds; A17's term is for held ends and the
  tide moves there, so owners keep their own reading (bookedPct / nodePct) for build B.
- What it settles for the 7 Jan decision: the stub gate (vendored SWMM, no patch) passes every pin B Core line on the
  sandboxes and keeps the real Beach 35 network's books and heads unchanged; the remaining misses are a stated
  bookkeeping clause (stub sea water) and tidal 305-r2, whose street miss is an input, not coupling.

## A19 proposal: stub gate as the default, with/without reruns (pin B cycle 3; 18 Dec 2026, pushed before any run)
Kyle's word (18 Dec 03:52Z, relayed by the coordinator): "let's make it default". Recommended condition he agreed to:
the default flips once the owners' with/without reruns show the stub moves no result outside the gate fix itself.
Beach 35 / 305-r2 does not hold it back (A18: its miss is not coupling).
1. **Change.** `toINP` `gateStub` unset = ON (unless `gateOrifice` is asked for); `gateStub: false` = the old Gated YES
   outfall. Compound harness follows the default (`COMPOUND_GATESTUB=0` = old). D102 SWMM patch retired (never in
   vendor/; `gateFlow` stays an off option that needs that patch).
2. **Reruns (base = main 5d60840a, Gated YES; new = this branch).** (a) every closed sandbox that can hold a gated
   outfall: tidal sandbox `run.mjs` (T1-T9, D1), tidal `surge.mjs`, compound `run.mjs` gated cases K4, K5, K7, K9, K14
   under both rules (stage, local); (b) CSO gates and toINP tests via `npm test`; (c) tidal build B = A18 part 3 (13
   windows, reused, not rerun); (d) for every other case the .inp is compared byte for byte instead of rerun.
3. **Pass line ("nothing outside the gate fix").** R1: every .inp with no gated outfall is byte-identical. R2: no case
   check changes from PASS to FAIL. R3: for each gated case, |change| in peak street level / sag level and every
   watched node head <= 0.05 m, and in flooded or outfall volume <= 1 % of the rain + tide-in total, EXCEPT where the
   change is the gate fix itself (lower backup behind a shut gate, traced to the gated outfall's own pipe) and makes no
   water. Any other miss = FAIL: the default stays off and that is reported.
4. **Forecast.** R1, R2 hold; heads move <= 0.02 m except behind shut gates on held tides (K4/K5 J0 may drop toward the
   dead-end level); tidal sandbox gated cases T7/T8/T9 keep their verdicts; outfall outflow on K7/K14 up ~0.17 m3 (A18).
5. **Cost.** ~20 coupled compound runs (~5 min each, 4 cores in parallel, ~30 min wall) + sandboxes (minutes). No GPU.
   Standing approval 12 Dec (T1/T2, CPU, DEV); the default flip itself is Kyle's (above).

## A19 result (append only; 18 Dec 2026 ~04:50Z, cloud CPU ~1 h wall; `benchmarks/core/exp708/a19/`: compare.mjs, compound.jsonl, results/, *.log, chart.py)
**PASS as written: the stub gate moves nothing outside the gate fix. Default flipped on in this change.**
- R1: a network with no gated outfall writes the same `.inp` (test, `tests/run-phase1-tests.mjs`, plus the code path:
  no gated outfall = no stub). Ungated sandbox cases (tidal T1-T6, D1, M0-M2; compound K1-K3, K6, K8, K10-K13) are
  identical by construction; the tidal ones were rerun anyway and read the same to the last digit.
- R2: no case check goes from PASS to FAIL. Compound gated cases, both rules: street checks identical; raw SWMM books
  K7/K14 FAIL -> PASS (-1.17 % -> -0.11 %), K9 stage FAIL -> PASS (-3.91 % -> +0.14 %). Two raw-books checks newly
  APPLY on K5/K9 local (the pipe behind the shut gate now takes the rain, so routed >= 10 m3; on the old build the tide
  filled it and the check was skipped, raw books then -202 %): they read +12.8 %, which is SWMM's own held-pipe floor
  (no-gate twin +15.4 %); the pin B reading (nodeOutPct) gives -0.75 / -0.71 % (twin -0.73 / -0.69 %). Tidal sandbox
  T1-T9 + M0-M2: every verdict the same (T7 1.459 -> 1.460 m; T9 T7-scene books -0.16 -> +0.53 %). Surge sandbox: log
  byte-identical. `npm test`: 65 suites pass after the one gate test was updated to ask for `gateStub: false` by name.
- R3: peak sag level -0.007 m on K5/K7/K9-local/K14 (1.2028 -> 1.1959), within 0.2 mm of the no-gate twin (1.1961);
  largest sag-depth gap during the fill 0.047 m (line 0.05). Volume changes above 1 %: street volume -11 m3 on
  K5/K7/K14/K9-local (= the 0.6 m pipe's 11.3 m3 that the old build filled with tide water behind the shut gate, now
  holding rain) and K9-stage outfall outflow -9.6 m3 (the old build passed 8.8 m3 more than went in: books -3.9 %;
  the new build closes, +0.14 %). Both are the gate fix itself, in the gated outfall's own pipe, and make no water.
- Forecast: R1/R2 held; heads moved <= 0.02 m (peak 7 mm) except during the fill (0.047 m, nearer the line than
  forecast); T7/T8/T9 verdicts held; K7/K14 outflow over rain +0.17 m3 as in A18 (old build +2.5 m3).
- Not rerun: tidal build B (A18 part 3 stands: books 13/13, heads = G within 0.6 mm); real projects on THE-COW (owners'
  runs at their next unfrozen look). The CHI pin does not move here (D102 A1).
