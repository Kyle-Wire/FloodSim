"""EXP-2026-206 (T1, CPU static, no solver, no downloads): sensor position and datum at the 10 DEV sensors, Bell and
Wallabout first. Ground: sparc-data/pluvial-a6/<project>.z.f32 + .bld.u8 (the app's 1 m buildFine ground, as EXP-203).
Model water: every saved run of the project with grids/max_depth.f32 (+ .hdr, 1 m, ESRI header, NODATA -9999).
FloodNet's lowest_point_height_delta_inches H = height of the surface under the sensor above the lowest point in the
immediate local area. So a sensor reading s means water stood s + H above that low point.
Per sensor:
  (a) datum gap = (listed-cell ground - lowest open cell within 15 m) in inches - H
  (b) d_H = distance from the listed point to the nearest open cell within 15 m whose height above that low is H +/- 1 in
  (c) per run: model max depth at the listed cell, at the 15 m low, max within 15 m, and the datum-implied reading
      r_H = max(0, depth at the low - H); also the max depth over the H-matching cells within 5 m of the listed point
   python exp206.py <out stem>     -> <stem>.json, <stem>.csv"""
import json, os, sys, glob, numpy as np
from pyproj import Transformer
G = 'C:/Users/kylew/sparc-data/pluvial-a6/'; PD = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); IN = 0.0254; REACH = 15.0
J = lambda p: json.load(open(p, encoding='utf-8'))

def hdr(p):
    o = {}
    for line in open(p):
        t = line.split()
        if len(t) >= 2:
            try: o[t[0].lower()] = float(t[1])
            except ValueError: o[t[0].lower()] = t[1]  # fix 16 Dec: 'byteorder LSBFIRST' / 'pixeltype FLOAT' are text
    return o

rows = []
for f in sorted(glob.glob(G + 'PLUV-*-2025-10-30.json')):
    p = os.path.basename(f)[:-5]; g = J(f)
    if not os.path.exists(G + p + '.z.f32'): rows.append(dict(project=p, skipped='1 m ground not cached')); continue
    ny, nx = g['ny'], g['nx']; z = np.fromfile(G + p + '.z.f32', '<f4').astype(float).reshape(ny, nx); bld = np.fromfile(G + p + '.bld.u8', 'u1').reshape(ny, nx) > 0
    site = J(os.path.join(PD, p, 'sensor.json'))['site']; T = Transformer.from_crs(4326, g['epsg'], always_xy=True); E, N = T.transform(site['lon'], site['lat'])
    JJ, II = np.mgrid[0:ny, 0:nx]; dist = np.hypot(II + .5 - (E - g['x0']), JJ + .5 - (g['y1'] - N)); s = (int(g['y1'] - N), int(E - g['x0']))
    Z = np.where(bld, np.nan, z); note = ''
    if not np.isfinite(Z[s]): d = np.where(np.isfinite(Z), dist, np.inf); s = divmod(int(np.argmin(d)), nx); note = f'listed point in a building cell; nearest open cell {dist[s]:.1f} m'
    win = np.isfinite(Z) & (dist <= REACH); low = divmod(int(np.nanargmin(np.where(win, Z, np.nan))), nx); zl = Z[low]
    H = site.get('low_point_offset_in'); H = None if H in (None, '') else float(H)
    above = (Z - zl) / IN; gap = None if H is None else round(above[s] - H, 2)
    match = win & (np.abs(above - H) <= 1.0) if H is not None else np.zeros_like(win); dH = round(float(dist[match].min()), 1) if match.any() else None
    near = match & (dist <= 5.0)
    runs = []
    for mdp in sorted(glob.glob(os.path.join(PD, '*', 'runs', '*', 'grids', 'max_depth.f32'))):
        rd = os.path.dirname(os.path.dirname(mdp)); proj = os.path.basename(os.path.dirname(os.path.dirname(rd)))
        stem = p[:-11]
        if not (proj.startswith(stem) or proj.replace('PLUVCB', 'PLUV', 1).startswith(stem)): continue
        try: h = hdr(mdp[:-4] + '.hdr'); S = J(os.path.join(rd, 'summary.json'))
        except Exception as e: runs.append(dict(run=rd, skipped=str(e))); continue
        if int(h['ncols']) != nx or int(h['nrows']) != ny or abs(h['xllcorner'] - g['x0']) > 0.51: runs.append(dict(run=os.path.basename(rd), project=proj, skipped=f"grid differs ({int(h['ncols'])}x{int(h['nrows'])} vs {nx}x{ny})")); continue
        D = np.fromfile(mdp, '<f4').astype(float).reshape(ny, nx); D[D <= -9998] = np.nan; D = np.nan_to_num(D, nan=0.0)
        dl = D[low] / IN
        runs.append(dict(run=os.path.basename(rd), project=proj, scenario=S.get('scenario'), storm=(S.get('storm') or {}).get('label'), inlets=(S.get('drainSettings') or {}).get('inlets') or (S.get('settings') or {}).get('utilities'),
                         at_listed_in=round(D[s] / IN, 2), at_low_in=round(dl, 2), max15_in=round(float(D[win].max()) / IN, 2), r_H_in=None if H is None else round(max(0.0, dl - H), 2),
                         max_on_H_cells_5m_in=round(float(D[near].max()) / IN, 2) if near.any() else None))
    peaks = site.get('peak_in', {})
    rows.append(dict(project=p, sensor=site['sensor'], name=site['name'], H_in=H, sensor_oct_in=peaks.get('2025-10-30'), sensor_aug_in=peaks.get('2026-08-20'),
                     listed_above_low15_in=round(float(above[s]), 2), datum_gap_in=gap, low_dist_m=round(float(dist[low]), 1), d_H_m=dH, n_H_cells_5m=int(near.sum()), note=note, runs=runs))
    print(site['name'], 'gap', gap, 'd_H', dH, 'runs', len(runs))
out = sys.argv[1]
json.dump(dict(experiment='FloodSim/EXP-2026-206', reach_m=REACH, rows=rows), open(out + '.json', 'w'), indent=1)
with open(out + '.csv', 'w', encoding='utf-8') as fh:
    fh.write('name,H_in,sensor_oct_in,sensor_aug_in,listed_above_low15_in,datum_gap_in,d_H_m,run,storm,inlets,at_listed_in,at_low_in,max15_in,r_H_in,max_on_H_cells_5m_in\n')
    for r in rows:
        if 'skipped' in r: fh.write(f"{r['project']},skipped\n"); continue
        for q in (r['runs'] or [dict()]):
            v = [r['name'].replace(',', ' '), r['H_in'], r['sensor_oct_in'], r['sensor_aug_in'], r['listed_above_low15_in'], r['datum_gap_in'], r['d_H_m'], q.get('run'), q.get('storm'), q.get('inlets'), q.get('at_listed_in'), q.get('at_low_in'), q.get('max15_in'), q.get('r_H_in'), q.get('max_on_H_cells_5m_in')]
            fh.write(','.join('' if x is None else str(x).replace(',', ' ') for x in v) + '\n')
