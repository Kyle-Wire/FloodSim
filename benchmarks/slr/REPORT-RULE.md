# Tide on land: the report rule (IN FORCE from 16 Dec 2026, CHI D97 A2; clause 1 revised in cycle 5; fixes A and B from cycle 6; change C from cycle 7, D97 A3)

Sea-level rise thread. In force from 16 Dec 2026: Kyle chose "Yes, with both fixes" on the cycle 6 card (18:37Z),
recorded as Climate Home Inspection D97 A2. Fixes A and B below are part of the rule; where they differ from clause 1,
they win. Evidence: EXP-2026-601 to 612 (`experiments/`), `FASTLOOP.md` A7,
`northeast/`. Region: written for northeast-1 (`philadelphia-pa`, `camden-nj`, `nyc-ny`); LaPlace (`vd-laplace-la`) is
the validation domain with the known answer.

## The rule

1. **Reach.** Ground is reached by a tide at level W only if its spill level (the lowest possible highest point on any
   path from tidal water, connected fill) is at or below W. Low ground that is not connected ("bathtub-only") is never
   shown as tidal flooding; it is shown as "low ground the tide cannot reach over the land surface (drains, gates and
   culverts not modelled)".
   - Spill levels come from 1 m lidar **everywhere** (cycle 5: EXP-613 NYC, EXP-615 Philadelphia / Camden), by the
     whole-mosaic connected fill `northeast/reach1m.py` (priority flood, ~4 min a box on a cloud CPU). The 10 m DEM is
     never used to class an address: it overstates reach by 25 % in NYC and 22 % in Philadelphia at 2100 Intermediate,
     and it put the Eastwick / Tinicum spill 0.25 m too low (2.08 vs 2.33 m). (Cycle 4's "10 m may pick places in PA/NJ"
     is withdrawn: its 1 m check held crop edges at the 10 m level and so could not see a rim outside the crop.)
   - **Channel-end flag.** Where a hollow's 1 m spill cell sits at the end of a low channel against a road, rail or
     levee embankment (Eastwick), a culvert, tide gate or pump the bare-earth lidar cannot see may carry or stop the
     tide; the address's class is printed with that caveat.
2. **Open ground** (spill level = ground, no hollow): bathtub at W is the answer. A sheet front crosses flat ground in
   minutes to hours (EXP-607), well inside one high tide.
3. **Ground behind a spill** (a hollow, spill level S below W):
   - **Bathtub at W is always an upper bound.** Water above S drains back out on every ebb, so the long-run still level
     with no drains, pumps or infiltration is **S, not W** (planted bowl: 1.001 m behind a 1.00 m rim over 10 tides,
     EXP-612 A1). Report the depth as "up to S − ground (long run), never more than W − ground".
   - **How fast it gets there** depends on how often and by how much the tide tops S, and is strongly non-linear in the
     head: at the Staten Island east-shore hollow (2100 Intermediate, S 1.96 m) a typical high tide 8 cm over S puts
     in under 1 % of the volume to S, the month's spring tide (28 cm over) about a third; intake per tide grows as
     head^3.3, so the few spring tides of a month do almost all the filling (July 2025 tides at 2100 Int: full in about
     three weeks with no drains or losses) (EXP-612). Estimate it per place
     with the independent inertial reference on 2 m mean cells (`sandbox/refs/inertial2d.py --coarsen 2`, θ 0.7;
     EXP-611: 1.01× the 1 m result) on NOAA's predicted tide plus the scenario rise. Quote it as a range: the two forms
     of the reference differ by ±25-35 % on thin sheets (EXP-611 re-check), Manning n 0.02-0.07 gives about ×0.5-×1.8
     (EXP-609).
   - Use the reference's **volumes** (and the still level that holds them), not its highest wet surface: on steep
     2 m cells it runs water above the tide during inflow surges (EXP-612, an artefact under investigation).
   - For a **held** level (a lake, a long surge) the same estimator gives a fill time; when the hold is shorter than
     the fill time, bathtub is the upper bound and the expected depth is the estimator's (LaPlace L1: still filling at
     12 h, fill ~2-7 days, EXP-601/609).
4. **Label.** A terrain screen plus a cheap independent model, both modelled; no levees, tide gates, flap valves,
   pumps or storm drains unless they are in the bare-earth lidar or mapped; the 1 m lidar's date is printed.

## Cycle 6 fixes A and B (16 Dec 2026, in force with the rule, D97 A2)

