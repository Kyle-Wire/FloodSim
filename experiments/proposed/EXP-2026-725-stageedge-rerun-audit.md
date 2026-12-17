# EXP-2026-725: which owners' stageEdge reruns ran with stageHead or thinFilm (input to Kyle's stageEdge default call)  (short proposal, T0)

Model / component: GPU stage edge (EXP-710 stageEdge)   Owner (thread): Core cycle 13   Date: 17 Dec 2026   Status: Proposed
Seen: EXP-722 (stageEdge acts only with stageHead or thinFilm/implicitFriction; bit-identical otherwise).

1. **Question.** Of the reruns counted for the stageEdge flip (sea level EXP-614, surge EXP-417, compound EXP-521, tidal
   EXP-314), which had stageHead or thinFilm on, so that they exercised the flag? Which owners' current champions or
   queued runs use either switch, so that a flip would change their results?
2. **Method.** Static (T0): read each rerun's run script, settings, saved summary/score files and registry text in
   FloodSim (all remote branches) for stageHead, thinFilm, implicitFriction, stageEdge; record the evidence line.
3. **Prediction.** Surge EXP-417 used stageHead (EXP-401-406 made it surge's fix) and so exercised the flag; sea level
   614 and compound 521 did not; tidal 314 did not (EXP-722). Champions using stageHead: surge; thinFilm: sea level's
   EXP-606 lead only (not a champion).
4. **Pass line.** None (an audit): a table with one evidence line per rerun and per owner; "unknown" where no saved file
   says. It feeds the coordinator's card for Kyle; it changes no default.
5. **Cost.** Minutes, no runs. Standing approval 12 Dec (T0).

## Result (append only; 17 Dec 2026 ~03:35Z, static read of FloodSim remote branches, no runs)
Prediction held except sea level, which added stageHead cases of its own.
| Rerun | Owner | stageHead / thinFilm | Exercised stageEdge? | Evidence |
|---|---|---|---|---|
| EXP-417 Westport S7 / S7E (THE-COW GPU) | surge | stageHead ON | yes | branch hjdn1w/deyyqr EXP-417 file: "S7 (EXP-403: sensor edge, stageHead on, replayInflow)"; `benchmarks/surge/build.mjs` S7 = S6 + stageHead. On-off <= 0.008 mm at marks, <= 1.19 mm on the map. |
| EXP-614 lip boxes (cloud SwiftShader) | sea level | main cases off; 3 extra cases stageHead ON (reported, not judged) | yes, on the 3 extra cases | branch vyo1oi `benchmarks/slr/sandbox/gpu/page.js` l.58-60; results json: on/off GPU/CPU 1.000002-1.000082 (lip S H 0.2 +stageHead: off 1.000082, on 1.000002). |
| EXP-521 edgemere (THE-COW GPU) | compound | stageHead false; thinFilm not set | no | main `benchmarks/compound/results/exp521/` settings `"stageHead": false`. |
| EXP-314 Hamilton walled box | tidal | neither | no | EXP-722 (Core cycle 12). |
Owner champions that would change if stageEdge flips: surge (its replay settings carry stageHead: `build.mjs` Michael G/S
variants, PIN-MICHAEL.md), and any app run with the thin-film box (F26) ticked (`app/map.js` thinFilm ->
implicitFriction). Tidal, compound, sea-level champions use neither, so a flip leaves them bit-identical (EXP-722).
So two exercised reruns exist (surge 417, sea level 614's stageHead cases), both showing no harm; the call is Kyle's.
