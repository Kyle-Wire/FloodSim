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
12 Dec 2026. Heights fetched on THE-COW (5aada3a; first run had the wrong field name and gave no heights; fixed
from a key count only). 183 of 202 TEST marks carry a height; 114 are outdoor, Fair or better. `mom_envelope.py
--michael`: results/michael-mom-envelope.json, residuals/michael-mom-envelope.csv, chart 18.

- Inside the Cat-5 area: 114 of 114 (100 %; prediction >= 90 % HELD).
- Depth <= Cat-5 bin top: 100 % (prediction >= 95 % HELD). Cat 4 100 %, Cat 3 100 %, Cat 2 97.4 %, Cat 1 79.8 %.
- Median MOM minus Michael: Cat 1 +3.4 ft, Cat 2 +7.3, Cat 3 +10.9, Cat 4 +16.4, Cat 5 +17.4 (bins over 20 ft
  counted as 20.5). Best match Cat 1 (prediction Cat 3-4 MISSED). Deepest mark 8.5 ft (Taylor County); its Cat-1
  worst case is 13-14 ft.
- **Verdict: ENVELOPE HOLDS** at a real Cat-5 landfall's TEST marks. Caveat: the TEST marks sit mostly east of
  landfall (Franklin to Taylor County), not in Mexico Beach's core; the SEALED half stays unread.
- Fix made with this run: the median-match line counted the open "over 20 ft" bin as 999 ft; now 20.5 ft, and a
  category with no grid at the marks is left out. EXP-409's Cat-4 figure becomes +16.9 ft (was +17.5); its verdict
  and every share are unchanged.

**What it means, across both storms:** NHC's maps never under-called real water at 346 marks; the Cat-1 map
alone covered 80-94 % of them, with ~3.5-4 ft to spare in the median. A report can show "worst case by hurricane
category" at the house as an honest ceiling. It is a "could reach", not a forecast, and NHC rates it community scale.
How (and whether) it goes in the report is Kyle's call.
