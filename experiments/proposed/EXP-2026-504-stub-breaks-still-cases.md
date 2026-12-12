# EXP-2026-504: Why does the outfall stub break the still cases (K1, K5, K9)?  (short proposal, T2)

Model / component: FloodSim, toINP `outfallStub` (off by default)   Owner (thread): compound   Date: 12 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate: claude/project-thread-eyuo30   Flood type: Compound (shared drainage code; Core verifies)

1. **Question.** With a 2 m stub, K1 (still tide) books +3.8 % and K5/K9 (gate held shut) +13.3 % (≈2 m³ on 15 m³),
   though they pass without it. Competing causes: **L** SWMM lengthens the 2 m stub to its Courant length
   (LENGTHENING_STEP = routing step), changing its volume and roughness in the books; **J** the stub junction, always
   under the stage, books surcharge storage differently (minimum surface area 1.2 m²); **S** the stub is simply too
   short, so its own half-fill is a large share of the tiny volumes in K1/K5.
2. **Prediction (before running).** I expect L. On K1 and K5, rule 'local', stub 2 m: (a) lengthening off → books under 1 %
   if L; (b) stub 10 m with lengthening on → under 1 % if L (a 10 m pipe needs no lengthening) and also if S fails to
   explain it, worse if S; (c) both off → reference. If neither (a) nor (b) closes K5, J stands.
3. **Test.** `COMPOUND_STUB=<m> COMPOUND_NOLENGTHEN=1 node benchmarks/compound/run.mjs --cases K1,K5 --rules local`.
   SANDBOX. Then, for any variant that closes K1/K5, the full 14 × 2 rules and the sheet S3/V5 before Core verifies.
4. **Pass line.** A cause is named if its variant brings K1 and K5 under 1 % while S3 stays under 1 %. A variant goes to
   Core for verification only if it then passes every case that passes with the stub off.
5. **Cost.** CPU, 6 short runs (~5 min), then one full sandbox (~35 min) if a variant closes.

## Result (append only, never edit the lines above)
