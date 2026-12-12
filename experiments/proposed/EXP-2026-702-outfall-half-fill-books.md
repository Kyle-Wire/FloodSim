# EXP-2026-702: the outfall half of the last pipe in SWMM's books (FLD-E5b)  (short proposal, T2)

Model / component: FloodSim / SWMM books (src/swmm.js), shared   Owner: Core ("Fix shared FloodSim solver faults")   Date: 12 Dec 2026   Status: Proposed
Champion commit: main bd3ef87   Candidate branch: claude/core-outfall-books-12120149 (PR 75)   Flood type: Core

1. **Question.** After the shaft-water correction (EXP-701), K1, K5 and K9 still miss by −1.8 to −3.9 %, the sign of
   compound's B5 (outfall half of the last pipe filled by the imposed stage). Is all of that residual the outfall half?
   Source read (T0): dynwave stores a conduit as L·(a1 + a2)/2 (dwflow.c), the conduit's single flow q enters only the
   upstream node's balance, and an outfall has no balance of its own (node.c sets its volume to 0). So the half
   L·a_out/2 at an outfall end changes with the imposed stage while no booked flow fills it. H-B5: residual =
   −Σ (L/2)·[a_out(end) − a_out(start)] over conduits touching an outfall. H-alt: the residual also holds a time-step
   term (flow booked at the old vs new step) that this does not capture.
2. **Prediction.** Adding H-B5's term to the EXP-701 correction brings K1, K5 and K9 within 1 % for the 2 m stub, the
   0.5 m stub (lengthening off) and no stub at all, where scored; the six cases EXP-701 closed move by under 0.2 point.
   Lengthening (on by default) changes the conduit's routing length; the term uses the .inp length, so lengthened
   cases may keep up to ~1 point of residual: if so the fix is to read the routing length, not to drop the idea.
3. **Test.** T2 CPU, compound sandbox rule 'local': K1, K5, K9 with stub 0, 2 m, 0.5 m (lengthening off); then all 14
   cases with the champion network (no stub). Unit check: a pipe filled only through a FIXED-stage outfall.
4. **Pass line.** K1, K5, K9 fully corrected within 1 % in all three stub settings; no other case leaves 1 %. Drop H-B5
   if any of K1/K5/K9 stays over 2 % with lengthening off.
5. **Cost.** CPU only, ~45 min in the cloud, 0 GPU. Standing approval 11 Dec (coordinator).

## Result (append only, never edit the lines above)
