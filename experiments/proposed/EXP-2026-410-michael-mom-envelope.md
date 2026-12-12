# EXP-2026-410: Does NHC's Cat-5 worst case hold at a real Cat-5 landfall (Michael TEST marks)?  (short proposal, T1)

Model / component: surge product layer (no model run)   Owner (thread): Improve storm surge flooding under the new standard   Date: 12 Dec 2026   Status: Proposed
Champion commit: main   Candidate branch/commit: claude/project-thread-f9f6rh   Flood type (FloodSim only): storm surge

1. **Question.** EXP-409 passed an easy envelope test (moderate storm, New England). Michael made landfall as a
   Category 5, so the Cat-5 MOM is the honest ceiling. Do Michael's surveyed flood depths (TEST marks only, height
   above ground) stay under it? Kills "MOM as a safe worst case" if real water topped it at more than 5 % of marks.
2. **Prediction.** Written before reading any depth. Inside the Cat-5 area >= 90 %; depth <= Cat-5 bin top at
   >= 95 % (MOM is the max over thousands of storms incl. worst track and tide); best-matching category Cat 3-4 in the
   median (Michael's peak surge was local; most marks sit tens of km from it).
3. **Test.** T1: fetch-michael-hag.py on THE-COW (TEST rows only), then `mom_envelope.py`'s rule on those marks
   (outdoor, Fair or better; 3x3-cell look-up; all marks south of 36.75 N so the worst case = Cat 5).
4. **Pass line.** HOLDS if >= 90 % inside Cat 5 and >= 95 % of depths <= the Cat-5 bin top. Misses listed by place.
5. **Cost.** CPU minutes, one STN call. No GPU.

## Result (append only, never edit the lines above)