The first measured test of clause 1 (EXP-2026-616: 14 NYC FloodNet sensors that flood on dry-weather high tides, DEV
days only) splits in two. At Hamilton Beach (6 sensors) the 1 m land spill level gives the tide that floods the street
within 0.08 m. On the Rockaway bay side (6) streets flood at a tide 0.3-0.6 m below their land spill; their hollows are
the street grids themselves with broad inland rims (EXP-621), so the water comes from below (pipes or the sand's water
table), and mapped catch basins do not mark which streets do it (EXP-620). At all 12, the measured onset lies between
the street's own ground (bathtub) and its land spill. Mapped NHD culverts change reach by under 3 % (EXP-618) and map
nothing at Eastwick's channel end (EXP-617).

- **A. Clause 1, unconnected low ground.** Replace "never shown as tidal flooding" with a range class: "low ground the
  tide does not reach over the land surface; it may still flood from below (storm drains, the water table) once the tide
  is above its ground; the over-land answer is the lower bound, bathtub the upper bound". Cost on 172 never-wet NYC
  sensors: bathtub calls 6 (3.5 %), the land spill 2. Found on the same 12 sensors it fits: a check on sensors not used
  to find it is owed, and its result amends this clause.
- **B. Tide level by water path in NYC** (EXP-619): each cell takes the gauge nearest along water and low ground, with
  NOAA's Jamaica Bay datum station North Channel (8517201, MHHW 0.83 m NAVD88). The straight-line rule had put most of
  Jamaica Bay and the Rockaways on the Battery's lower tide (0.695 m). Jamaica Bay reach at 2100 Intermediate +13.8 %,
  NYC 26.8 → 28.1 km². Report runs set `GAUGE_BY=water` in `northeast/screen.py` and `reach1m.py`; the scripts' default stays
  straight-line so EXP-610/613/615 reproduce.

## Cycle 7 findings and change C (IN FORCE from 17 Dec 2026, CHI D97 A3, Kyle's card 02:20Z)

- **Fix A on held-out sensors: unconfirmed.** EXP-2026-622 (17 tidally-flagged FloodNet sensors never used before) and
  623 (7 untagged sensors, tide flood defined first) both FAIL by their lines (5/17, 3/7 inside; shuffled ranges did as
  well). The misses are mostly events no tide can cause (floods below the street's own ground at ordinary tides, ~1 in
  deep; storms the rain proxy let through), so FloodNet's event record cannot carry a clean held-out test as built. At
  the 23 big-tide events of 622 the range held 20 times (post hoc, not a result). Fix A stays as Kyle put it in force,
  as a stated range; its evidence is still the 12 sensors it was built on.
- **Fix B exposes a seed leak (EXP-624 FAIL, 625 PASS).** With the higher Jamaica Bay MHHW, 1 m land cells at or below
  MHHW inside a 10 m tidal seed became seeds, so Hamilton Beach's Davenport Ct pocket (behind the bulkhead) read as
  reached by today's daily high tide (it floods ~6-12 times a year). Seeding only from open water (no lidar, or z <= 0 m)
  restores its spill to 1.31 m (measured onset 1.33-1.34 m) and changes NYC reach at 2100 Intermediate by -0.04 %
  (today -8.9 %). Six other streets the map calls reached-today still flood under 25 times a year through a real 1 m
  path (Broad Channel W 16th Rd, Chandler St: none in ~0.6 yr): the 2013-14 lidar may predate raised streets or miss
  bulkheads and gates.
- **C (in force, D97 A3).** Build report maps with `SEEDS=open` (with `GAUGE_BY=water`), and print the reached-today
  class with "the lidar (2013-14) may predate raised streets, bulkheads or tide gates" until those six are explained.

## What it changes in a report

Nothing yet. No northeast-1 sample house is reached by the tide (Philadelphia samples, F8). The first report that needs
it is a tide-on-land address: on 1 m lidar at 2100 Intermediate that is NYC 26.8 km² of land reached (4.0 behind a
spill), Philadelphia 5.3 (2.3), Camden County 5.0 (0.9) (EXP-613/615). The Eastwick / Tinicum hollow (S 2.33 m on the
whole 1 m mosaic, 3.5 km²) is reached only above 2100 Intermediate (2100 High), and carries the channel-end flag.

## What would change the rule

A measured tide-on-land fill (a FloodNet sensor or high-water marks inside a hollow) that the estimator misses by more
than its range; a mapped tide gate or levee at a chosen place; a FloodSim GPU run with Core's `stageEdge` fix (EXP-710)
disagreeing with the reference at a held edge.
