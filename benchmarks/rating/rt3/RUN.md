# RT-3 run log

## App commit (registration item 9)

P1, P2 and P3 run FloodSim at **f0e5681** (`steadyEntryAt` in `src/steady.js` and the 6-travel-time hold), merged
into the runner checkout by fast-forward on 5 Dec 2026. A later app change is recorded here before the step it affects.

## Changes to registered files, before any run

- `rt3/build.mjs`, before P1: `planSite` now looks a site's row (and Q2) up in `rt2/candidates.json` and then in
  `rt3/candidates.json`, so reserves from RT-3's own draw can be planned. The registered hash was `debbc4ea…`.
- `rt3/build.mjs`, Revision 1 (after the first P1 pass, before P2):
  - The entry side's lon/lat edge moves until the app's grid (`gridFromLonLatBox(box, 1)`, the app's own call in
    `app/map.js`) has that side on the 8 m line just outside the planned cut.
  - The inflow point (`inflowAt`, given to `steadyEntryAt`) is where the NLDI stem crosses that side going in: the
    crossing nearest the planned cut.
  - The plan is invalid if the stem does not cross that side going in, or if it crosses back out more than 100 m
    downstream of that crossing (as RT-2's cross-back rule).
  - The ring, sections and closed entry side are unchanged. The fields are recorded as `rev1` in each plan.
  - Also fixed: the error message for a planned cut under 150 m now gives the cut, not the stem length (01581920).
  - `SHA256SUMS` was regenerated after these changes.

- EXP-2026-120, 16 Dec 2026 about 02:55 UTC, before any EXP-120 run (its runner was still queued behind EXP-520, no GPU job
  started): `benchmarks/rating/score.mjs`, `rt3/p2.mjs`, `rt3/run-dry.mjs` and `rating/run-queue.mjs` taken from FloodSim PR 93
  (42f7324, Core EXP-2026-709): per-step `outletShare` and a `sideLoss` flag, and the runners print "Land cover unavailable". A flag
  only; no rule, threshold or verdict changes. Note: `rt3/p2.mjs` scores with `rt2/score.mjs`, which has no `outletShare`, so its
  new field is empty there; EXP-120's own check (`cycles/c5/exp120/check.mjs`) computes the same share (outlet section flow /
  step inflow) and does not score a step outside 0.95-1.05.

- EXP-2026-120, 16 Dec 2026 about 03:22 UTC, before any EXP-120 run (runner queued behind EXP-305, no GPU job started):
  `rt2/score.mjs` taken from FloodSim eb8ec63 (Core): `outletShare` per step, a reported field only; no steady, threshold or
  verdict change. EXP-120's check loads the scorer in its own process after each run, so the queued runner was not restarted.

- EXP-2026-121, 16 Dec 2026 about 06:00 UTC, before its run: `rt3/build.mjs` gains opt-in `RT_BACKWATER_DS` (downstream length in
  D/S; unset = 5, the build byte-identical: `cycles/c5/exp121/switchoff.json`). The 2000 m minimum is kept, so 3 D/S (1838 m)
  builds 2000 m at Sicklerville 01410784.

## The draw (registration item 3)

- `rt3/draw.mjs` is `rt2/screen.mjs` with the per-state cap at 3. It excludes RT-1 rows and
  `rt2/exclude-round4.json` as RT-2 did, skips RT-2's own rows (counting them toward their state's cap), and numbers
  new rows from 95.
- Result: 40 new candidates (95 to 134) from 2060 screened, in `rt3/candidates.json`. The walk stopped at 40 new rows,
  which was before 6 later RT-2 rows (88 of 94 came out again). All 6 were used or invalid in RT-2, so none is a
  candidate.
- `rt3/sites.mjs` writes `rt3/sites.json`: RT-2's 37 roster sites (minus 11372000) with role `site`, then the 40 new
  rows through RT-2's structure rule (`rule()`), giving role `reserve` or `excluded` with the reason.

## P1 (registration item 4)

`rt3/p1.mjs` writes `rt3/p1.json`. The edge test finds where the NLDI stem (`rt2/crossings.mjs` `mainStem`) crosses the
entry side of the app's own grid (`gridFromLonLatBox` of the plan's box). A site passes if that crossing is within
**20 m** of the inflow point. The registration names no tolerance, so I chose 20 m, before reading any result. That is
10 cells at 2 m, and about the stem's own placement error.

### First pass (before Revision 1): 15 of 37

Of the 22 fails:
- 2 were invalid plans: 04125460 (the stem reaches only 49 m) and 01581920 (a 142 m cut).
- 11 had the inflow point 16 to 138 m inside the app's grid side.
- 9 had the stem crossing the side 25 to 97 m from the inflow point.

This is the finding behind Revision 1.

### After Revision 1: 35 of 37

- 35 pass. Every one has the inflow point on the app's side (0 m), with p1's own stem crossing within 3 m of it.
- 2 fail: 04125460 and 01581920, the invalid plans above.
- A fix to p1.mjs: its stem copy asked NLDI for 3 km upstream on short reaches. That stopped at the gauge's own
  flowline (244 m at 03202750), so two sites showed no crossing. It now asks for at least 4 km, as the builder does,
  and both pass. A shorter stem can only produce a false fail, never a false pass. The roster was rerun on the final
  code (`rt3/p1.json`).

## P2 (registration item 5)

- `rt3/run-dry.mjs` is `../run-queue.mjs` with the scorer call removed, and metre values in the app log lines blanked.
- `rt3/p2.mjs` scores a dry run with `rt2/score.mjs` `score()`, with the site's measurements removed first. No model
  level is compared with a measurement, and none is printed or written.
  - It keeps only setup, and per step gaugeShare, wetCells, deepCells (gauge cells over 10 cm), steadyLevel,
    steadyFlow, rising and driftMm, plus the inflow entry's name.
  - Pass: an entry is placed, the gauge section passes at least 90 % of the top inflow, at least 1 gauge cell is over
    10 cm at every step, and every step is steady.
- Order:
  - the roster P1 passers in draw order;
  - then reserves in draw order, each through P1 and then P2;
  - until 38 sites pass P2.
- A tool failure gets one rerun. The model run folders under `FloodSim Projects` hold model output only.
