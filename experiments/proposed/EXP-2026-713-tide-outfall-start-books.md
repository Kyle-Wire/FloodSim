# EXP-2026-713: tide-outfall SWMM books start a tide's worth of water short  (short proposal, T1)

Model / component: SWMM coupling (src/swmm.js open, app/map.js shore runs, SWMM-alone tools)   Owner (thread): Core
cycle 5   Date: 2026-12-16   Status: Proposed   Flood type: shared (tidal, compound, surge)
Disclosure: written after the diagnosis below (cloud CPU, A3 repro) and before the fix is built or scored.
Approval: standing approval 12 Dec (T1, CPU, < 1 h, DEV).

1. **Question.** Tidal EXP-305 A3 (SWMM alone, edgemere build B, 36 tide outfalls, 12 h around HW 19 Apr 2026) books
   -40.9 % raw, -41.0 % shaft-corrected, -11.4 % with the EXP-702 edge half; in and out differ by 39 m3 but storage
   ends 1,155 m3 higher. Compound EXP-520 (Beach 35, build B) books CB -4.0 %, TB -10.4 %. Where does the water come from?
   **Diagnosis (done, T0/T1, before this proposal).** benchmarks/core/exp713/repro.mjs reproduces A3 exactly (5 s).
   No setting cures it (fixed step -39.7, no lengthening -40.7, EXTRAN -56.5, MIN_SURFAREA 12 -25.5, 0.5 s step -34.6,
   cold start -41.0 %). A native build of the same SWMM 5.2.4 source with per-step storage books (scratch, not kept)
   shows **1,070 m3 of storage appear in the FIRST routing step with 0.3 m3 booked, 1,063.5 m3 of it in the 36
   conduits that touch a tide outfall**. SWMM books Initial Stored Volume at swmm_start, when a NORMAL outfall's depth
   is its normal depth (about 0: the API stage is set only after start) and each conduit's depth is the average of its
   end depths. The first step puts the outfall end at the tide and the conduit at (a1 + a2)/2: a tide's worth of
   water in the outfall halves, never booked. After step 1 the 12 h books close within 44.7 m3 (edge half 23.9 +
   junctions 20.7). The EXP-702 edge half (807 m3) caught only part of it because it is measured at open, at the
   pre-tide outfall depth, and the start used average depth, not average area.
   Setting the outfall stages after swmm_open and before swmm_start (SWMM's own init then uses them) in the native
   build: step-1 jump 1,070 -> 41 m3, raw continuity -40.9 -> -2.1 %.
2. **Prediction.** Candidate `startStage` (off by default): `SWMM.open(inp, { outfallStages })` sets each named
   outfall's stage between swmm_open and swmm_start; app shore runs (hotStage) and the SWMM-alone tools pass the
   starting stage. A3 with it: raw -2.1 +- 0.3 %, shaft + edge corrected within +-1.5 %. Heads after the first hour
   within 2 cm of off at every junction (only the start changes). Off: identical to today (-40.93 %).
   Compound EXP-520's CB/TB gap is the same start fault in part: predicted smaller, not zero (2D exchange books too).
3. **Test.** T1 cloud CPU: repro.mjs with and without the option; per-junction head difference vs off after 1 h;
   compound sandbox K4/K5/K7/K9 (benchmarks/compound/run.mjs, hot start) books with and without; new unit checks in
   the SWMM suite; npm test.
4. **Pass line.** (a) A3 fully corrected |error| <= 2 % with the option (raw <= 3 %). (b) Off byte- and number-
   identical (A3 -40.93 %, every suite unchanged). (c) Junction heads after 1 h within 2 cm of off. (d) Compound K
   cases with the option: books no worse than off, flood answers (depths at the K points) within 1 cm. (e) npm test
   passes. Any miss = FAIL as written, option stays off.
5. **Cost.** Minutes of CPU. No GPU. Tidal 305-r2 / 311 and compound 520 reruns are the owners' own runs.

## Result (append only, never edit the lines above)
