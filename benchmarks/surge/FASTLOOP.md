# Storm surge fast loop (coastal P4)

*Written 10 Dec 2026, before any FloodSim run at these sites. Disclosure: the no-model baseline below (tide-gauge peak
against every Sandy mark) and the two data-only fixes scored on it were computed the same evening, before the pass rule
was written down. They read every Sandy mark's elevation, so Sandy 2012 is a spent DEV event as a whole; its TEST and
SEALED boxes are held out only in the sense that no model has been run on them.*

Why: FloodSim holds a water level on tidal edge cells (`src/compound.js`, `src/history.js`) and reports will show
NOAA's 100-year high water as a labelled scenario (CHI D96). None of it has been compared with a surveyed flood mark.
FloodSim has no wind setup inside its box, no waves and no breach, so a surge test asks two separate questions:
1. **Edge level:** is the tide gauge's level the right water level for this block? (No model needed.)
2. **Spreading:** given that level on the edge, does FloodSim put the right water at the marks?

## Data
- USGS Short-Term Network high-water marks, Sandy 2012: 910 marks (902 coastal, all NAVD88), `data/sandy-hwms.json`,
  fetched on THE-COW by `fetch.mjs` from api.waterdata.usgs.gov/stnservices (US government work).
  `data/stn-events.json` holds mark COUNTS by event and state, no elevations, for choosing exam events.
- NOAA CO-OPS verified 6-minute water levels, 28-31 Oct 2012, `data/sandy-coops-peaks.json` (public domain).

