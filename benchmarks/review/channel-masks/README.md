# Real river channels from USGS lidar, four DEV river gauges (visual review, 19 Dec 2026)

Reviewer work for the river thread (FloodSim branch `claude/project-thread-mls5pz`, `benchmarks/cycles/c8/`).
It changes no experiment, rule or engine code. It is an input map the river thread may use behind an opt-in switch
under its own rule and forecast. Bucket: **DEV** (gauges 01467048, 01480015, 01408029, 01410784).

## Result

| Gauge | Real channel width, lidar (median, p10-p90) | USGS hand-measured width | Model water width at the same flow (exp150) | Real-channel cells the model reads as forest/wetland (n >= 0.10) | Mean model n on the real channel |
|---|---|---|---|---|---|
| Pennypack 01467048 | 25 m (20-30) | 24.7-25.7 m | 151 m | 88 % (79 % woody wetland, 9 % deciduous) | 0.095 |
| Red Clay 01480015 | 17 m (10-24) | 23.2 m | 29 m | 61 % (60 % woody wetland) | 0.079 |
| Manasquan 01408029 | 25 m (15-39) | 27.5 m | 87 m | 80 % (77 % woody wetland) | 0.092 |
| Great Egg Harbor, Sicklerville 01410784 | not resolved (7 m strip used) | 4.8-9.8 m | 31 m | 98 % (woody wetland) | 0.099 |

- The creek cells read mostly as NLCD **woody wetland (n 0.10)**, not forest (0.12). NLCD's 30 m cells cannot hold a 25 m creek under tree canopy, so the creek takes the class of its wooded banks.
- Lidar widths agree with USGS's hand measurements within about 10 % at Pennypack and Manasquan. Red Clay reads about a quarter narrower, partly because the USGS section is at a bridge and the lidar misses water under dense cover there (25 % of its stations gap-filled).
- At Pennypack the regional bankfull width the `channelN 'bankfull'` footprint already uses (BED-3, 25.9 m at the gauge) matches the lidar (25 m). What the mask adds is the channel's real position and shape: the OSM line wanders off the water in places.
- **Watch-out for the forecast:** Manasquan's real channel carries the same woody-wetland n as Pennypack's (80 % vs 88 %), yet Manasquan reads only +0.20 m. A channel-n switch acts on both, so Manasquan is the guard.
- Sicklerville: lidar sees standing swamp water 50-100 m wide (Williamstown Rd backwater, cedar swamp), and the 5-10 m channel inside it cannot be seen. Its mask is a 7 m strip on the OSM line (the USGS widths), flagged as not resolved. exp150 already found its speed right (0.95x), so channel roughness is not its problem.

## Method

1. Corridor: the OSM creek line inside the model area (`channel_n` features of `c8/exp148/map/<gauge>.geojson`), buffered 120 m.
2. USGS 3DEP lidar points for the corridor from the public EPT archive on AWS (`usgs-lidar-public`, public domain):
   Pennypack and Sicklerville `USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017`; Red Clay `DE_Statewide_1_B23`;
   Manasquan `USGS_Lidar_Point_Cloud_NJ_SdL5_2014_LAS_2015` (classes 17/18 there are not bridge codes, so `NOBRIDGE=1`).
3. 1 m grid in UTM 18N (EPSG:32618): ground DEM, return counts, ground-level returns, bridge-deck points.
4. Water at flight time = cells with no ground-level returns and no ground points (near-infrared lidar drops out on water), or lidar class 9, joined to the creek line, outside bridge decks.
5. Channel = that water plus the bank toe (ground at most 0.75 m above the flight water level, within 5 m of the water). Gaps along the line (bridges, dense cover) filled with a strip of the local median water width. Clipped to 0.75 x median width + 5 m from the line.
6. Widths across the mask every 10 m along the line; model n under each station from the exp148 `channel_n` lines; model land cover from NLCD 2021 via the MRLC WMS (the source `src/ingest.js` uses), decoded with FloodSim's `NLCD_COLORS` and `MANNING`.

## Files (`out/`)

- `<gauge>-channel-mask.tif`: 1 = channel, EPSG:32618, 1 m. `<gauge>-channel.geojson`: the same as a WGS84 polygon.
- `<gauge>-stations.csv`: every 10 m: water width at flight, channel width, bridge, gap-filled, model n on the line.
- `<gauge>-channel-vs-landcover.png`: USGS aerial with the lidar channel (observed) beside the model's NLCD land cover (modelled input). `channel-summary.png`: the table as a chart.
- `<gauge>-aerial.jpg` (USGS The National Map orthoimagery), `<gauge>-nlcd2021.png` (MRLC WMS) on the same grid, 2 m pixels. `summary.json`, `<gauge>-summary.json`.

## Rerun

```bash
pip install rasterio "laspy[lazrs]" shapely pyproj scipy matplotlib pillow
export VR_WORK=/tmp/vr; mkdir -p $VR_WORK; M=benchmarks/cycles/c8/exp148/map   # map folder from branch mls5pz
python scripts/corridor.py $M/01467048.geojson "Pennypack Creek" 120 $VR_WORK/penn.wkt
python scripts/ept_fetch.py USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017 $VR_WORK/penn.wkt $VR_WORK/penn.npz
python scripts/grid.py $VR_WORK/penn.npz $VR_WORK/penn_g.npz
python scripts/delineate.py $VR_WORK/penn_g.npz $M/01467048.geojson "Pennypack Creek" $VR_WORK/penn
python scripts/finalize.py penn 01467048          # add a width (m) as a third argument for a fallback strip
python scripts/figs.py
```

Keys used: penn, rc ("Red Clay Creek"), man ("Manasquan River"), sick ("river", fallback 7). Never use Google imagery or elevations here.

Sources: USGS 3DEP lidar (public domain); USGS The National Map orthoimagery (public domain); NLCD 2021, MRLC (public domain);
OpenStreetMap creek lines (c) OpenStreetMap contributors, ODbL; USGS field measurements via exp150.
