# RT-3: FloodSim 2D at random USGS gauges, with the setup checked before any scoring run

Registered 5 Dec 2026, before any RT-3 run and before any RT-2 model level was compared with a measurement.
Kyle chose this on 5 Dec (project thread: "Yeah get started please and begin RT-3").

## Why

RT-2 (`../rt2/REGISTRATION.md`, Revisions 1 to 10) ended at its stop rule with no verdict. 9 of 25 filed sites could
not be scored, and none of the 9 failed on the model's level. They failed on setup:
- 3 had no river to feed: OpenStreetMap maps no stream into the box. The steady test took its river from OSM.
- 1 gauge was too far from the water at low flow (11372000).
- 4 were still draining at a lower step, or failed the ordering check, on small streams with short steps.
- 1 had a stem too short above the gauge.
Every one of these shows in tool fields alone, before any level is read. RT-3 checks for them first, swaps out the
sites that fail, and only then runs the scoring runs.

## What stays as RT-2 left it (Revision 10)

- The pass rule, the scorer and the thresholds: `../rt2/score.mjs` (Revision 8) and `../rt2/verdict.mjs`, unchanged.
  Median |e| ≤ 0.30 m, |mean| ≤ 0.20 m, ≤ 20 % of sites over 0.60 m, at least 30 sites scored.
- The draw: seed 20261207, the pool, the filters and the order (`../rt2/screen.mjs`, `../rt2/candidates.json`).
- The reach builder (`../rt2/build.mjs` at Revision 10), except for the hold length (below).
- Configuration A, the 2 m solver grid (`dxSel` 2), the fill and settle, the steady rules (1 mm within 10 min, flow
  within 1 % over 5 min), the gauge cells (Revision 9 and its erratum), and the closed entry side (Revision 10).

## What RT-3 changes (all written before any run)

1. **The river comes from USGS, not OSM.** The steady test puts its flow in at its own inflow point, on the NLDI
   main stem at the domain edge. It uses a mapped OSM entry only when one lies within 100 m of that point
   (`steadyEntryAt`, `src/steady.js`; tested in `tests/run-rating-tests.mjs`).
2. **Longer holds.** Each step is held 6 travel times at 1 m/s, at least 120 min. RT-2 held 3 travel times, at least
   60 min, and small streams were still draining when their windows closed.
3. **Sites.** RT-2's 38 roster sites, in draw order, minus 11372000: its model levels were printed in RT-2 (disclosed
   there), so it is not used. Replacements continue RT-2's draw in the same seeded order, with the per-state cap raised
   from 2 to 3. The pool ran out at 2 per state. Every replacement is screened exactly as RT-2's sites were.
4. **P1, the paper check** (CPU, minutes; no solver, no level). A site passes if `build.mjs --plan` is valid (box ≤ 20 M
   cells, ring with no self-crossings, both sections check, stem long enough for the inflow cut) and the NLDI stem
   crosses the box edge at the inflow point.
5. **P2, the dry run** (GPU, `dxSel` 4, the same plan and steps; reads no level against a measurement). A site passes
   if all of these hold:
   - the inflow entry is placed;
   - the gauge section passes ≥ 90 % of the top step's inflow;
   - at least 1 gauge cell is over 10 cm deep at every step;
   - every step is steady under the RT-2 rules (level, flow, ordering).
   P2 runs on the 4 m grid, so its levels are coarser than the scoring run's. It judges only whether the reach holds
   and settles its water. No P2 level is ever compared with a measurement, printed or kept beyond the steady fields.
6. **Selection disclosed.** P2 keeps the sites where the model holds and settles water. That is selection on model
   behaviour, though not on any comparison with measurements. The write-up reports every site P1 or P2 dropped, with
   its reason.
7. **P3, the scoring run** (2 m, as RT-2). It runs only on sites that passed P2, in draw order, in batches of 8, with a
   tool-field tally after each batch. It stops when 38 sites have filed, or when the P2 pool runs out.
8. **Stop rule.** No verdict if 6 or more P3 sites cannot be scored. RT-2's stop was 9 of 38; RT-3's is tighter, since
   setup faults have already been filtered out. A P3 tool failure (a stall, or a map service down) gets one rerun,
   as in RT-2.
9. **App commit.** P2 and P3 run FloodSim at the commit that adds `steadyEntryAt` and the hold change. That commit is
   recorded in `rt3/RUN.md` before P2 starts.

## Not changed after a result

No threshold, step, scorer rule or stop rule changes after a P3 level is read. Anything learned during P1 or P2 that
needs a change is a dated revision written here before P3 starts.

## Revision 1 (5 Dec 2026, about 14:10 UTC; before P2, no level read)

*Seen before writing:* P1 on the 37 roster sites gave 15 passes. Of the 22 fails, 2 are invalid plans (04125460, a 49 m
stem; 01581920, a 142 m cut). The other 20 are a builder/app mismatch, not a site fault:
- In 11, the inflow point lies 16 to 138 m inside the app's grid. The builder cuts the box in UTM, and the app
  rebuilds its grid from the lon/lat box, so grid convergence pushes that side outward.
- In 9, the stem crosses the inflow side 25 to 97 m from the inflow point.
Either way the closed entry side (RT-2 Revision 10) and the inflow do not sit where the river enters. P1's 20 m
tolerance (inflow point to side, stem crossing to inflow point) is set here, since item 4 gave none.

