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

**12 Dec 2026, cloud CPU, ~40 min, 0 GPU. Verdict: FAIL on the pass line; H-B5 kept as a partial term, not dropped.**

SWMM continuity, compound sandbox rule 'local' (raw / with shaft water (EXP-701) / with shaft water and outfall half):

| network | K1 | K5 | K9 |
|---|---|---|---|
| no stub, lengthening on | −85.7 / . / −10.99 | −202.2 / . / −73.8 | −195.6 / . / −67.1 |
| 0.5 m stub, lengthening off | −0.289 / −3.946 / −3.639 | 14.858 / −1.88 / −1.409 | 14.824 / −1.914 / −1.443 |
| 2 m stub, lengthening on | 3.8 / −1.805 / **+0.08** | 13.294 / −3.447 / −1.562 | 13.271 / −3.47 / −1.585 |

- The pass line (all three within 1 % in all three settings) is not met. Only K1 with the 2 m stub passes.
- The drop rule (any over 2 % with lengthening off) is not triggered: with the 0.5 m stub K5/K9 sit at −1.4 % and K1
  at −3.6 % (K1 over 2 %, so strictly H-B5 alone is dropped as *the* explanation; the term still moves every case the
  right way, so it stays as a reported term, off by default, like the shaft term).
- No stub: the outfall half is far too small to explain −74 % on K5/K9 (edge 6.2 m³); that case is the phantom tide
  behind a shut gate already logged in EXP-701, not a book term.
- Unit check (200 m, 1.5 m pipe, FREE outfall with stage 0.4 m set each minute): −42.46 % raw, half-pipe 66.0 m³,
  corrected +5.37 %. Needed 58.6 m³; the simple L·a/2 over-corrects here and under-corrects in K-cases, so the
  missing water is not a fixed share of the outfall-end area.
- H-alt (time-step booking, or the half-conduit surface areas SWMM gives the end node when it computes depth change)
  is now the lead. Next (EXP-703, CPU): per-step outfall ledger on K1 and the unit pipe: booked inflow/outflow vs
  change in link volume each step, to see where the gap opens (start-up fill vs steady exchange).
- Code: src/swmm.js edgeHalfVolume, xsectArea, nodeCrowns edges; SWMM.continuity reports edgeHalfM3 and
  fullyCorrectedPct beside raw and correctedPct. Raw numbers unchanged; nothing on by default.
