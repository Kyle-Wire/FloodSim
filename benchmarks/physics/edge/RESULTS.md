# Edge sandbox (PV-ED): results

*1 Dec 2026, FloodSim 72bc76b, CPU solver, 10 m cells, 4 h per case. Cases and hand answers: `CASES.md` (committed
89600cd before any run). Every number: `results.json`. Sandbox result, not validated.*

![edge sandbox](edge-sandbox.png)

| Case | Setup | Largest miss against the hand answer | Pass (≤ 0.05 m) |
|---|---|---|---|
| B1 | edge held at normal depth | 0.002 m | yes |
| B2 | edge held 1 m high (backwater) | 0.012 m (at 3 km) | yes |
| B3 | edge free | 0.06 m above a critical-depth control near the edge | reported |
| B4 | floodplain n 0.12 | 0.003 m | yes |
| B5 | 2 m of channel hidden under lidar water | 0.003 m | yes |

Books: inflow, outflow and storage agree to under 0.001 % in every case.

**What it says.**
- **The 2D solver is not the problem.** Given an edge level, roughness and channel, FloodSim carries the backwater up
  the river the way 1D hydraulics does, within about 1 cm over 3 km. FloodSim's free edge draws the river down
  slightly less than a critical-depth control would: 0.24 m at 500 m and 0.12 m at 1 km.
- **The answer is set by three inputs, each big enough on its own to explain the real misses:**
  - the edge level, since most of an edge error reaches a 1 to 3 km town box (64 % at 1 km, 36 % at 2 km);
  - floodplain roughness, +0.43 m going from 0.06 to 0.12;
  - the channel lidar cannot see, +0.34 m for 2 m hidden.
- So round 4's direction holds: a measured downstream level, NLCD roughness and a bankfull channel (CHI
  `FLOOD-WALLS-4-PLAN.md` A1, A2).

## B6: an embankment 1 km below the town

*Case written in `CASES.md` (6afe950) before it ran. Reported, sign only.* A road embankment across the floodplain
1 km above the held edge leaves 120 m of the 660 m valley open. The edge is held at normal depth (4.335 m).

| Distance above the edge | 500 m (below it) | 1,500 m | 2,000 m | 3,000 m | 4,000 m |
|---|---|---|---|---|---|
| Water above the bed line | 4.327 | 4.653 | 4.555 | 4.429 | 4.372 |
| Rise over normal depth | −0.01 | **+0.32** | +0.22 | +0.09 | +0.04 |

As expected in sign: the reach above the embankment stands up to 0.32 m above normal depth and the rise fades
upstream like B2's backwater; below it the river is at normal depth. Books close to under 0.001 %.

**What it says.** One unmodelled structure below a town raises the town's water by about a third of a metre. A
normal-depth edge cannot see it and comes out low, which is the sign of every round 2 gauge miss. Together with
bank roughness (+0.43 m) and the hidden channel (+0.34 m) it can account for round 2's −0.49 and −1.30 m misses,
and it is why round 4 starts from a measured level below the town rather than from normal depth.

**Next sandbox cases (not run):**
- B7: a reach carried 0.5, 1 and 2 L below the box with a wrong far-end level, to check the outlet test in E4
  (1D already answers it: 0.36 m of a 1 m error is left at 2 km, 0.03 m at 5 km);
- B8 (the bankfull carve on a hidden channel) ran as part of CHI `walls_e4.mjs --selftest` and is recorded in CHI
  `FLOOD-WALLS-4-PLAN.md` A3.
