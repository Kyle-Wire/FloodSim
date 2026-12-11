# EXP-2026-300: Does the solver fill an open tidal street to still water within one high tide?  (short proposal, T2)

Model / component: FloodSim 2D surface solver, tidal edge.   Owner (thread): Improve tidal flooding under the new standard.   Date: 11 Dec 2026.   Status: Proposed
Champion commit: main c605000.   Candidate branch/commit: none (no code change; a CPU test harness only).   Flood type: Tidal (STATUS "Tidal").

1. **Question.** At the open-path Hamilton streets the model's water was still advancing when the tide turned (102nd St,
   1st St/104th). Is that the solver (2 m grid and roughness over a flat street) or the tide itself? Kills H4 (sheet
   advance too slow) if the CPU solver fills the street to within 1 in of still water at 1 m and 2 m alike; kills "it is
   only the edge level" (H1 alone) if the street stays more than 2 in short of still water with the edge level exact.
2. **Prediction (written now).** With the Inwood hydrograph of 19 Apr 2026 imposed on the canal cells and 3DEP ground
   (the model's), at 102nd St/160th Ave: 2 m grid reaches peak level 2-4 in below the edge peak, 1 m grid within 1 in
   (gutters kept), arrival 10-30 min after the edge passes 1.23 m (the path crest). 161st Ave and Russell St 1 (short
   paths, 54-63 m) reach within 1 in on both grids. Must stay unchanged: lake at rest (no drift > 1 mm), water books
   within 0.3 %. If the 2 m and 1 m grids agree within 1 in at 102nd St, the gap is not the grid.
3. **Test.** T2, CPU fp64 solver (`src/solver-cpu.js`), on a cut of the built Hamilton project (ground, buildings, roads,
   roughness as the app builds them; `pathcheck/dump.mjs` exports them) about 700 x 500 m covering the canal, 102nd St,
   161st Ave, Russell St 1 and 1st St/104th; edge = observed Inwood (USGS 01311850) level on the canal cells from 6 h
   before to 3 h after the 19 Apr 2026 02:00Z high water; no rain, drains off (no shore outfall reaches these streets:
   all their inlets drain to gated off-site outlets). Three runs: 2 m (as production), 1 m, 2 m with roughness x0.5
   (a sensitivity, not a fix). Printed per sensor: level vs time, peak level, arrival time, peak gap to the edge.
   DEV only: the 19 Apr 2026 tide is DEV and no sensor depth is read; observed onset levels already in `inputs.json`
   are shown beside it for context, not scored. A lake-at-rest and a books check run first.
4. **Pass line (fixed now).** H4 SUPPORTED if at 102nd St the 2 m peak level is ≥ 2 in below the edge peak AND the 1 m
   or roughness x0.5 run closes that gap by ≥ 1 in. H4 DROPPED if the 2 m run is within 1 in of the edge peak at all four
   streets, or if no variant moves 102nd St by ≥ 1 in (then the late fill is the tide's, and the open-street miss is
   edge level and ground: H1/H3). Either way nothing changes in the champion.
5. **Cost.** CPU only, on THE-COW (built project and lidar live there; the cloud cannot fetch 3DEP): about 3 x 10-20 min,
   under 1 h total. No GPU, no approval needed under rule 8 (CPU under an hour). Cheaper test considered: the minimax
   path levels (done; they show the path opens but cannot say how fast water crosses it).

## Result (append only, never edit the lines above)
**Amendment before any run (11 Dec 2026, 21:50Z).** Compound's EXP-2026-500 (FloodSim PR 73, an invented flat 1 m
street) already shows the solver holds the tide level with no drains, and draws it down 2.4 in when synthetic inlets
drain off-site. What 300 still adds is the real Hamilton ground at the production 2 m grid (coarsening, real crests and
gutters). So 300 is cut to ONE run: 2 m, n x1, no drains. The 1 m and n x0.5 runs are made only if that run leaves
102nd St 2 in or more short of the edge peak. Pass line 4 is read on the one run: within 1 in at all four streets drops
H4 for the real geometry too. Harness `benchmarks/tidal/sandbox/sheet.mjs` (self-test passes: lake at rest 0.000 mm,
books 0.0000 %); tide from `fetch_tide.mjs`.

## Result (append only, never edit the lines above)
11 Dec 2026, 23:30Z. **STOPPED, no answer.** Harness `sheet.mjs` (56e1919, de398ea): self-test passes on THE-COW and in
the cloud (lake at rest 0.000 mm, books 0.0000 % at 1 m and 2 m). The real Hamilton box (716 x 898 m at 2 m) needs about
285 s of wall time per 5 simulated minutes while the land is still dry, about 2.4 h of CPU for the high-tide window. The
time step is not set by the deep held water (`--fbed 0.5` changed the step count by 1 %). Three attempts were stopped:
(1) the full 23:00-04:30Z window was too long for the approval; (2) and (3) the cut window 00:15-02:45Z was paused at
sim 00:40Z under the coordinator's rule, because pluvial EXP-201 on the same CPU had slowed 37 % on two ticks. All five
sensors were dry up to an edge level of 1.267 m, as expected: every path crest is at 1.19-1.31 m and the water had not
yet crossed. No sensor peak was read.
Learned: compound's EXP-2026-500 S1 already answers the main question (the solver holds the tide level on a flat street
with no drains). The only thing 300 would add is the real crests after coarsening, and that does not justify 2.5 h of
shared CPU. Not rerun. The real-geometry check moves into the drains-off control of the joint Hamilton real-drains
proposal (compound C plus the tidal tide-only twin), which runs on the GPU in minutes. Next most informative step: that
joint proposal, after compound's outfall-pipe book fix (EXP-2026-501/502) lands.
