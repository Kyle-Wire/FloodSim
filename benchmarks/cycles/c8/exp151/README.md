# FloodSim/EXP-2026-151: what holds Pennypack's water up below the gauge? (T0, CPU, DEV, saved results)

Proposal: experiments/proposed/EXP-2026-151-pennypack-downstream-control.md @ d07c8c81. Final run FLOOD-PHL-20261219-0043
(`ana151.py`); -0042 gave the same removal numbers but counted model edges wrongly. Everything here is modelled. No GPU, no new data.

**Verdict: no lead.** The line needs one spot whose removal lowers the gauge >= 0.7 m at the top step and >= 0.5 m at the lowest.
The best spot gives 0.08 m and 0.01 m. My suggestion in EXP-150 that Welsh Rd might hold the water up is wrong.

| Flagged drop (m below gauge) | head, 227 / 63 m3/s | gauge lower if the spot is like its neighbours | gauge lower if all its head is gone | what is there |
|---|---|---|---|---|
| 504-572, just above Welsh Rd | 0.27 / 0.11 m | 0.08 / 0.01 m | 0.13 / 0.03 m | valley narrows: 52 m wet against 116 m beside it (top step) |
| 1,870-1,966 | 0.30 / 0.38 m | 0.00 / 0.00 m | 0.01 / 0.00 m | bed steps down 0.76 m |
| 2,078-2,408 (end of the modelled creek) | 2.10 / 2.95 m | 0.01 / 0.00 m | 0.01 / 0.00 m | steep end reach, rail bridge at 2,184 m |
| all three together | | 0.09 / 0.01 m | | |

- One flat reach met the flag (490-730 m, lowest step): the bed falls quickly there, the water does not pool behind anything.
- No water stands against the model edge or a wall at the first two spots (5 of 166 sections at the last one).
- The outlet is too far down and too low to matter: taking all head out of the last 330 m moves the gauge 0.01 m.

## So what keeps the level up (not registered, context only)

The friction is spread along the creek. 71 % of the lowest creek cells in the first 2 km carry n 0.10 and 11 % carry 0.12, because the
land-cover map (NLCD) shows woody wetland (73 %) and forest (11 %) over the creek. At the gauge itself n is 0.045.

| 1D estimate, whole creek | gauge lower, 227 / 63 m3/s |
|---|---|
| creek cells capped at n 0.045 | 0.60 / 0.55 m |
| every n x 0.8 | 0.37 / 0.20 m |
| every n x 0.5 | 1.03 / 0.63 m |

- e at these steps is 1.52 m and 1.35 m, so creek n would be about 40 % of it. It does not explain the rest.
- **This is not a new lead.** EXP-148's reach-n gate already found none across sites. Manasquan is against it: 92 % of its lowest creek cells carry
  n 0.10 and it reads only 0.20 m high, so the same change there could push it low. What is new is the size at Pennypack.

## Prediction, scored

A single control lowering the gauge >= 0.7 m: **wrong**. Most likely at Welsh Rd: **wrong** (0.08 m at most by the registered estimate).

## Method

- Sections every 2 m along the OSM creek line, +-160 m. Top step = max_wse; lowest step = the run's last saved depth.
- Drops: >= 0.2 m in 50 m, at either step, joined when within 40 m. Flat: water slope < 25 % of bed slope over 200 m.
- 1D: standard step upstream on 10 m stations. Section conveyance comes from the model's ground and n, scaled so that the 1D line
  reproduces the 2D profile (gauge within 0.002 m). Then the spot's slope is set to the median of the 150 m either side, or to nearly zero.
- The scaling hides what a 1D section cannot see (bends, side flow). The velocity head is left out of the march (Froude 0.1-0.14 at the gauge).
- "Creek cells" for the n cap: within 12 m of the lowest cell and less than 1.5 m above it.

Chart: `out/exp151-01467048.png` (model only; its dashed line takes all head out of all three drops). OSM data (c) OpenStreetMap contributors, ODbL.
