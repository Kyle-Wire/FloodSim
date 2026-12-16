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
