# EXP-2026-716: where tidal EXP-312's last ~50 m3 lives (per-node native replay, build B, startStage)  (short proposal, T2)

Model / component: SWMM coupling (SWMM 5.2.4 dynwave node/link books)   Owner (thread): Core cycle 6
Date: 2026-12-16   Status: Proposed   Flood type: shared (tidal, compound, surge)
Disclosure: written before any run of this experiment. Known beforehand: EXP-713's native build put A3's post-step-1
gap at 44.7 m3 (outfall-end halves 23.9 + junctions 20.7) and tidal's EXP-312 S run reports SWMM's own worst nodes
J115 3.34 %, J169 3.03 %, J202 2.59 % (s-run.rpt). Step size barely moves it (EXP-312 A1, 0.5 s fixed).
Approval: standing approval 12 Dec (T2, CPU, < 1 h, DEV; no measured data read).

1. **Question.** With `startStage` (EXP-713) tidal EXP-312 S books -2.12 % raw, -1.51 % fully corrected (~50 m3 of
   ~3,400 m3), H (held rule) -1.27 %: 0.3-0.5 pt outside the +-1 % line. Which nodes and which hours hold it, and is it
   a solver book (fix in the coupler or a setting) or a real exchange the books miss?
2. **Hypotheses (competing).**
   - H1 surcharge crossing: J115/J169/J202 stand 0.03-0.1 m above their crowns at high water (max HGL 1.55 m = tide).
     Under SLOT, a junction's volume is fullVolume x d/fullDepth while dy uses the node + link-end surface area, so
     volume and booked flow part while the HGL crosses the crown.
   - H2 start: the residual is left over from start-up (initial junction depths 0.13-0.45 m vs a -0.96 m tide; the
     driver's a1 = a2 split at open).
   - H3 falling tide: it accrues while the 32 flap gates reopen (hours 7-12), the 708 mechanism.
   - H4 solver tolerance: non-converged iterations (MAX_TRIALS 8, HEAD_TOLERANCE 0.0015 m) spread over the rising tide.
3. **Prediction (written before the run).** H1 is the lead: >= 60 % of the post-step-1 junction residual sits at
   nodes whose head exceeds their crown at some time, and >= 60 % of it accrues between 4.5 h and 7.5 h (tide above
   ~1.2 m). Switching SURCHARGE_METHOD to EXTRAN moves the junction part by > 50 %; HEAD_TOLERANCE 0.0015 -> 0.0001 m
   moves it < 20 % (H4 rejected). The outfall-end part (~24 m3) is a separate term: the half of each tide-outfall
   conduit, already covered by fullyCorrectedPct's edge half; predicted to be the difference between raw and fully
   corrected, i.e. no new fault.
4. **Test.** Native instrumented SWMM (benchmarks/core/exp713/native, `instrument.patch` + driver) on the committed A3
   .inp (sha 7f5b7fb9...) and Inwood stages, `pre` mode (= startStage). New driver `drv716.c` writes per node, per hour:
   residual (dV_node - booked dV + link-end area change), depth, crown, surcharge flag; held-rule mode (H) as in
   run312.mjs. Variants: SLOT (as built), EXTRAN, HEAD_TOLERANCE 0.0001, MAX_TRIALS 20. All in minutes of CPU.
5. **Pass line for the diagnosis.** A named term (node set x hour window x mechanism) explains >= 80 % of the
   post-step-1 junction residual, confirmed by one variant that removes it. Otherwise: NO LEAD, reported as such.
   No default changes here; any fix is a new proposal.
6. **Cost.** < 15 min cloud CPU. No GPU, no THE-COW.

## Result (append only, never edit the lines above)
16 Dec 2026 ~17:30Z, cloud CPU (< 1 min of runs). `benchmarks/core/exp716/` (drv716.c, stages716.mjs, per-node CSVs,
chart716.py; chart project files flood-core/07-exp716-startstage-residual.png). **Prediction FAIL (H1 rejected); the
residual is found, but not where the pass line looked: it is SWMM's start state (H2), not the junctions.**
- Native S run (startStage) reproduces EXP-312 S: raw gap 72.6 m3 (-2.115 %). Split: **first routing step 41.0 m3**
  (booked 0.0; 34.1 in the 36 tide-outfall conduits, 21.0 of it gated; 6.9 in interior conduits; C347 J331->O331X, the
  ROC-651 box, alone 10.7) + outfall ends after step 1 23.9 m3 (fullyCorrectedPct already removes 22.2 of it as the
  EXP-702 edge half) + junctions net +7.6 m3. Fully corrected residual ~52 m3 = 41.0 + 7.6 + 1.7: the start step is 79 %.
- Mechanism (dwflow.c / flowrout.c read): SWMM's start (initLinkDepths, initLinks) gives each conduit the average of
  its end depths, capped at full, and volume a(ybar) x L. The first dynwave step stores (a1 + a2)/2 x L with the
  Preissmann slot area above the crown. Conduits that start surcharged (crowns below the -0.96 m starting tide) and
  circular pipes with unequal end depths gain water that was never in Initial Stored Volume. Variant SURCHARGE_METHOD
  EXTRAN (no slot area): start step 41.0 -> 15.3 m3, so ~26 m3 is slot area and ~15 m3 is depth-average vs area-average.
- J115 / J169 / J202 (SWMM's "highest continuity errors" 2.6-3.3 %) hold +0.03, -0.05, +0.38 m3 net: SWMM's per-node
  percentage is relative to small throughput. Not the residual.
- Junctions: hour by hour they swing about -195 m3 on the rising tide and +205 m3 on the falling tide (gross 510 m3), net
  +7.6 (J331 +10.0). Surcharged-step share of the net +0.6 m3, so H1 (crown crossing) is rejected as a net cause; the
  swing cancels over a full tide and is not attributed here.
- H3 (falling tide gates): gated outfall ends +21.5 m3 net, the edge half, already in fullyCorrectedPct. H (held rule):
  outfall ends -465 m3 in hour 0 = the known EXP-713 A2 deletion of sea water behind shut flaps (708 A2's job).
- H4: HEAD_TOLERANCE 0.0001 + MAX_TRIALS 20 moved the junction net 7.6 -> 11.2 m3 (0.1 pt of the books); predicted
  < 20 %, it was 47 % of a tiny number. Start step unchanged (41.0). Not a tolerance fault.
- Pass line (written for the post-step-1 junction residual): NO LEAD there. The question is answered by the start step,
  confirmed by the EXTRAN variant. Next: EXP-717, a start-state books term (no SWMM change), predicted to bring EXP-312
  S and H inside +-1 %.
