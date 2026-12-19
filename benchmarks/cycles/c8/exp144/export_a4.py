# FloodSim/EXP-2026-144 A4 raw-data export, step 2 of 2 (CPU only, no level read, no analysis). Cuts the cells within BAND m of
# each of the 4 box edges, minus every cell within 500 m of the gauge, from the run's saved 1 m grids (sampled at each 2 m solver
# cell's centre) and the app's own solver grid and boundary cells (export_a4.mjs). Never opens levels.json or gauge_cells.json and
# never reads max_wse. The gauge position (x, y only) is taken from rt1.json's gaugeXY to drop the 500 m disc; it is not written.
#   python export_a4.py <run folder> <project folder> <app export dir> <out dir> <band m> <run id> <commit>
import sys, json, gzip, csv, os
import numpy as np

run, proj, app, out, band, run_id, commit = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], float(sys.argv[5]), sys.argv[6], sys.argv[7]
os.makedirs(out, exist_ok=True)
M = json.load(open(f'{app}/app-meta.json', encoding='utf-8'))
nx, ny, d = M['nx'], M['ny'], M['cellM']; fine = M['fine']
x0, y1 = fine['x0'], fine['y1']  # solver cell (i, j): x = x0 + (i + 0.5) d, y = y1 - (j + 0.5) d; j = 0 is the north row, i = 0 the west column
typ = lambda n: open(f'{app}/app-{n}.type').read().strip()
np_t = {'Float32Array': '<f4', 'Float64Array': '<f8', 'Uint8Array': 'u1', 'Int8Array': 'i1', 'Uint16Array': '<u2', 'Int32Array': '<i4', 'Uint32Array': '<u4'}
arr = lambda n: np.fromfile(f'{app}/app-{n}.bin', dtype=np_t[typ(n)]).reshape(ny, nx) if os.path.exists(f'{app}/app-{n}.bin') else None
z, mask, sink = arr('z'), arr('mask'), arr('sink')

# the run's saved 1 m grids (header in grids/*.hdr), sampled at solver cell centres; max_wse is not read
hdr = dict(l.split() for l in open(f'{run}/grids/max_depth.hdr') if l.strip())
gnx, gny, gx0, gy0, gd = int(hdr['ncols']), int(hdr['nrows']), float(hdr['xllcorner']), float(hdr['yllcorner']), float(hdr['cellsize'])
G = {n: np.fromfile(f'{run}/grids/{n}.f32', dtype='<f4').reshape(gny, gnx) for n in ('max_depth', 'max_speed', 'max_dv', 't_wet')}
assert abs(gx0 - x0) < 1e-6 and abs(gy0 + gny * gd - y1) < 1e-6, 'run grids and solver grid differ in origin'

rt1 = json.load(open(f'{proj}/rt1.json', encoding='utf-8')); gxy = rt1['gaugeXY']; gx, gy = (gxy['x'], gxy['y']) if isinstance(gxy, dict) else (gxy[0], gxy[1])
del rt1

flag = {}
for k in M['outlet']['cells'] if M['outlet'] else []: flag.setdefault(k, set()).add('outletStage')
for k in M['heldSideCells']: flag.setdefault(k, set()).add('heldSide')
inflow_of = {}
for q, e in enumerate(M['inflows']):
    for k in e['cells']: inflow_of[k] = q
