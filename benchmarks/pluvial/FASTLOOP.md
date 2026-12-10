# Street ponding fast loop (pluvial P1)

*Written 9 Dec 2026, before any model run at these sites and before any FloodNet depth was compared with a model.*

Why: every buyer report runs rain on the block, and the only street-depth test so far (Forest Hills under Ida,
docs/METHODS.md 5.9) failed: 0.67 m RMSE, 0.15 m low, 7 of 25 flooded places dry. The river fast loop
(benchmarks/cycles/c2) does not test this.

## Data
FloodNet NYC street sensors through NYC Open Data: sensor metadata `kb2e-tjy3` and flood events `aq7i-eu5q`
(peak depth in inches and a one-minute depth series per event), read 9 Dec 2026: 496 sensors, 3,714 events. NYC Open
Data's FAQ says "There are no restrictions on the use of Open Data"; the dataset page names no licence, so the
commercial-use reading rests on that FAQ line. Only sensors FloodNet marks as not tidally influenced are used here.

## Storms and split (by rule, `select.py`)
A storm is a local day with at least 40 non-tidal sensors recording a flood and a median peak of at least 2 in.
Six storms qualify. In date order they alternate DEV, TEST, SEALED:

| Storm | Role | Non-tidal sensors wet / active |
|---|---|---|
| 30 Oct 2025 | DEV | 102 / 273 |
| 20 May 2026 | TEST | 80 / 346 |
| 18 Jul 2026 | SEALED | 64 / 380 |
| 20 Aug 2026 | DEV | 77 / 391 |
| 23 Aug 2026 | TEST | 54 / 391 |
| 12 Nov 2026 | SEALED | 42 / 395 |

Disclosure: the per-storm counts above and the DEV sites' peak depths (sites.json) were seen when this was written.
No TEST or SEALED depth has been read per sensor, and none may be until a candidate goes to its exam.

## DEV set
Ten sensors active on both DEV storms, picked with seed 31: five that peaked at 4 in or more on a DEV storm, three
wet but under 4 in, two dry on both. `sites.json` lists them. Each site is a box of about 600 m around the sensor at
1 m (2 m solver), rain from MRMS as in METHODS 5.9. Ten sites times two storms gives 20 site-storms, 9 of them dry.

## What is scored
At the sensor's cell: the model's peak depth against the sensor's peak depth, taken at the lowest cell within 5 m
(the sensor reads the low point beside its pole). Wet means 2 in (0.05 m) or more.

## Pass rule (one line)
A variant is KEPT if the median |miss| over the 20 site-storms falls by at least 1 in (0.025 m) against the current
model and wet/dry agreement does not fall; the model is ready for its TEST exam when median |miss| is at most 6 in
(0.15 m) and wet/dry is right at 75 % of site-storms or more.

## Variants to try first (each behind an existing switch; off = today's model)
| Key | Switch | Why |
|---|---|---|
| A | as the report runs it (synthetic pipes, 10-yr sizing) | baseline |
| S | drainage none | the ceiling (street sandbox F23) |
| P5, P2 | `designAri` 5, 2 | "sized for the 10-yr storm is not a 10-yr sewer" (F16); NYC's sewers were mostly built for about 1.75 in/hr |
| R | rain scaled to the nearby gauges' median ratio | MRMS read 0.8 of gauges at Forest Hills |
| X1 | 1 m solver | F12, F22: 2 m cells close 1 m gaps and lose the street crown |

Order: a 3-site probe of A, S and P5 first (about 9 short runs), and widen only on a signal. CPU or AWS while the
river fast loop holds THE-COW's GPU. Then the compressor (gridzip-lab `physlib/pluvial_terms.py`, Protocol 31) on the
misses before any hand tuning.

## Amendments
**A1 (9 Dec 2026, evening; no model run has been made or read).**
- Scoring uses the app's own point score, so every thread reads the same number from a run's `calibration.csv`: the
  highest wet 1 m pixel within 3 m of the sensor whose ground is not above the sensor's (+0.3 m), minus the ground at
  the sensor (`app/map.js scoreNow`). This replaces "the lowest cell within 5 m". `score.mjs` reads it.
- A batch cannot change the replay date or the drainage source per job, so each site-storm is its own project and S is
  a second project (`build.mjs`); P5 and P2 are batch variants of the first.
- New variant **O**: an off-site tailwater or capacity cap. The compound thread found that pipes leaving the box end
  100 m off-site at a normal-depth outlet with nothing full downstream, which may be why the synthetic network drains
  better than real sewers. Tried only after A, S and P5 are read.
- Kept drain variants are rerun by the compound thread with the tide on before they are called kept (`localTail`).

**A2 (9 Dec 2026, evening; still no model run).** Kyle's rule for every fast loop: tune one or two knobs with Bayesian
optimization (`benchmarks/cycles/bo/bo.py suggest`, FloodSim PR 56) rather than a grid, run the misses at the best
setting through the compressor (gridzip-lab `physlib/pluvial_terms.py`), and make each term it names a new switch for
the next round. Here the first knob is the drain capacity factor, after the A, S and P5 probe shows the bracket holds
the measured depths. Tuning uses DEV site-storms only; the KEEP rule above is unchanged.

## A3 (10 Dec 2026, written before the runs): baseline at all 10 DEV sensors, both DEV storms

Probe 1 scored 3 of 20 site-storms. Round 2 runs today's model only (drains "network") at the other 7 sensors on
2025-10-30, then all 10 on 2026-08-20 (17 runs). No variant is judged here, so there is no keep/drop: the result is
the baseline every later variant is scored against, read against the exam-ready line (median |miss| <= 6 in and
wet/dry >= 75 %). Engine = probe 1's plus 171d41c (per-grate backflow books; exchange untouched), so the three
probe-1 base runs stay comparable. Alongside, a CPU look at why Utica Ave reads about 10 in too deep.
