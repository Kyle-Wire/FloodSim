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
