# EXP-2026-519 independent verifier

**Verdict: PASS (literal).** x1 added 2.88 in (>= 1.0), x2 added 2.23 in (>= 0.7). Largest |continuity| across the six main runs is 0.708 % (<= 1 %), so the run is not void. My numbers agree with the team's to within 1.1 mm of peak level and 0.04 in of added depth.

**Blinding.** I did not open any FloodNet or sensor depth file, or any flood record for Beach 35 St, and I did not search for one. I did not open exp519/runs.json, exp519.json, any case-*.rpt, the team's grates-vs-rim.json, verifier-exp516.md, or any exp516 results file until verifier/res.json was written. The only window used was 30 Oct 2025 12:00Z to 31 Oct 2025 00:00Z.

## Rules (proposal section 3) against the team scripts

| Rule | What prep.py / run.mjs do | Judgement |
|---|---|---|
| (i) Inwood 6-min screen, >0.3 m off the neighbours' mean dropped, filled linearly | Applied once to the raw series. Drops 12:12Z (-0.472 m) and 12:18Z (0.125 m), filled to 0.136 and 0.123 | Follows. My own screen gives the same two points |
| (ii) connected part only | Undirected conduit graph seeded with the 67 low-ground grate inlets' nodes plus 13 runoff junctions. 111 nodes and 107 conduits kept | Follows. Mine gives the same 111 nodes, all in one component |
| Outfall classes, build B | O343X, O17X, O341X, O331X are not off-site, so they get the open tide (gate NO). The other 32 are off-site and NORMAL/YES in B, so they get the tide behind the gate. None is off-site and ungated. Kept outfalls: O331X, O341X, O343X open; O157X gated | Follows. O331X (ROC-651, new in B) gets the open tide as it should. The flap variant gates it, reported only |
| (iii) MRMS 15-min, same catchment | Unscaled rain15.json (45.0 mm), uniform within each 15 min, routed by the EXP-516 split. 5,003 m3 in | Follows |
| (iv) two storages split at the lidar sill, weirs | POCKET (z0 1.064 m) and REST (z0 1.054 m). Sill 1.5503 m. 20 two-way transverse weir bands, Cd 1.70. Water above 1.651 m lost | Follows |
| (v) pipes x1, x0.8, x2, with and without rain | Geom1 of every kept conduit is scaled, inverts are unchanged | Follows (see problem 1) |

## Inputs checked

- network-edgemere-B.inp sha256 is fe923cc1...c76, and Core's raw edgemere-B.inp has the same hash.
- Every outfall name in the .inp matches nodesB in edgemere.json. The 67 low-ground grate inlets (71 grates), with their crest heights, are the same as prep.json's list. My own <1.55 m component puts the same 23 nodes on the POCKET side as the team's split.
- All grate inlets' node names are present in B.

## My rerun (own .inp builder and stepping loop) against the team

My variations from the team: the .inp is written from scratch; the weirs run REST to POCKET, with the crest offset taken from REST's invert; time series use hours from the start; each rain block is held for 899 s and then drops; junction start depth is capped at max depth; and I wrote my own continuity parse.

| Case | POCKET peak m (time) mine / team | REST peak m mine / team | Continuity % mine / team |
|---|---|---|---|
| x1 tide | 1.5314 (20:08:56Z) / 1.5314 (20:08Z) | 1.5465 / 1.5465 | -0.684 / -0.684 |
| x1 tide+rain | 1.6045 (20:02:32Z) / 1.6036 (20:02Z) | 1.6045 / 1.6036 | -0.384 / -0.385 |
| x2 tide | 1.5491 (20:05:47Z) / 1.5491 (20:05Z) | 1.5584 / 1.5584 | -0.425 / -0.418 |
| x2 tide+rain | 1.6057 (20:01:17Z) / 1.6046 (20:01Z) | 1.6057 / 1.6046 | -0.315 / -0.316 |
| x0.8 tide | 1.5210 / 1.5210 | 1.5350 / 1.5350 | -0.708 / -0.708 |
| x0.8 tide+rain | 1.6041 / 1.6033 | 1.6041 / 1.6033 | -0.353 / -0.355 |
| flap x1 tide (reported only) | 1.5059 / 1.5059 | 1.5208 / 1.5208 | -0.773 / -0.773 |
| flap x1 tide+rain (reported only) | 1.6026 / 1.6020 | 1.6026 / 1.6020 | -0.397 / -0.399 |

Added depth, mine / team: x1 2.878 / 2.84 in; x2 2.228 / 2.19 in; x0.8 3.272 / 3.24 in; flap x1 3.807 / 3.78 in. No run had any flooding loss.

Membership: J331 and J341 are kept, and they are in the component that holds the POCKET grates' nodes. J17 (and O17X) is not kept. The kept set is a single component of 111 nodes, so the "pocket tree" is the whole kept set. Its outfalls are O331X, O341X, O343X and O157X. The team agrees.

Grates more than 0.3 m below their node rim (B invert + max depth): **0**. That holds both for the 67 low-ground grate inlets and for all 129 grate inlets (133 grates) on kept nodes. The largest rim-minus-crest is 0.001 m. The team agrees (0 of 129/133).

## Pass line, literally

None of the six main runs is above 1 % (largest 0.708 %), so the run is not void. x1 = 2.88 in >= 1.0 and x2 = 2.23 in >= 0.7, so the outcome is **PASS**: rain is testable, and EXP-520 may queue once the coordinator approves. The prediction bands were x1 2.2-2.9 and x2 1.4-2.2. My x1 is inside its band. My x2 (2.23) is just above the top of its band, while the team's (2.19) is just inside. The prediction plays no role in the line.

## Problems found (most serious first)

1. **Minor, interpretive.** "Pipes x2" scales geom1 only. For the two box culverts (C347 ROC-651, C342 ROC-670), that doubles the height but not the width. I reran x2 with the box widths doubled too: the added depth is unchanged at 2.228 in, and continuity is -0.33 / -0.25 %. No effect on the outcome.
2. **Minor.** The rain series ramps between 15-min blocks over the last minute (team) or the last second (mine). This explains the 0.6-1.1 mm higher rain peaks in my runs and the 0.03-0.04 in added-depth difference. No effect on the outcome.
3. **Observation.** In every rain run, the peak (about 1.603-1.606 m) is above the 1.550 m sill, so POCKET and REST merge into one level. Every tide-only peak is below the sill. The added depth therefore depends on the shared storage curves and the runoff split, which I reused from prep.json (allowed) and did not rebuild.
4. **Not checked.** I did not compare the tide-only peak against EXP-516, because doing so would have meant opening exp516 results, which the blinding rules forbid. So the "<= 2 cm rise" prediction is untested by me.

## Confidence

- Arithmetic: 95 / 100.
- Literal outcome (PASS): 93 / 100.

Files: verifier/vcheck.py, vrun.mjs, vgrates.py, res.json, v-*.inp/.rpt.