nb = int(round(band / d))
J, I = np.mgrid[0:ny, 0:nx]
sel = (I < nb) | (I >= nx - nb) | (J < nb) | (J >= ny - nb)
X, Y = x0 + (I + 0.5) * d, y1 - (J + 0.5) * d
sel &= np.hypot(X - gx, Y - gy) > 500.0
js, is_ = np.nonzero(sel)
gi, gj = np.clip(((X[js, is_] - gx0) / gd).astype(int), 0, gnx - 1), np.clip(((gy0 + gny * gd - Y[js, is_]) / gd).astype(int), 0, gny - 1)
cols = ['i', 'j', 'x_m', 'y_m', 'ground_m', 'max_depth_m', 'max_speed_ms', 'max_dv_m2s', 't_wet_s', 'mask', 'sink', 'wall', 'inflow', 'outlet_stage', 'held_side']
with gzip.open(f'{out}/edge-band.csv.gz', 'wt', newline='', compresslevel=9) as fh:
    w = csv.writer(fh); w.writerow(cols)
    for n in range(len(js)):
        j, i = int(js[n]), int(is_[n]); k = j * nx + i; f = flag.get(k, ())
        mk = int(mask[j, i]); sk = int(sink[j, i]) if sink is not None else ''
        wall = int(mask[j, i] == 0)
        val = lambda g: '' if G[g][gj[n], gi[n]] == -9999 else f'{G[g][gj[n], gi[n]]:.4g}'
        w.writerow([i, j, f'{X[j, i]:.1f}', f'{Y[j, i]:.1f}', f'{z[j, i]:.3f}', val('max_depth'), val('max_speed'), val('max_dv'), val('t_wet'),
                    mk, sk, wall, inflow_of.get(k, ''), int('outletStage' in f), int('heldSide' in f)])
json.dump({'epsg': 32600 + int(fine['zone']) if fine.get('zone') else 32618, 'solverGrid': {'nx': nx, 'ny': ny, 'cellM': d, 'x0_west_m': x0, 'y1_north_m': y1,
           'cellCentre': 'x = x0 + (i + 0.5) * cellM, y = y1 - (j + 0.5) * cellM', 'rowCol': 'j = 0 is the north row, i = 0 is the west column; cell index k = j * nx + i'},
           'runGrids1m': {'nx': gnx, 'ny': gny, 'xll_m': gx0, 'yll_m': gy0, 'cellM': gd, 'sampledAt': 'each 2 m solver cell centre'}},
          open(f'{out}/grid.json', 'w', encoding='utf-8'), indent=1)
json.dump({'note': 'as the app built them for this run (run.lines): ends in lon/lat; faces are solver faces {i, j, axis (0 = x-face west of cell i, 1 = y-face north of cell j), line (index into defs), sign}',
           'defs': M['lines']['defs'], 'faces': M['lines']['faces'], 'analysisGeojson': json.load(open(f'{proj}/analysis.geojson', encoding='utf-8'))},
          open(f'{out}/control-lines.json', 'w', encoding='utf-8'))
cell = lambda k: {'k': k, 'i': k % nx, 'j': k // nx, 'x_m': round(x0 + (k % nx + 0.5) * d, 1), 'y_m': round(y1 - (k // nx + 0.5) * d, 1)}
json.dump({'inflows': [{'index': q, 'name': e['name'], 'label': e['label'], 'scale': e['scale'], 'cells': [cell(k) for k in e['cells']]} for q, e in enumerate(M['inflows'])],
           'outletStage': {'side': M['outlet']['side'] if M['outlet'] else None, 'cells': [cell(k) for k in (M['outlet']['cells'] if M['outlet'] else [])]},
           'heldSide': {'side': M['heldSide'], 'cells': [cell(k) for k in M['heldSideCells']]}},
          open(f'{out}/boundary-cells.json', 'w', encoding='utf-8'))
open(f'{out}/README.md', 'w', encoding='utf-8').write(f'''# EXP-2026-144 A4 raw data for the independent review (no analysis, no level read)

Model output of run {run_id} (filed run 2026-12-19_003752, project "RT-3 01480015 A join tide area held", Red Clay 01480015 with
the east edge held, app code {commit}). Exported on CPU from the run's saved grids and from the app's own solver grid and boundary
cells, read from the same project opened headless on SwiftShader (no GPU) up to its warm-up solver, which the app builds with
the same inflow, outlet and held-side calls as the run (stage cells 1030 = outlet 310 + held 720, inflows 44 + 28 cells, lines
1184 + 1872 faces: all as in the run's summary). Not read and not included: levels.json,
gauge_cells.json, any gauge level, max_wse. Cells within 500 m of the gauge are left out.

| file | what |
|---|---|
| edge-band.csv.gz | every 2 m solver cell within {band:g} m of each of the 4 box edges, except within 500 m of the gauge (columns below) |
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
''')
print(json.dumps({'band_m': band, 'rows': int(len(js)), 'files': {f: os.path.getsize(f'{out}/{f}') for f in os.listdir(out)}}))
