# Cycle 1 phase 3: rehearsal on spent real events (plan, written before any rehearsal run)

*Written 6 Dec 2026, while RT-3 holds the GPU. Nothing here runs until RT-3 has filed its last site and the RT-3
thread has released THE-COW's GPU (queue through CHI `tools/gate2/wait_for_gpu.sh`; flood RT-3 keeps priority).
Every run shows on SPARC Live (`Flood--c1-rehearsal.log`, "job n of N" lines).*

## Purpose

Pipeline v1.0 phase 3: run the integrated candidate through the full pipeline on 2-3 **spent** (DEV) real events,
with each fix switched off in turn. It catches data-path and tool faults before the one held-out look, and it shows
whether any fix hurts on real ground. It is not a score: these events have been read before, so no claim rests on
them.

## Events (DEV only; none is an RT-2 or RT-3 roster or reserve site)

| # | Event | Why it is DEV | What it exercises |
|---|---|---|---|
| R1 | RT-1 site 06709530 (Colorado; replaces 05485605, invalid at the paper check, A5), steady steps | RT-1 was run and read in November | carve (F1), section reader (F6), entry (F7), steady criterion (F4) |
| R2 | RT-1 site 06730200 (Colorado Front Range), steady steps | as R1; steeper | slope roughness (F2), bank walls (F5) |
| R3 | CHI round 3: Rock River IA, 2024 flood (scored once 1 Dec, spent) | read in CHI FLOOD-WALLS-3-RESULTS | bridges (F3), the upper marks 0.3-0.9 m low |

RT-1 builds 05485605 and 06730200 have the ring self-crossing fault found in RT-2 (memory flood-walls): they are
rebuilt with `rt2/corridor.mjs` first. That rebuild is a data-path fix and rides in the candidate.

## Runs

For R1 and R2: the current model (`main`), the candidate (every switch on), and the candidate with each of the
seven fixes off in turn: 9 runs per site, 18 in all. R3: current model, candidate, candidate without F3: 3 runs.
About 21 GPU runs at 25 min to 2.5 h each: two overnight batches.

## What is looked at (fixed now)

- Tool fields first (as RT-3's P2): the run finished, books close to 0.1 %, the gauge cell is wet, the steady
  criterion fired (F4 on) or the hold ended (F4 off), no NaN. **Any tool fault stops the rehearsal**, becomes a
  sandbox case, and is fixed in the candidate before phase 4.
- Then levels, DEV only: median |error| per site against the same measurements RT-1 and round 3 used.
- **Keep rule for phase 4 (frozen before the held-out look, written here so it cannot follow the numbers):**
  1. The candidate goes to the held-out look only if, pooled over R1-R3, its median |error| is no worse than the
     current model's by more than 0.05 m.
  2. A fix whose removal improves the pooled median |error| by more than 0.05 m is dropped from the candidate before
     the look, unless its sandbox case shows a physical error it corrects (then it is kept and the conflict is
     written up as a lead for the next triage).
  3. Nothing is retuned on these events. A number that would change a coefficient goes to the next cycle's triage.

## The held-out look (phase 5), named now

The next unscored TEST set after RT-3 finishes, drawn by RT-3's rules and seed continuation (RT-3's reserves that RT-3
did not use stay TEST). One look, scored once, with RT-2's scorer and pass rule. Its registration is written and pushed
before any of its runs, as a new `rt4/REGISTRATION.md`.
