# EXP-2026-114: Model level at observed flood peaks, 2-gauge GPU probe (short proposal, T3)

Model / component: river level range   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Done (FAIL, probe not usable)
Champion commit: main ea6fae7 (RT-3 config A settings)   Candidate: none   Flood type: river

1. **Question.** H3: does the river error measured near bankfull (the adopted range) hold at flood flows? Lighter tests are
   exhausted (EXP-112 found the peaks; EXP-113 could read only 3 gauges from saved runs). This probe checks that steady steps
   at observed peak flows run cleanly and read sensibly at 2 gauges before any wider (Kyle-sized) run is even proposed.
2. **Prediction (written first).** WV 03202750 (bankfull error +1.15 m) at its 2025-02-16 peak, 256 m³/s (2.2 × Q2): error
   +0.6 to +1.2 m (a bed deficit matters less once the floodplain carries flow). PA 01452000 (+0.18 m) at 174, 377 and 479 m³/s
   (2.0-5.5 × Q2): within ±0.4 m at 174, and drifting low at 377-479 (narrow 250 m half-width box; floodplain storage limited).
   Mass books close within 0.3 %; all steps steady.
3. **Test.** T3, GPU on THE-COW through CHI-runner wait_for_gpu.sh, SPARC_EXP=FloodSim/EXP-2026-114, Live log
   Flood--river-exp114.log. RT-3 config A builds of the two DEV gauges (3.1 M and 2.6 M cells, the two smallest boxes with
   peaks well above their top step), steps = the observed peak flows above, read and scored exactly as RT-3 (±50 m along the
   stem), observed = USGS peak stage (00065 + datum). DEV only.
4. **Pass line (probe usable).** Both sites run, every step steady, no water at the box edge at the peak step, books within 0.3 %.
   Then report peak error − bankfull error per site (no verdict on H3 from 2 sites). Probe fails → H3 at flood flows is stated
   as untestable with RT-3 boxes and the range keeps its "near bankfull" label.
5. **Cost.** ~1.5-2 GPU h (RT-3 2 m runs ~1 h each at these sizes). Cheaper test considered: saved runs (EXP-113, 3 gauges, no verdict).

## Result (append only, never edit the lines above)
12 Dec 2026 ~20:05Z, THE-COW GPU via wait_for_gpu.sh (exp.py approved by coordinator, finished there), runs 59860fd and 148f949
(app = main ea6fae7 + opt-in RT_STEPS in rt3/build.mjs, 5b6cf4d; default build unchanged). 1.09 of 2.0 GPU h.
**FAIL: the probe is not usable. Water leaves through the sides of the RT-3 boxes at the peak flows.** Not scored; no observed
level was read.
| Site, step | in / gauge section / outlet (m³/s) | side-edge cells > 5 cm (whole run) |
|---|---|---|
| WV 03202750, 255.7 | 255.7 / 255.5 / 250.6 (2 % lost below the gauge) | 24, to 0.29 m, nearest 433 m |
| PA 01452000, 478.6 | 478.6 / 431.5 / 336.1 (30 % lost; gauge passes 90 %) | 166 (+32 at inflow), to 0.67 m, nearest 137 m |
| PA 01452000, 376.6 | 376.6 / 359.5 / 307.9 (18 % lost) | (same, whole-run maxima) |
| PA 01452000, 174.4 | 174.4 / 174.2 / 174.3 (no loss) | edge check is whole-run, cannot clear this step alone |
All steps steady (0 mm drift), books within 0.0006 %. Independent verifier (subagent, read-only, no observed levels): pass line
not met; RT_STEPS opt-in confirmed.
Learned: RT-3 boxes are cut for the highest measured flow (~1-2 × Q2); flood peaks overtop them. A flood-flow test needs boxes
built for the peak (wider corridor, more cells, more GPU), so per line 4 the range keeps its "checked near bankfull flows" label
and H3 is untestable with today's boxes.
Tool findings (for Core / RT runners): (1) `steady` never compares outlet with inflow, so a run losing 30 % through its sides
reads steady; (2) edge counts come from max_depth over the whole run, not per step; (3) PA json says buildings 0 while its log
shows 5,533 (53 ha walls); (4) every PA step says rising: true while stepping down; (5) rt3/run-dry.mjs filters "Land cover
unavailable" out of its log, so EXP-107's grep for it could not have fired; (6) RT_STEPS changes rt3/build.mjs's hash vs SHA256SUMS.
