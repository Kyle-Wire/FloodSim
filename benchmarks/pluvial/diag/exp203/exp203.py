"""EXP-2026-203 (T1, CPU static, no solver, no downloads): the sensor's own ground pocket on the app's 1 m ground and on the
solver's 2 m mean ground, at the 10 DEV sensors. Ground: sparc-data/pluvial-a6/<project>.z.f32 + .bld.u8 (a6-ground.mjs: the
app's own 1 m buildFine ground from the server's disk cache, 3DEP; curb 0, as the replays). 2 m = terrain.js coarsen(): the
mean of the open (non-building) 1 m cells of each 2x2 block; a block with half or fewer open cells is a wall.
   python exp203.py <out stem>     -> <stem>.json, <stem>.csv"""
import json, os, sys, glob, heapq, numpy as np
from pyproj import Transformer
G = 'C:/Users/kylew/sparc-data/pluvial-a6/'; PD = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); IN = 0.0254; REACH = 15.0
J = lambda p: json.load(open(p, encoding='utf-8'))

def pocket(z, s, dist, A, REACH=REACH):
    """Priority flood from cell s: pool level when the first cell >= REACH m from the listed point is reached."""
    ny, nx = z.shape; seen = np.zeros(z.shape, bool); h = [(float(z[s]), s[0], s[1])]; seen[s] = True; lev = -1e9; popped = []
    while h:
        q, j, i = heapq.heappop(h); lev = max(lev, q)
        if dist[j, i] >= REACH:
            cells = [c for c in popped if c[2] < lev]
            return dict(spill_m=lev, holds_in=(lev - z[s]) / IN, area_m2=len(cells) * A, deepest_in_pocket_in=(lev - min(c[2] for c in cells)) / IN if cells else 0.0)
        popped.append((j, i, q))
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = j + dj, i + di
            if 0 <= a < ny and 0 <= b < nx and not seen[a, b] and np.isfinite(z[a, b]): seen[a, b] = True; heapq.heappush(h, (float(z[a, b]), a, b))
    return dict(spill_m=None, holds_in=None, area_m2=None, deepest_in_pocket_in=None)