*Changed now* (`rt3/build.mjs`, setup only):
1. The box is cut on the app's own grid. The builder makes the grid the app will make from the lon/lat box
   (`gridFromLonLatBox`), and moves the inflow side so it lies on the inflow point.
2. The inflow point is where the NLDI stem crosses that side. Where the stem crosses it more than once, the inflow
   point is the crossing nearest the planned cut, and the plan is invalid if the stem crosses back (as RT-2).
3. P1 reruns on all 37 sites and every reserve. A plan still failing item 4 with these tolerances is replaced.

## Revision 2 (5 Dec 2026, about 14:25 UTC; P2 only, no level compared)

*Seen before writing:* the P2 tool fields of site 1 (10140700). At 4 m the model clock outruns the app's gauge sampler.
Readings come 60 to 200 s of model time apart, against about 60 s at 2 m. So a step's last 10 min can hold fewer than
the 5 readings the RT-2 rule needs: step 2 had 4, all within 1 mm, and steady on flow.

*Changed now, P2 only:* where a step has fewer than 5 readings in its last 10 min, its level steadiness is judged on
the readings in its last 20 min, needing at least 5, all within 1 mm. P3 keeps the RT-2 rule as registered. P2 runs
already filed are re-judged from their stored fields, with nothing rerun.

## Revision 3 (5 Dec 2026, about 15:00 UTC; no level compared)

*Seen before writing:* the independent model audit (CHI PR 188, gridzip-lab PR 39, Protocol 25). FloodSim has no
bridge losses. A face loss hu ← hu / (1 + dt·K·|u| / (2·dx)) at mapped bridge piers and decks passed the audit's
afflux sandbox (0.94× and 0.88× of the reference). An equivalent Manning's n fails the deck case.

*Decided now:* RT-3's gating run stays as registered, on the app as it stands, so P2 and P3 already under way are not
restarted. The bridge face loss is registered now, before any RT-3 level is read, as **configuration A+bridge**. It is
non-gating. If it is built and passes its own sandbox in FloodSim (both solvers, `npm test`, `test:gpu`), it runs on
the same scored sites after P3, with the same steps and scorer. It is reported beside configuration A: per-site change
in e_i and the change in the round 4 statistics. It cannot change RT-3's verdict. If it does better, gating on it
needs a new registration on fresh sites.

## Revision 3, outcome (5 Dec 2026, about 16:15 UTC; no level compared)

The bridge face loss (FloodSim PR 41, off by default) did not fully pass its sandbox. It passes with piers clear of
the water (K 0.05, 0.89×), but with the deck in the water it reaches 0.84× against a 0.85 bar (K 0.42), and the field
fails at 4 m cells at 45°. Revision 3 required a full pass, so **configuration A+bridge does not run in RT-3**.
Narrowing it now to the cases that passed would be choosing its scope from its own test results, so I am not doing
that. The deck case goes back to the sandbox. Any later bridge configuration is a new registration on fresh sites.

## Revision 4: stop now, score what has filed as an intermediate look (7 Dec 2026, about 21:35 UTC; no level compared)

*Seen before writing:* P3 tool fields only. 24 sites filed across batches 1 to 3, 1 of them not scorable (14046890,
steps 2 and 3 fail ordering). Batch 4 is under way (08053500 stalled once and is on its one rerun). P2 stands at 27
pass, 5 fail, with 12 P1 passers not yet dry-run. No P3 level has been compared with a measurement, printed or read.

*Kyle's call* (project thread, 7 Dec 2026, 21:27 UTC): "this isn't the final exam so we don't need to use the 37. Just
score what's currently done and treat that as the intermediate exam. I wanna keep cranking through possible
solutions." This follows the testing pipeline v1.0 he adopted on 6 Dec (build many fixes, look at held-out data
rarely), and his choice that the full fresh 30+ site set is kept for the final pre-buyer exam.

*Changed now:*
1. **P3 stops now.** `rt3.sh` and P2 stop. The site running at the stop is not filed and its levels are not read. The
   `DONE` flag is written by hand after the stop, so the GPU queue behind RT-3 can start.
2. **What gets scored:** every site with a filed P3 result in `rt3/results/` at the stop (`<id>.json`, not `.rt1.json`),
   once, with `../rt2/verdict.mjs` `siteError()` and `pool()` unchanged.
3. **What the result is called:** an **intermediate look**, not a verdict. Item 7's 38 sites and round 4's minimum of
   30 are not met, so `pool()` returns "NO VERDICT" by its own rule, and that label stands. The three statistics
   (median |e|, mean e, share over 0.60 m) are reported against round 4's thresholds, row by row, as they come out.
   Nothing about the thresholds, the scorer or the site set changes after the read.
4. **Buckets (pipeline v1.0):** this read is one look at the RT-3 site set. Every site scored here becomes DEV
   (spent) for flood. Sites in `rt3/sites.json` that never filed a P3 result (unrun P2, P2 passes still queued, the
   site running at the stop) stay TEST: none of their levels has been compared. P2 dry runs never read a level against
   a measurement (item 5), so they do not spend a site.
5. **Not scorable** sites are listed with their reason, as in RT-2. The stop rule (item 8, 6 or more) is reported as it
   stands at the stop.
