# Tidal (sunny-day) flooding: Stages 1-4 under the Model Development Standard v1.0

*11 Dec 2026, tidal owner thread "Improve tidal flooding under the new standard". CPU and desk work only; no new model
run was started or scored. Builds on `FASTLOOP.md` (A1-A6.2) and `pathcheck/FINDINGS.md`; numbers come from there unless
named. DEV data only (no TEST or SEALED depth has been read).*

## Stage 1: understand

- **Champion:** `main` c605000, every switch default. The tidal record lives on branch `claude/project-thread-fu9288`
  (draft PR 53); nothing tidal is on by default.
- **What the app does for a dated sunny-day tide:** `stormSrc hist`, event `date`: zero rain, observed water level on
  open-water edge cells from the gauge the app picks (The Battery for Jamaica Bay boxes), 12 h before to 6 h after the
  highest water of date ±1 day. Drains are the synthetic network; every outfall is off-site with no tide on it
  unless `shoreOutfalls` is on.
- **Baseline (A4/A5 runs, 15 Nov 2024 + 1 Mar 2025, hamilton + beach84, 12 readings, 7 wet):** model wet median
  |miss| 8.55 in on the A5 point read (5.87 in on the retired 5 m read); lidar bathtub B1 2.37 in (Battery) / 2.78 in
  (Inwood). The bathtub beats the model.
- **Classification (Stage 1 list):** input/data (edge gauge, lidar ground), boundary condition (edge gauge position;
  tide through outfalls), coupling (2D surface + SWMM outfalls, tide gates), geometry/discretisation (2 m solver,
  thin sheets on flat streets), measurement/validation (sensor point and read, outages). Several act together.
- **TD probe (A6.1):** stopped on Kyle's pause. Run 1 of 5 complete (beach84 TI, 19 Apr 2026 tide,
  `runs/2026-12-11_160838_Tide-replay-Existing-condition` on THE-COW, unscored); run 2 (beach84 TID) was killed
  mid-run by a watcher that matched an old log line, and must be redone if TD resumes.

## Stage 2: diagnose (chart: project files `flood-tidal/10-stage2-which-path.png`)

Observed facts, 13 usable tide-driven sensors, onset levels on the Inwood scale:

| Group | Sensors | What the levels show |
|---|---|---|
| Open land path | Hamilton 161st, 102nd, Russell St 1, 1st St/104th, Davenport Ct 1-2; City Island Ditmars 2 | Lowest level that opens a land path sits 1-4 in **below** the observed onset (Ditmars 1.5 in above). Davenport sits behind a 1.31 m rim; onset 1.43 m (0.11 m unexplained). |
| Drain path | Beach 84 St x2, Beach 35th, Beach 38th, Beach 59th | No land route until 10-25 in above onset. Estimated drains + `shoreOutfalls` open within 2-6 in of onset at 4 of 5; Beach 59th ends at a shut gate. |
| Behind marsh / culvert | Snake Rd 1, Church Rd | Street peaks 9.6-15 in below the bay gauge, ~35 min late. Out of drain and edge-level verdicts. |

Measured spread and direction: on open streets the model under-fills (bias -3.3 in on the 5 m read with the Battery);
moving the edge to the Inwood bay gauge removes most of the level gap (point read 8.55 -> 3.74 in) but over-wets the
1 Mar control (Russell St 1). Compound's Rockaway Inlet edge gives 4.33 -> 1.89 in at five Hamilton sensors (29 Sep
2023). At 102nd St and 1st St the model's water was still advancing when the tide turned (last wet cell 12.1-12.6 h,
peak 12.6 h): a 2-10 cm sheet that does not reach still water within one high tide.

Facts vs suspicions: the land-path levels, gauge differences and drain levels are measured or computed from
surveys. That the real Rockaway water comes up through drains, and that the 102nd St sheet is too slow in the model
rather than in life, are inferences.

## Stage 3: research (sources opened 11 Dec 2026)

- Gold et al., *Earth's Future* 2022, "Inundation of Stormwater Infrastructure Is Common and Increases Risk of
  Flooding in Coastal Urban Areas Along the US Atlantic Coast" (doaj.org/article/e22805cc562846c39d562172f3dcc9ea):
  underground stormwater networks are likely inundated at water levels within the mean tidal range; pipes flood far
  more often than roads (UNC news release: "20 to 30 times a year" vs a couple of times for the road). Supports the
  drain path at Rockaway.