def grid_rows(z, dx, E, N, x0, y1):
    ny, nx = z.shape; JJ, II = np.mgrid[0:ny, 0:nx]; dist = np.hypot((II + .5) * dx - (E - x0), (JJ + .5) * dx - (y1 - N))
    s = (int((y1 - N) // dx), int((E - x0) // dx)); note = ''
    if not np.isfinite(z[s]):  # listed point falls in a building / wall cell: nearest open cell
        d = np.where(np.isfinite(z), dist, np.inf); s = divmod(int(np.argmin(d)), nx); note = f'listed point in a wall cell; started from the nearest open cell {dist[s]:.1f} m away'
    zs = float(z[s]); P = pocket(z, s, dist, dx * dx); X = {r: pocket(z, s, dist, dx * dx, r)['holds_in'] for r in (30.0, 60.0)}
    w = np.isfinite(z) & (dist <= REACH); low = float(np.nanmin(np.where(w, z, np.nan)))
    lower = np.isfinite(z) & (z <= zs - 3 * IN); dl = float(dist[lower].min()) if lower.any() else None
    return dict(cell_m=dx, sensor_cell_ground_m=round(zs, 3), pocket_holds_in=None if P['holds_in'] is None else round(P['holds_in'], 2),
                pocket_area_m2=P['area_m2'], pocket_deepest_in=None if P['deepest_in_pocket_in'] is None else round(P['deepest_in_pocket_in'], 2),
                spill_m=None if P['spill_m'] is None else round(P['spill_m'], 3), above_deepest_within_15m_in=round((zs - low) / IN, 2),
                nearest_3in_lower_m=None if dl is None else round(dl, 1), note=note, extra_holds_in_reach_30m=None if X[30.0] is None else round(X[30.0], 2), extra_holds_in_reach_60m=None if X[60.0] is None else round(X[60.0], 2))

rows = []
for f in sorted(glob.glob(G + 'PLUV-*-2025-10-30.json')):
    p = os.path.basename(f)[:-5]; g = J(f)
    if not os.path.exists(G + p + '.z.f32'): rows.append(dict(project=p, skipped='1 m ground not cached')); continue
    ny, nx = g['ny'], g['nx']; z1 = np.fromfile(G + p + '.z.f32', '<f4').astype(float).reshape(ny, nx); bld = np.fromfile(G + p + '.bld.u8', 'u1').reshape(ny, nx) > 0
    site = J(os.path.join(PD, p, 'sensor.json'))['site']; T = Transformer.from_crs(4326, g['epsg'], always_xy=True); E, N = T.transform(site['lon'], site['lat'])
    open1 = ~bld; Z1 = np.where(open1, z1, np.nan)
    c2y, c2x = ny // 2, nx // 2; b = lambda a: a[:c2y * 2, :c2x * 2].reshape(c2y, 2, c2x, 2)
    nO = b(open1).sum(axis=(1, 3)); zo = b(np.where(open1, z1, 0)).sum(axis=(1, 3)); Z2 = np.where(nO * 2 > 4, zo / np.maximum(nO, 1), np.nan)
    r1 = grid_rows(Z1, 1.0, E, N, g['x0'], g['y1']); r2 = grid_rows(Z2, 2.0, E, N, g['x0'], g['y1'])
    H = site.get('low_point_offset_in'); H = None if H in (None, '') else float(H)
    rows.append(dict(project=p, sensor=site['sensor'], name=site['name'], floodnet_low_point_H_in=H, oct_sensor_peak_in=site.get('peak_in', {}).get('2025-10-30'),
                     g1m=r1, g2m=r2, holds_gain_1m_minus_2m_in=None if None in (r1['pocket_holds_in'], r2['pocket_holds_in']) else round(r1['pocket_holds_in'] - r2['pocket_holds_in'], 2)))
    print(site['name'], r1['pocket_holds_in'], r2['pocket_holds_in'], H)
out = sys.argv[1]
json.dump(dict(experiment='FloodSim/EXP-2026-203', reach_m=REACH, ground='sparc-data/pluvial-a6 *.z.f32 (app 1 m buildFine, 3DEP cache, curb 0); 2 m = coarsen open-cell mean', rows=rows), open(out + '.json', 'w'), indent=1)
C = ['name', 'H_in', 'oct_sensor_in', 'holds_1m_in', 'holds_2m_in', 'gain_in', 'area_1m_m2', 'area_2m_m2', 'deepest_1m_in', 'deepest_2m_in', 'above_low15_1m_in', 'above_low15_2m_in', 'near3in_1m_m', 'near3in_2m_m', 'note_1m', 'note_2m', 'extra_holds30_1m_in', 'extra_holds30_2m_in', 'extra_holds60_1m_in', 'extra_holds60_2m_in']
with open(out + '.csv', 'w', encoding='utf-8') as fh:
    fh.write(','.join(C) + '\n')
    for r in rows:
        if 'skipped' in r: fh.write(f"{r['project']},skipped: {r['skipped']}\n"); continue
        a, c = r['g1m'], r['g2m']; v = [r['name'].replace(',', ' '), r['floodnet_low_point_H_in'], r['oct_sensor_peak_in'], a['pocket_holds_in'], c['pocket_holds_in'], r['holds_gain_1m_minus_2m_in'], a['pocket_area_m2'], c['pocket_area_m2'], a['pocket_deepest_in'], c['pocket_deepest_in'], a['above_deepest_within_15m_in'], c['above_deepest_within_15m_in'], a['nearest_3in_lower_m'], c['nearest_3in_lower_m'], a['note'], c['note'], a['extra_holds_in_reach_30m'], c['extra_holds_in_reach_30m'], a['extra_holds_in_reach_60m'], c['extra_holds_in_reach_60m']]
        fh.write(','.join('' if x is None else str(x) for x in v) + '\n')
