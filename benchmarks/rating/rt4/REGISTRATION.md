# RT-4 (DRAFT): the cycle 1 candidate's one held-out look at fresh USGS gauges

**Status: DRAFT, written 7 Dec 2026 while RT-3 runs. Nothing here runs yet.** It becomes the registration when the
phase 4 freeze is pushed (after the c1 rehearsal passes its keep rule, `benchmarks/cycles/c1/REHEARSAL.md`). Until then
it may change, and every change is listed at the bottom with its date. After the freeze, nothing changes.

## Why

Pipeline v1.0 (project rule 10), phase 5: one held-out look at the candidate, scored once. RT-3 is the current model's
look; RT-4 is the cycle 1 candidate's (`benchmarks/cycles/c1/CANDIDATE.md`: F1, F2, F3, F4, F6, F7; F5 out).

## Sites (TEST bucket, never read)

1. RT-3's reserves that RT-3 does not use (role `reserve` in `rt3/sites.json`, never built for P3), in draw order.
2. Then RT-3's draw continued: `rt2/screen.mjs` order, seed 20261207, the same filters, per-state cap 3, numbered on
   from RT-3's last row. Every site goes through RT-2's structure rule as RT-3's did.
3. Excluded: every RT-1, RT-2 and RT-3 roster site (read), the c1 rehearsal sites, and any site whose model level has
   been printed anywhere.
4. Target 38 sites through P2, as RT-3.

## Runs

- Builder: `rt3/build.mjs` as RT-3 ran it, plus the candidate's switches exactly as `cycles/c1/rehearse/build.mjs`
  writes them for the `cand` variant (and only the fixes the rehearsal keeps). Hold: RT-3's six travel times.
- P1 paper check and P2 dry run (4 m) as RT-3, tool fields only.
- P3 scoring runs at 2 m, batches of 8, tool-field tally per batch, one rerun for a tool failure.
- **Levels are read once**, when 38 sites have filed or the P2 pool runs out, with `rt2/score.mjs` (through
  `cycles/c1/rehearse/score.mjs` so the F6 section level reaches it; F4's reading per step as A3/A4).

## Pass rule (RT-2's, unchanged)

Median |e| ≤ 0.30 m, |mean| ≤ 0.20 m, ≤ 20 % of sites over 0.60 m, at least 30 sites scored. Stop rule: no verdict if
6 or more P3 sites cannot be scored.

## What is reported beside the verdict

- RT-3's result for the current model, as the baseline (a different site set; not a paired comparison).
- Every site dropped at P1 or P2 with its reason; which step F4 fired on and which fell back to the hold.
- Each miss becomes a sandbox case for cycle 2 (rule 10, phase 6). The TEST set gets its second and last look only in
  a later cycle; then it becomes DEV.

## Open before the freeze

- Which fixes survive the rehearsal's keep rule.
- The app commit, recorded in `rt4/RUN.md` before P2.

## Changes to this draft

- 7 Dec 2026: first draft.