- Thelen, Anarde, Dietrich, Hino, *Water Research* 266 (2024) 122339, "Wind and rain compound with tides to cause
  frequent and unexpected coastal floods" (par.nsf.gov/servlets/purl/10626431): Carolina Beach NC; check and duckbill
  valves leak (biofouling, debris, bypass through cracks); 14 of 43 non-storm floods happened below the town's tide
  threshold; wind set-up added 0.1-0.2 m. Their 3Di model represents backflow devices as 1D weirs at catch-basin
  outfalls with discharge coefficients tuned to measured basin levels. So a perfect flap gate (our `tideGate`) is
  an idealisation, and a leaky-gate term is established practice, but its coefficient is fitted, not known.
- USGS SIR 2013-5076 (pubs.usgs.gov/sir/2013/5076), 1-D diffusion-analogy model of tide heights in Connecticut
  marshes: observed high tide drops 2.4-18 cm across restricted marshes, lags 30-180 min. Snake Rd (24 cm, 35 min)
  and Church Rd (38 cm) are at or above the top of that range: plausible marsh/culvert damping, needing a local level,
  not an edge-gauge fix.
- EPA EPA-842-R-20001 (2020), *Tidal Restrictions Synthesis Review*: culverts and road crossings cut tidal reach and
  inundation time; qualitative only in the part read.
- Established vs approximate vs new: 2D shallow water with a stage edge is established; the synthetic drain network,
  a perfect flap gate and a single edge gauge are approximations; a leaky gate coefficient or a marsh-damped local
  level would be fitted additions.

## Stage 4: competing hypotheses for "the bathtub beats the model"

| # | Hypothesis | For | Against | Falsifying test (cheapest first) | Reach |
|---|---|---|---|---|---|
| H1 | Edge level is wrong: the Battery is 0.1-0.2 m low for Jamaica Bay | TI point 8.55 -> 3.74 in; compound Rockaway Inlet 4.33 -> 1.89 in | TI not kept on the 5 m read; Russell St wets on the control | Already partly tested (T4). Needs a clean tide (TD run 1 exists) | 7 open-path sensors |
| H2 | Tide enters by drains at Rockaway; model has no such path by default | 5 sensors have no land route; levels match drains within 2-6 in; literature (Gold 2022, Thelen 2024) | Beach 84 hangs on one app-placed grate; real gates may hold | T2: level check done (A6 step 1). T4 TID pair needed (run 2 lost) | 5 sensors |
| H3 | Lidar ground is off by 2-3 in | NYC 2017 lidar reads 0.6-3.4 in higher | Split-half test fails (2.2 in either ground) | Done: carried as stated uncertainty | all |
| H4 | Thin sheets advance too slowly in the 2 m solver over flat streets (time-limited fill) | 102nd St and 1st St still filling at peak; 2 m grid loses gutters (F22) | Could be real: the street may truly not fill in one tide | **T2 CPU cut of the real 102nd St corridor (EXP-2026-300)** | 2-4 open sensors; also compound |
| H5 | Marsh/culvert damping behind Snake Rd and Church Rd | 24-38 cm drop, 35 min lag; USGS CT range 2-18 cm | No measured level inside the marshes | Not now: excluded from verdicts | 2 sensors |
| H6 | Local wind set-up differs from the gauge's | compressor term (SW +1-2 in, NE -2 in); Thelen 0.1-0.2 m | Gauge already carries most of it | Residual-gate on wind direction after H1/H2 settle | all, small |
| H7 | Read/scoring artefacts | A2 read added 3-7 in | Fixed in A5 | Done | - |

The bathtub B1 sets the bar (2.4-2.8 in). A 2D model can only beat it where water arrives late, partly, or by a
path the bathtub cannot see (drains, rims, marsh). So H2 and H4 are the questions where the model can earn its keep,
and H1 is a shared input the bathtub also uses.

## First cheap experiment

EXP-2026-300 (T2, CPU, no GPU): `experiments/proposed/EXP-2026-300-sheet-advance-102nd.md`. Chosen first because it
splits H4 from H1 at the open streets for under an hour of CPU, and its answer changes how every later tidal and
compound GPU run is read.
