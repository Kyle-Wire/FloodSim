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
