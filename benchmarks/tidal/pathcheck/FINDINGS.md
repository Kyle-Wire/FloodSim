# Tidal path check (TO runs, 15 Nov 2024): findings

*10 Dec 2026. CPU only, no solver step. Scripts: `dump.mjs` (writes the built project's 1 m layers: ground, buildings,
roads, NLCD) and `pathcheck.py` (solver grid as `coarsen()` makes it, minimax spill level from the tide sources, path
crest, how far the run's water got). Output: `pathcheck.json`, one map per box (`TIDE-*.png`).*

Tide sources: the cells the run started wet ("Tidal water at 1.18 m": 218,712 cells at Hamilton, 191,037 at Beach 84)
plus grid-edge cells over NLCD open water (1,585 and 1,117; the run used 1,668 and 1,238, which also counts cells near
mapped tidal waterways). Peak tide 1.463 m NAVD88 (The Battery) in both.

| Sensor | ground at sensor / lowest within 5 m (m) | spill level 2 m grid (1 m, 4-conn / 8-conn) | connected at 1.46? | crest is | run's water stopped short by | run max depth within 5 m |
|---|---|---|---|---|---|---|
| Hamilton 102nd St/160th Ave | 1.30 / 1.20 | 1.23 (1.22 / 1.22) | yes, 0.23 m of head | road, -73.83193 40.65856 | 34 m (path 410 m) | 0.12 m |
| Hamilton 161st Ave/99th St | 1.37 / 1.16 | 1.30 (1.28 / 1.27) | yes | road, -73.83347 40.65663 | reached | 0.31 m |
| Hamilton Russell St 1 | 1.22 / 1.12 | 1.19 (1.21 / 1.19) | yes | open ground by the canal | reached | 0.39 m |
| Hamilton 1st St/104th St | 1.35 / 0.99 | 1.41 (1.40 / 1.39) | yes, only 0.05 m of head | yard edge next to a building, -73.82981 40.65521 | 200 m on the minimax path | 0.24 m |
| Hamilton Davenport Ct 1 | 1.06 / 0.93 | 1.29 (1.33 / 1.31) | yes | open ground, -73.83114 40.65333 | 78 m on the minimax path | 0.34 m |
| Beach 84 St | 1.01 / 0.99 | **1.72 (1.70 / 1.70)** | **no** | raised strip 1.63-1.80 m at the street end, -73.80988 40.59210 (not road, no building: the bulkhead/shore edge) | 104 m | 0.00 m |

(Davenport Ct 2 and Beach 84 St (2) were not installed on 15 Nov 2024; they are in the json, not in this table.)

## What it says

1. **Beach 84 St is cut off from the bay on the surface.** The street end is a low pocket (ground 0.92-1.01 m) behind
   a strip at 1.63-1.80 m along the shore (map: red X). The tide (1.46 m) cannot reach it overland in any grid (1 m or
   2 m, 4- or 8-connected). The sensor read 21.6 in on 15 Nov and 5.9 in on 1 Mar 2025 (a 1.11 m tide), so the water
   gets in another way: almost certainly up through the storm drain whose outfall is in the bay at the street end.
2. **The model's drains cannot carry the tide.** In both runs every outfall of the synthetic network is "offsite"
   (19 at Hamilton, 13 at Beach 84; SWMM type NORMAL, inverts -0.2 to -7.5 m, no flap gate setting, no time series).
   Outfalls only get the tide when the network marks them `toStream` (src/coupler.js line 130); none is. So the drains
   only take water away: at Hamilton 141,208 m3 went from the street into the pipes and out of the model
   (`exchange.toNetwork`), and nothing came back (`backflow` 0, `outfallReturned` 0). With no rain, that is tide water
   the real system does not remove. TO-S (drains off) tests the size of that loss.
3. **At Hamilton every sensor is connected at the peak, and the solver grid makes no block.** The 2 m spill levels are
   within 0.04 m of the 1 m ones (coarsening even lowers Davenport's crest by 0.04 m). The crests sit 0.05 to 0.27 m
   below the peak tide, so the water has to cross them with little head during a peak that lasts a short time: for
   1st St (0.05 m of head) and 102nd St, the tide is just too short or too low to fill the pocket. The water was still
   advancing when the tide turned (last wet cell on the path wet at 12.1 to 12.6 h; peak at 12.6 h).
4. **Part of the Hamilton miss is where the model is read, not the physics.** The score reads the model at the
   sensor's point. Within 5 m the same run has 0.12 to 0.39 m of water at every Hamilton sensor: at 102nd St and 1st St,
   which scored 0.0 in, it has 4.8 and 9.3 in. Read at the deepest cell within 5 m (the first pass rule's "lowest cell
   within 5 m"), TO's wet misses on these six readings become 4.4, 4.7, 2.7, 3.6, 5.5 and 21.6 in (median 4.6 in instead
   of 8.9 in). FloodNet sensors hang over the street and their mapped points are a few metres off, so I think the
   amended rule's point reading is too strict. That is a scoring choice for the thread, not a change I made: the
   numbers above are not a new score.

## Not checked
The real drain layout (NYC DEP outfalls, tide gates) is not in the model; the synthetic network is the only one.
The path and crest are the minimax path; water can arrive by other routes (Davenport's 5 m reading is wet although the
minimax path's water stopped 78 m away).

## TSH (shore outfalls) checks, 10 Dec 2026 (`tshcheck.py`, `tshcheck.json`; runs on b3178b5 + result commits)

- Shore outfalls: Hamilton 3 (19 off-site kept), Beach 84 4 (12 off-site). Every one's head peaks at 1.463 m at 12.6 h,
  so the coupler sets the tide stage on them through the replay. Return cells wet tidal water at the start: Hamilton 1 of 3
  (O61X; O182X has water within 2 cells; O213X sits at 1.89 m), Beach 84 1 of 4 (O49X; O105X, O25X, O73X sit at 1.78
  to 2.18 m on dry ground).
- Nearest shore outfall to Beach 84 St: O49X, 150 m west. None is at the Beach 84 St street end.
- Beach 84 St is wet with the switch on: 11.85 in at the point, 14.46 in within 5 m (0 and 0 with it off), first wet at
  11.45 h on the rising tide. The water comes up through inlets: J91 (rim 1.21 m, at the street end next to the bulkhead
  crest, surcharged 11,288 s) and J87 (rim 0.54 m, head 1.47 m at 12.60 h).
- Books, switch on vs off: into the pipes 82,355 vs 141,208 m3 (Hamilton), 646 vs 1,206 (Beach 84); off-site outflow
  80,155 vs 140,731 and 0 vs 1,206; backflow up inlets 2,032 vs 0 and 1,302 vs 0; returned at shore outfalls 8,941 and
  4,153. SWMM continuity -0.05 % (Hamilton) and -1.39 % (Beach 84; 0.00 % off). Wall time about as before (1,190 s,
  792 s of replay).
- Start-up shock: in the first 2 to 3 minutes the empty pipes behind the shore outfalls jump to heads far over the
  tide (up to 11.6 m at Hamilton, 3.0 m at Beach 84; 51 Hamilton nodes over their rims, all before 0.05 h). Part of the
  backflow total is that shock, not the tide; the books keep backflow only as a total, so it cannot be split. Pipes
  should start at the outfall's stage (or the stage should ramp in).
- Per-inlet backflow is not booked (coupler record() keeps intake only), so whether the grate or the pipe caps a return
  cannot be told per inlet. After the first 10 minutes only J65, J87 and O49X (Beach 84) and J154, J178, J255 (Hamilton)
  go over their rims; J87 stands 0.93 m over its rim at the peak.