## Step 0: the no-model baseline (`baseline.py`, done)
Error = gauge peak − mark. Nearest gauge with a complete record, marks within 60 km (the app's limit):

| Marks | n | Median miss | Median error | Within 1 ft |
|---|---|---|---|---|
| All within 60 km | 836 | 0.27 m (10.7 in) | 0.00 m | 55 % |
| Within 20 km of the gauge | 378 | 0.18 m (7.1 in) | −0.01 m | 68 % |
| Within 10 km | 190 | 0.15 m (5.8 in) | −0.01 m | 73 % |
| Open ocean shore | 61 | 0.64 m (25 in) | −0.22 m | 33 % |
| Bay or harbor | 374 | 0.25 m | −0.03 m | 58 % |
| Sound | 74 | 0.31 m | −0.08 m | 49 % |
| Tidal river or creek | 322 | 0.27 m | +0.09 m | 58 % |

Every model run is scored beside this row for its own marks. A run that cannot beat the gauge peak adds nothing.

**Finding F-S1 (data fault in the replay).** Sandy Hook (8531680) stopped reporting at 23:36 UTC on 29 Oct at 3.18 m,
on the rising limb; The Battery peaked at 3.44 m at 01:24 UTC. The replay takes the nearest gauge and `levelAt` holds
the last reading, so a box nearest Sandy Hook gets a clipped surge that never recedes. 111 marks are nearest Sandy
Hook: with the app's gauge their median miss is 0.61 m (bias −0.24 m); with the nearest complete gauge 0.46 m (−0.07 m).

## Fixes (each off by default; off is the app as it was)
| Key | Switch | What | State |
|---|---|---|---|
| S1 | `wlGuard` | a gauge whose highest reading sits at the end of its record or beside a gap of over an hour is skipped for the next nearest complete record within 100 km (`recordFault`, `tideGaugesNear`; `tests/run-surge-tests.mjs`) | built; data-only gain 0.14 m at the 111 clipped marks |
| S2 | `wlBlend` | blend the complete gauge records within 85 km by distance^-2.1 (`blendWaterLevels`; variant S2 = S1 + blend). Came from the BO + compressor loop: Protocol 33 named `gauge_gradient`; Bayesian optimization then tuned power and reach in 12 tries on the Sandy marks (gridzip-lab Protocol 35): 0.273 → 0.234 m (10.7 → 9.2 in) over 836 marks, NY 0.23 → 0.15 m, CT 0.20 → 0.16 m, NJ and MA barely move, better in 4 of 5 held-out state folds, neither knob on a bound. At the tuned setting the compressor names nothing that transfers. The fit is on gauge peaks, on DEV | built, off by default; model run pending |
| P | `drainSrc network` | the synthetic sewer under a surge (outfalls below the water) | existing switch |

Not fixable by a switch: waves on the open coast (the open-ocean row). Those marks are scored apart and the report
label says so.

## Sites and split (`select.py`, by rule)
Coastal marks outdoors, quality Fair or better, within 60 km of a complete gauge, binned to 0.03° × 0.04° cells; a cell
with 3 or more marks is a site, its box the marks' bounds plus 300 m (0.6 to 1.7 km half-width). 43 sites. Within each
water class, in id order, sites take DEV, TEST, SEALED in turn: 15 DEV, 15 TEST, 13 SEALED. The fast loop uses 8 DEV
sites (seed 31): one drawn from the clipped-gauge boxes first, then a draw spread over the water classes.

## What is scored (`score.mjs`)
At each of the site's marks: the model's highest water level within 3 m against the mark (the app's own scorer;
indoor marks and marks under decks are skipped by it), and wet or dry. Beside it, the gauge-peak baseline at the same
marks. A run with no tide on its edges is a setup fault, not a score.

## Pass rule (one line, written before any model run)
A variant is KEPT if the median |miss| over the fast-loop marks falls by at least 1 in against the current model and
the wet share does not fall; the model is ready for its TEST exam at median |miss| ≤ 1 ft with median error within
±8 in and no more than 2 in worse than the gauge-peak baseline at the same marks.

## Order
1. Probe (4 short runs): A at NY-1356--1850 (East River, Battery 2 km), CT-1372--1828 (sound, Bridgeport 6 km) and
   NJ-1348--1856 (Raritan Bay, clipped gauge), plus S1 at NJ-1348--1856. Widen to the 8 sites only on a clean probe.
2. Compressor on the model's misses (gridzip-lab `physlib/surge_terms.py`, `physics/flood_surge_p33.py`).
3. Exam events, chosen from counts only: the brief named Ida 2021 in Louisiana, but STN holds 3 coastal Ida marks
   there. Surge candidates with marks: Michael 2018 (FL Panhandle, 480 coastal), Isabel 2003 (MD and VA, 312), Isaac
   2012 (LA and MS, 113), Laura 2020 (LA, 15). The compound thread keeps Florence 2018, Matthew 2016, Irma 2017, Harvey
   2017 and Ian 2022 (agreed 10 Dec): surge does not read them. A final exam needs 30 or more fresh sites from events
   other than Sandy.

## One system (compound thread's INTERFACE.md, FloodSim branch claude/project-thread-9b8l11)
Surge, tidal and sea-level rise share the coast block. Every surge fix is an app input that is off by default; after a
change to the stage edge run `node benchmarks/compound/run.mjs --check`; check each real run with
`node benchmarks/compound/verify.mjs <run folder> --want coast,surge` (a tide that finds no edge water quietly becomes
a free outfall). With drains on, `localTail` (that branch) is the variant to try beside P.

## Amendment P2 (10 Dec 2026, written before any P2 run): rivers and far-from-gauge sites, and S2 in the model
Why: the compressor sweep (gridzip-lab Protocol 37) found the gauge-peak baseline misses most up tidal rivers and
creeks and far from the gauge, and that the `gauge_gradient` term does not survive a null that keeps each gauge's marks
together. Probe 1 so far: next to The Battery the model equals the baseline (0.06 vs 0.05 m); at Stratford CT the model
beats it (0.07 vs 0.21 m). P2 asks where the model earns its keep and whether S2 helps inside the model.
- A runs (5): NJ-1348--1857 (river, 34 km from a complete gauge), CT-1371--1835 (river, 16 km), NY-1358--1851 (river,
  7 km), CT-1375--1821 (river, 32 km), NY-1363--1839 (bay, 22 km).
- S2 runs (4, `wlGuard` + `wlBlend`): NJ-1348--1856, NJ-1348--1857, CT-1372--1828, CT-1371--1835.
- One-line rules. Model vs baseline: the model "earns its keep" on rivers and far sites if its median |miss| over the
  P2 A marks is at least 1 in below the gauge-peak baseline at the same marks. S2: KEEP if median |miss| over the four
  S2 sites drops at least 1 in against the same sites' A (NJ: S1) runs and no site grows by more than 3 in.
- After P2 the model misses (measured minus model, per mark) go to the compressor with nulls clustered by gauge
  (`guards.analyse(null_clusters=gauge)`), and any named term becomes the next switch for `physlib.bo_loop`.
