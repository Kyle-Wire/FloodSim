# EXP-2026-144 A4 raw data for the independent review (no analysis, no level read)

Model output of run FLOOD-PHL-20261219-0007 (filed run 2026-12-19_003752, project "RT-3 01480015 A join tide area held", Red Clay 01480015 with
the east edge held, app code 2db3b20). Exported on CPU from the run's saved grids and from the app's own solver grid and boundary
cells, read from the same project opened headless on SwiftShader (no GPU) up to its warm-up solver, which the app builds with
the same inflow, outlet and held-side calls as the run (stage cells 1030 = outlet 310 + held 720, inflows 44 + 28 cells, lines
1184 + 1872 faces: all as in the run's summary). Not read and not included: levels.json,
gauge_cells.json, any gauge level, max_wse. Cells within 500 m of the gauge are left out.

| file | what |
|---|---|
| edge-band.csv.gz | every 2 m solver cell within 200 m of each of the 4 box edges, except within 500 m of the gauge (columns below) |
| grid.json | solver grid georeference (EPSG, origin, cell size, nx, ny, row/col orientation) and the saved 1 m grids' header |
| control-lines.json | the gauge and outlet sections as the app built them: ends (lon/lat) and solver face cells; plus the project's analysis.geojson |
| boundary-cells.json | both inflows' cells, the outlet stage cells and the held-side stage cells, each with i, j, k and UTM x, y |
| README.md | this file |

edge-band.csv.gz columns: i, j (solver cell; j = 0 north row, i = 0 west column); x_m, y_m (cell centre, UTM, m); ground_m (the
solver's own 2 m bed elevation z, m NAVD88: the mean of the open 1 m DEM cells in it); max_depth_m (m); max_speed_ms (m/s, where at least 5 cm deep); max_dv_m2s (maximum
depth x speed at the same moment, m2/s); t_wet_s (time of first wetting deeper than 5 cm, s from the run start, as saved in grids/t_wet.f32;
blank = never); mask (the solver's own mask as built for this run, with its entry-side closures: 1 = modelled); sink (1 = a sink cell
in the solver; 0 everywhere in this polyEdge-wall layout is expected); wall (1 = mask 0: a wall, incl. the cells outside the area polygon); inflow (index into boundary-cells.json inflows; blank = none); outlet_stage (1 = the downstream held
level on the outlet side); held_side (1 = held-side stage cell). Grid values blank = NODATA. The 1 m grids are sampled at each
2 m cell centre (they are the 2 m solver cells written at 1 m).
