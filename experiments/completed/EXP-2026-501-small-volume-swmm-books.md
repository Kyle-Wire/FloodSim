# EXP-2026-501: Where does the water go when a submerged outfall's SWMM book misses?  (short proposal, T2)

Model / component: FloodSim, SWMM coupling (Coupler + toINP)   Owner (thread): compound (owner of the one-run interface and its pipe books)   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000   Candidate branch/commit: none (diagnosis); claude/project-thread-eyuo30   Flood type: Compound (cross-type: tidal TSH3, sea-level EXP-600, sandbox K7/K14)

1. **Question.** SWMM continuity misses 1 to 16 % whenever a pipe ends at an outfall under a tide stage: K7/K14 −1.16 %,
   EXP-500 S3 −3.44 % (≈7 m³ of ≈190), sea-level EXP-600 gated −15.8 %, tidal TSH3 −4 to −13 %. Rain-only networks
   close (S2 −0.38 %, K2 fine). Competing causes: **B1 start-up fill** (empty pipes behind an outfall already under the
   stage fill in the first steps, and that inflow is not booked); **B2 surcharge slot** (Preissmann slot storage under
   `pressurise` is not counted in stored volume); **B3 reverse flow at the outfall** booked inconsistently (F30: outfall
   INFLOW positive both ways); **B4 street exchange** (inlet return/overflow when the network fills from below).
   This test splits B1-B4 on the S3 scene. It kills B1 if a hot start leaves the miss unchanged, and so on.
2. **Prediction (before running).** I expect B1 first: S3 starts with the outfall 0.48 m under the stage and the pipes empty.
   - V2 hot start (`hotStage` = starting tide): error under 1 % if B1; unchanged if not.
   - V3 tide starts 0.1 m below the outfall invert (no submerged start): same as V2 if B1.
   - V4 no slot (`pressurise` off, EXTRAN surcharge): error moves by more than half if B2.
   - V5 tide peak 1.0 m (never reaches the street, so no inlet exchange): error stays if B1/B2/B3; gone if B4.
   Must not change: the street level at high water (1.400 m in S3), within 0.005 m.
3. **Test.** T2, `node benchmarks/compound/sheet.mjs --cases S3` with env knobs SHEET_HOT, SHEET_MEAN, SHEET_PEAK,
   SHEET_NOSLOT (new; defaults reproduce EXP-500 exactly). Bucket SANDBOX.
4. **Pass line.** A cause is named only if its variant moves the error below 1 % (or by more than half) while the others
   do not. If none does, the fault is inside the exchange and the next step is a per-exchange volume ledger. No fix is
   built in this experiment.
5. **Cost.** CPU only, 4 runs × ~7 min in the cloud. No GPU.

## Result (append only, never edit the lines above)
**11 Dec 2026, commits 574d0c6 + ledger in sheet.mjs (SHEET_LEDGER=1), CPU.** Results `results/sheet-exp501-*.json`.

| Variant | SWMM in / out / final stored, m³ | Book | Street level at HW | Reading |
|---|---|---|---|---|
| S3 (EXP-500) | 184 / 160 / 31 | −3.44 % | 1.400 | baseline: ≈7 m³ unbooked |
| V2 hot start | identical to S3 | −3.44 % | 1.400 | inert here: start tide (−0.32 m) is at J0's invert, so `hotStage` fills nothing |
| V3 tide starts below the outfall invert | 180 / 172 / 13 | −3.00 % | 1.400 | **B1 as written dropped**: no submerged start, same miss |
| V4 no slot (EXTRAN) | 10,721 / 15 / 31, flooding 10,683 | −0.08 % | **1.441** | fails "must not change": without the slot the coupling loops (network floods the street 4 cm over the tide). B2 not testable this way |
| V5 tide peak 1.0 m (no street exchange) | 32 / 8 / 31 | −19.9 % | dry | **B4 dropped**: same ≈7 m³ with no inlet exchange |

Volume ledger (every 2 s: node + pipe cross-section volumes against integrated junction inflow and the outfall pipe's
flow) shows when it goes missing: **while the stage at the outfall crosses the outfall pipe** (V5: 6.2 m³ in C0 at t = 2 s
with no inflow; V3: 0 at t = 122 s, then 7.0 m³ stored against 1.5 m³ of measured backflow by t = 3,122 s as the tide
passes −0.8 to −0.2 m). The miss (5.5 to 6.2 m³) is about **half the outfall pipe's full volume** (C0: 39.5 m × 0.6 m,
11.2 m³). New lead **B5**: SWMM books the last conduit's volume from its two end depths, and the outfall end's depth is
imposed by the stage, so the outfall half of that pipe fills by geometry with no flow booked. While pipes are full and
pressurised the ledger's miss shrinks (slot storage is not in my ledger), then returns on the falling tide.
Pass line: no listed cause met it; B5 named, untested. Next: EXP-2026-502 (scale with the outfall pipe's volume; a short
stub conduit at the outfall).
