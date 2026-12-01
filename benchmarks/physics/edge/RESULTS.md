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

**Next sandbox cases (not run):**
- B6: a bridge or constriction below the box, to check whether a normal-depth edge comes out low, as round 2 did;
- B7: a reach carried 0.5, 1 and 2 L below the box with a wrong far-end level, to check the outlet test in E4;
- B8: the bankfull carve of `walls_e4.mjs` on a hidden channel, to check whether it gives back B1's level.
