# EXP-2026-114: Model level at observed flood peaks, 2-gauge GPU probe (short proposal, T3)

Model / component: river level range   Owner: Improve river flooding, cycle 2   Date: 12 Dec 2026   Status: Proposed (needs coordinator approval, ≤ 2 GPU h)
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
