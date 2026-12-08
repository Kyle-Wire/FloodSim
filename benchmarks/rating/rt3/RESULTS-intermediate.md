# RT-3 intermediate look (Revision 4), 7 Dec 2026

Scored once with `rt3/intermediate.mjs` (`../rt2/verdict.mjs` `siteError()` and `pool()` unchanged), on every P3 result
filed when RT-3 stopped at about 21:40 UTC. Under 30 sites, so by rule this is **NO VERDICT: an intermediate look**.

| Row (round 4) | Result | Pass mark | |
|---|---|---|---|
| Median miss | 0.54 m | ≤ 0.30 m | fails |
| Mean miss | +0.82 m | ±0.20 m | fails |
| Sites over 0.60 m | 48 % (11 of 23) | ≤ 20 % | fails |
| Sites scored | 23 (1 not) | ≥ 30 | short by design (Revision 4) |

- 20 of 23 sites read **too high**. The three that read low (-0.29 to -0.37 m) are the three steepest reaches (0.6 % to 6.6 %).
- Within 0.30 m: 4 sites (05454000, 01452000, 05382325, 09143000). Biggest misses: 01115276 +3.72 m (13 km², 4
  measurements under the model bed), 01672500 +2.13 m, 03307000 +2.07 m, 04276842 +1.57 m.
- No tool faults (none over 50 m). Not scorable: 14046890 (steps 2 and 3 fail ordering; 2 to 3 wet gauge cells).
- Per-site rows: `intermediate.json`. Chart: `intermediate.png`.

**Reading.** RT-2 and RT-3 were set up to remove setup faults, and they did: every scored site has its river placed,
at least 0.92 of the flow at the gauge and every step steady. What is left is a level bias, model too high on gentle reaches.
That is the shape expected when the lidar ground in the channel is the water surface on the flight day rather than the
bed, so the channel carries too little and the water stacks up. Candidate fix F1 (BED-1 carve law) in flood cycle 1 (c1)
targets exactly this; F2 (Jarrett n on steep channels) bears on the three low steep sites. Not a conclusion: c1's
rehearsal on DEV sites tests it.

**Buckets (pipeline v1.0).** The 23 scored sites plus 14046890 are now DEV (spent). Unscored and still TEST: batch 4
(08053500, 01632900, 01445500, 01197500, 08266820, 01123000, 06471800, 042490673) and every P1 passer not yet dry-run.
