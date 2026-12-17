# EXP-2026-138: Schuylkill at Philadelphia, blind dam-pool test (T3 timing + T4 scored run; TEST; Kyle's approval)

Model / component: river level range   Owner: pin C thread ("Blind-test Philadelphia river flooding")   Date: 17 Dec 2026
Status: Done, NOT SCORED (17 Dec 2026): no clean test exists at the Schuylkill with this method. Kyle approved 18:58Z (cap 2.0).
Champion commit: FloodSim branch claude/project-thread-mls5pz (app as EXP-136/137). Flood type: river. Bucket: TEST (unspent).
Region: philadelphia-pa, USGS 01474500 Schuylkill River at Philadelphia (pool of Fairmount Dam).

1. **Why a new id.** EXP-2026-137 was closed in exp.py when Kyle chose "Close pin C" (14:56Z). Kyle then reopened the Schuylkill
   (15:54Z) and chose each step on cards (A3-A7, written in `experiments/completed/EXP-2026-137-test-gauge-exam.md` before each
   step). The gate refuses GPU time to a closed experiment, so the GPU part carries this id. The rule is EXP-137's A3-A7 text,
   unchanged: area limit waived, regulation-only peaks counted, structure check waived (Fairmount Dam as lidar ground), box ending
   2,000 m below the gauge (RT_BACKWATER_DS=0.01), planSite with RT_PEAKREF=c8/exp137/peaks-a5.json; project "RT-3 01474500 A"
   (5.15 M cells, steps 2,415 / 1,241 / 637 m3/s x 300 min, fill 10 h, 25 h simulated), already built.
2. **Prediction (EXP-137 A6).** Steps steady unless the dam drowns at the top step; median e -0.5 to +1.0 m, inside band80.
3. **Test.** (a) Timing: `c8/exp137/time137.sh`, idle-host check, K 64, fillTrace=1, set-up + 2 fill hours, cap 0.3 GPU h, no
   level read. (b) Scored run: sized from (a) only, cap <= 2.0 GPU h in all, shown to Kyle before it starts; c6/exp124/check.mjs
   and the EXP-123 frames rule; scored once by an independent verifier (fresh code), EXP-120 form (direct and regulated peaks
   reported apart).
4. **Pass line.** EXP-124 item 4 band80 [-0.359, +2.134] m with >= 3 readable points; labelled "TEST, dam-pool test (area waived,
   regulated peaks, structures waived, short box)". Not a channel-range validation.
5. **Cost.** Timing <= 0.3 GPU h; scored run from the timing.

## Result (append only)

Timing run FLOOD-PHL-20261217-0016 (617 GPU s): set-up ~340 s; fill hour 1 187 s, hour 2 87 s (2,415 m3/s, K 64); NLCD 500 seen.
Scored run FLOOD-PHL-20261217-0017 (Kyle 19:25Z go, cap 5,400 s): **3,224 GPU s = 0.90 GPU h**; NLCD 2021 loaded; fill 10 h in
1,896 s (slower than the timing: ~90 -> ~300 s/h), steps ~100 s per model hour; run 2026-12-17_152415 filed, outputs
`c8/exp138/01474500/` (1ec49f4). check.mjs (unchanged rule): books gap -0.00011 %, frames ok (761 readings), set-up ok, but
**not-scored triggers**: outlet section passes 92.3 / 92.7 / 92.7 % of inflow at the 3 steps (within 5 % needed); gauge section
passes 63-67 % of the inflow (90 % needed); step 1 (2,415 m3/s) not steady. Outlet rim wet at 82 cells.
**NOT SCORED.** No level was read or compared, by rule; the gauge stays unspent. Reading (flows only, not proven): the river splits
past the gauge section (the Fairmount Water Works channel and the dam), so the gauge line sees ~2/3 of the flow, and ~7 % is held
in or leaves the short box outside the outlet section. Under the frozen rule the Schuylkill at Fairmount is **"no clean test
exists"** with this method. GPU total for EXP-138: ~1.07 GPU h of 2.0.
