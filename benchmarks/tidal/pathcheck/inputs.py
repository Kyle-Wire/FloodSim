"""Tidal inputs check (CPU, no solver, no score): is the ground at the sensors right, and does the map alone give the flood onset?
  a. ground at every DEV tidal sensor (boxes.json, scored and info) in the model's own source (3DEP 1 m, as the app's request
     returns it), NYC's 2017 topobathymetric lidar (NOAA Digital Coast 9307) and USGS 2024 lidar (NY_LongIsland_A24) where it exists;
  b. one datum offset per tide gauge: fitted on a random half of the sensors (seed 31), tested on the other half;
  c. onset from the map: the lowest tide that joins the sensor's point to open water over the lidar ground, nothing fitted.
Observed onset = triage/onset.csv (T-0; held-out episodes were dropped before it was fitted), moved to the Inwood scale with the mean
differences in baygauge.json / readcheck.json. Only fits with CSI >= 0.45 are used (the boxes' own rule). No event file is read here.
  FLOODSIM_OSM_DIR=<extracts> python benchmarks/tidal/pathcheck/inputs.py <cache folder> [box ...]   (named boxes are redone and merged into inputs.json; about 8 min a box)
"""
import csv, heapq, itertools, json, os, random, subprocess, sys, time, urllib.parse, urllib.request
import numpy as np
from pyproj import Transformer
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(os.path.join(here, '..', '..', '..')); C = sys.argv[1]; os.makedirs(C, exist_ok=True); IN = .0254
src = open(os.path.join(here, 'pathcheck.py'), encoding='utf-8').read(); exec(src[src.index('def spill'):src.index('rows, report')])
R = lambda p: csv.DictReader(open(os.path.join(here, '..', p), encoding='utf-8'))
BJ = json.load(open(os.path.join(here, '..', 'boxes.json'), encoding='utf-8')); SEN = {r['Sensor Name']: r for r in R('data/floodnet-sensors.csv')}; ON = {r['name']: r for r in R('triage/onset.csv')}
BG = json.load(open(os.path.join(here, 'baygauge.json'))); bat = float(np.mean([d['gauges']['01311850']['hhw_minus_battery_m']['mean'] for d in BG['dates'].values() if d['gauges'].get('01311850', {}).get('hhw_minus_battery_m')]))
TO_INWOOD = dict(sandyhook=json.load(open(os.path.join(here, 'readcheck.json')))['inwood_minus_sandyhook_m'], battery=round(bat, 3)); print('to the Inwood scale', TO_INWOOD)
fw = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True); bw = Transformer.from_crs('EPSG:32618', 'EPSG:4326', always_xy=True)
NYC = '/vsicurl/https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/dem/NYC_topobathy_BE_DEM_2017_9307/NYC_topobathy_BE_DEM_2017_m9307_EPSG-6539.vrt'
def dep(g, name=None):
    if g['ny'] > 2000:   # the service refuses tall windows: strips, top down
        c = list(range(0, g['ny'], 1500)) + [g['ny']]; return np.vstack([dep(dict(g, y1=g['y1'] - p, y0=g['y1'] - q, ny=q - p), name) for p, q in zip(c, c[1:])])
    q = dict(bbox=f"{g['x0']},{g['y0']},{g['x1']},{g['y1']}", bboxSR=32618, imageSR=32618, size=f"{g['nx']},{g['ny']}", format='bsq', pixelType='F32', noData=-9999, interpolation='RSP_BilinearInterpolation', f='image')
    if name: q['mosaicRule'] = json.dumps(dict(mosaicMethod='esriMosaicAttribute', where=f"Name='{name}'", sortField='Best', sortValue='0'))
    for k in range(6):
        try: b = urllib.request.urlopen('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?' + urllib.parse.urlencode(q), timeout=120).read(); a = np.frombuffer(b, '<f4', g['nx'] * g['ny']).reshape(g['ny'], g['nx']).copy(); a[(a < -900) | (a > 1e4)] = np.nan; return a
        except Exception as e: err = e; time.sleep(6 * (k + 1))
    raise err
def nyc(g):
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif,.vrt')
    import rasterio; from rasterio.vrt import WarpedVRT; from rasterio.enums import Resampling; from rasterio.transform import from_origin
    with rasterio.open(NYC) as s, WarpedVRT(s, crs='EPSG:32618', transform=from_origin(g['x0'], g['y1'], 1, 1), width=g['nx'], height=g['ny'], resampling=Resampling.average, nodata=-9999) as w: a = w.read(1).astype('f4')
    a[a < -900] = np.nan; return a * .3048006
def cached(f, get):
    p = os.path.join(C, f)
    if not os.path.exists(p): get().astype('<f4').tofile(p); print('  fetched', f, flush=True)
    return p
def poly(g, rings):
    from matplotlib.path import Path
    m = np.zeros((g['ny'], g['nx']), bool)
    for r in rings:
        x, y = fw.transform([q[0] for q in r], [q[1] for q in r]); x, y = np.array(x) - g['x0'], g['y1'] - np.array(y); i0, i1, j0, j1 = max(0, int(x.min())), min(g['nx'], int(x.max()) + 2), max(0, int(y.min())), min(g['ny'], int(y.max()) + 2)
        if i0 >= i1 or j0 >= j1: continue
        Y, X = np.mgrid[j0:j1, i0:i1]; m[j0:j1, i0:i1] |= Path(np.c_[x, y]).contains_points(np.c_[X.ravel() + .5, Y.ravel() + .5]).reshape(X.shape)
    return m
def sea_of(z):
    """Open water: ground at or under 0.2 m NAVD88 in one piece of 2 ha or more that reaches the window's edge."""
    from scipy.ndimage import label
    L, n = label(np.nan_to_num(z, nan=9) <= .2); a = np.bincount(L.ravel()); e = set(np.unique(np.r_[L[0], L[-1], L[:, 0], L[:, -1]])); ok = [k for k in range(1, n + 1) if a[k] >= 2e4 and k in e]; return np.isin(L, ok)
def roads(g, E):
    m = np.zeros((g['ny'], g['nx']), bool)
    for o in E:
        if o['type'] != 'way' or o.get('tags', {}).get('highway') not in ('residential', 'secondary', 'tertiary', 'primary', 'unclassified') or 'bridge' in o['tags']: continue
        x, y = fw.transform([q['lon'] for q in o['geometry'] if q], [q['lat'] for q in o['geometry'] if q]); x, y = np.array(x) - g['x0'], g['y1'] - np.array(y)
        for a in range(len(x) - 1):
            n = int(np.hypot(x[a + 1] - x[a], y[a + 1] - y[a])) + 2; i, j = np.linspace(x[a], x[a + 1], n).astype(int), np.linspace(y[a], y[a + 1], n).astype(int); ok = (i >= 0) & (j >= 0) & (i < g['nx']) & (j < g['ny']); m[j[ok], i[ok]] = True
    return m
ONLY = sys.argv[2:]; OLD = json.load(open(os.path.join(here, 'inputs.json'))) if ONLY else dict(rows=[], road_ground_minus_model={})
rows, bias = [r for r in OLD['rows'] if r['box'] not in ONLY], {k: v for k, v in OLD['road_ground_minus_model'].items() if k not in ONLY}
# wider than the model's box: the first pass left a lower way in possible beyond the box's edge
WIDE = dict(broadchannel=(-73.833, 40.592, -73.806, 40.626))
for b in BJ['boxes']:
    if ONLY and b['key'] not in ONLY: continue
    w, s, e, n = WIDE.get(b['key'], b['bbox']); ck = b['key'] + ('-wide' if b['key'] in WIDE else ''); names = [(q, 'scored') for q in b['scored_names']] + [(q, 'info') for q in b['info_names']]
    P = [(float(SEN[q]['Longitude']), float(SEN[q]['Latitude'])) for q, _ in names]; w, e = min(w, min(p[0] for p in P) - .004), max(e, max(p[0] for p in P) + .004); s, n = min(s, min(p[1] for p in P) - .003), max(n, max(p[1] for p in P) + .003)
    X, Y = zip(*(fw.transform(*p) for p in ((w, s), (e, s), (e, n), (w, n)))); g = dict(x0=int(min(X)), x1=int(max(X)) + 1, y0=int(min(Y)), y1=int(max(Y)) + 1); g['nx'], g['ny'] = g['x1'] - g['x0'], g['y1'] - g['y0']; print(b['key'], g['nx'], g['ny'], flush=True)
    Z = {k: np.fromfile(cached(f"{ck}-{k}.f32", f), '<f4').reshape(g['ny'], g['nx']) for k, f in (('model', lambda: dep(g)), ('cmpg2013', lambda: dep(g, 'NY_CMPG_2013')), ('li2014', lambda: dep(g, 'NY_LongIsland_Z18_2014')), ('a24', lambda: dep(g, 'NY_LongIsland_A24')), ('nyc2017', lambda: nyc(g)))}
    of = os.path.join(C, ck + '-osm.json')
    if not os.path.exists(of) or not os.path.getsize(of):
        txt = subprocess.run([sys.executable, os.path.join(root, 'tools', 'osm_local.py'), '--dir', os.environ['FLOODSIM_OSM_DIR'], '--bbox', f'{w},{s},{e},{n}'], capture_output=True, text=True, encoding='utf-8', check=True).stdout
        open(of, 'w', encoding='utf-8').write(txt)
    E = json.load(open(of, encoding='utf-8'))['elements']; rings = [[(q['lon'], q['lat']) for q in o['geometry'] if q] for o in E if o['type'] == 'way' and 'building' in o.get('tags', {})] + [[(q['lon'], q['lat']) for q in m['geometry'] if q] for o in E if o['type'] == 'relation' for m in o['members'] if m.get('role') == 'outer' and m.get('geometry')]
    bld = poly(g, [r for r in rings if len(r) > 3]); LV = {}; LB = {}; road = roads(g, E) & ~bld; bias[b['key']] = {k: dict(n=int(q.sum()), median_in=round(float(np.median((Z[k] - Z['model'])[q])) / IN, 1), p25_p75_in=[round(float(v) / IN, 1) for v in np.percentile((Z[k] - Z['model'])[q], [25, 75])]) for k in ('cmpg2013', 'nyc2017', 'a24') if (q := road & np.isfinite(Z[k])).sum() > 500}; print('   road ground minus model', bias[b['key']], flush=True)
    for k in ('model', 'nyc2017', 'a24'):
        z = Z[k]
        if np.isfinite(z).mean() < .5: continue
        z = np.where(np.isfinite(z) | ~(Z['model'] <= .2), z, -2).astype('f4')  # no return over deep water: open water where the model's source is at or under 0.2 m
        sea = sea_of(z); zz = np.nan_to_num(z, nan=99); LV[k] = spill(zz, ~bld | sea, sea, True); edge = np.zeros_like(sea); edge[[0, -1]] = edge[:, [0, -1]] = True; LB[k] = spill(zz, ~bld | sea | edge, sea | edge, True)[0]; print('  ', k, 'sea cells', int(sea.sum()), flush=True)
    for (q, role), (lo, la) in zip(names, P):
        x, y = fw.transform(lo, la); j, i = int(g['y1'] - y), int(x - g['x0']); r = dict(box=b['key'], sensor=q, role=role, lon=lo, lat=la, in_building=bool(bld[j, i])); Yy, Xx = np.mgrid[j - 3:j + 4, i - 3:i + 4]; near = np.hypot(Yy + .5 - (g['y1'] - y), Xx + .5 - (x - g['x0'])) <= 2
        for k, z in Z.items():
            v = float(z[j, i]); m = z[j - 3:j + 4, i - 3:i + 4][near]; r['g_' + k] = round(v, 3) if np.isfinite(v) else None; r['g2m_' + k] = round(float(np.nanmedian(m)), 3) if np.isfinite(m).any() else None
        f = lambda a, c: None if r[a] is None or r[c] is None else round((r[a] - r[c]) / IN, 1)
        r.update(nyc_minus_model_in=f('g_nyc2017', 'g_model'), nyc_minus_model_2m_in=f('g2m_nyc2017', 'g2m_model'), a24_minus_model_in=f('g_a24', 'g_model'), a24_minus_model_2m_in=f('g2m_a24', 'g2m_model')); r['flag_over_2in'] = any(v is not None and abs(v) > 2 for v in (r['nyc_minus_model_in'], r['a24_minus_model_in']))
        for k, (lev, par) in LV.items():
            # the sensor's cell, or the nearest open cell within 3 m when it is inside a building outline
            t = min(((np.hypot(a - j, c - i), a, c) for a in range(j - 3, j + 4) for c in range(i - 3, i + 4) if np.isfinite(lev[a, c])), default=None)
            if t is None: r['map_' + k] = None; continue
            p = path(par, t[1] * g['nx'] + t[2], g['nx']); cr = max(p, key=lambda u: Z[k][u]); cl = bw.transform(g['x0'] + cr[1] + .5, g['y1'] - cr[0] - .5); r['map_' + k] = round(float(lev[t[1], t[2]]), 3); r['floor_' + k] = round(float(LB[k][t[1], t[2]]), 3); r['crest_' + k] = dict(lon=round(cl[0], 6), lat=round(cl[1], 6), from_sensor_m=round(float(np.hypot(cr[0] - j, cr[1] - i))), path_m=len(p))
        o = ON.get(q)
        if o: r.update(onset_raw=float(o['z0']), onset_gauge=o['gauge'], onset_csi=round(float(o['csi']), 2), onset_n_wet=int(o['n_wet']), usable=float(o['csi']) >= .45); ki = b['key'] == 'cityisland'; r['onset'] = round(float(o['z0']) + (0 if ki else TO_INWOOD.get(o['gauge'], np.nan)), 3) if not (ki and o['gauge'] != 'kingspt') and not (not ki and o['gauge'] == 'kingspt') else None; r['scale'] = 'Kings Point' if ki else 'Inwood'
        rows.append(r)
rows.sort(key=lambda r: [b['key'] for b in BJ['boxes']].index(r['box'])); out = dict(to_inwood=TO_INWOOD, road_ground_minus_model=bias, rows=rows)
# b: one offset per gauge. Davenport Ct 1 and 2 share one point, so Ct 2 is left out: it would sit on both sides of the split
U = [r for r in rows if r.get('usable') and r.get('onset') is not None and r['sensor'] != 'Q - Davenport Ct 2']; out['offset'] = {}
for sc in ('Inwood', 'Kings Point'):
    S = sorted((r for r in U if r['scale'] == sc), key=lambda r: r['sensor'])
    if len(S) < 4: out['offset'][sc] = dict(n=len(S), sensors=[r['sensor'] for r in S], verdict='too few sensors to split'); continue
    for gk, nm in (('g_model', 'ground at the point, model source'), ('g_nyc2017', 'ground at the point, NYC 2017'), ('map_model', 'onset from the map, model source')):
        T = [r for r in S if r.get(gk) is not None]; d = {r['sensor']: r['onset'] - r[gk] for r in T}; k = sorted(d); random.Random(31).shuffle(k); h = len(k) // 2; tr, te = k[:h], k[h:]; med = lambda v: float(np.median(v)); of = med([d[q] for q in tr])
        sp = [(med([abs(d[q]) for q in d if q not in a]), med([abs(d[q] - med([d[x] for x in a])) for q in d if q not in a])) for a in itertools.combinations(sorted(d), h)]
        out['offset'].setdefault(sc, {})[gk] = dict(what=nm, n=len(T), train=tr, test=te, offset_m=round(of, 3), offset_in=round(of / IN, 1), test_before_in=round(med([abs(d[q]) for q in te]) / IN, 2), test_after_in=round(med([abs(d[q] - of) for q in te]) / IN, 2), all_splits=len(sp), share_of_splits_better=round(float(np.mean([y < x for x, y in sp])), 2), all_splits_median_before_in=round(med([x for x, _ in sp]) / IN, 2), all_splits_median_after_in=round(med([y for _, y in sp]) / IN, 2), full_median_diff_in=round(med(list(d.values())) / IN, 2))
# c: the map against the sensors, nothing fitted
out['map'] = {}
for k in ('g_model', 'map_model', 'map_nyc2017', 'map_a24'):
    d = [(r['onset'] - r[k]) / IN for r in U if r.get(k) is not None]; out['map'][k] = dict(n=len(d), median_abs_in=round(float(np.median(np.abs(d))), 2), bias_in=round(float(np.mean(d)), 2), within_2in=sum(abs(x) <= 2 for x in d), within_4in=sum(abs(x) <= 4 for x in d), worst_in=round(max(d, key=abs), 1))
json.dump(out, open(os.path.join(here, 'inputs.json'), 'w'), indent=1)
F = lambda v, q=3: '-' if v is None else f'{v:.{q}f}' if isinstance(v, float) else str(v)
print('\na'); [print(r['box'][:9].ljust(10), r['role'][0], r['sensor'][:36].ljust(37), *(F(r[k]).rjust(7) for k in ('g_model', 'g_cmpg2013', 'g_li2014', 'g_nyc2017', 'g_a24')), '|', *(F(r[k], 1).rjust(6) for k in ('nyc_minus_model_in', 'nyc_minus_model_2m_in', 'a24_minus_model_in', 'a24_minus_model_2m_in')), 'FLAG' if r['flag_over_2in'] else '', 'in building' if r['in_building'] else '') for r in rows]
print('\nb', json.dumps(out['offset'], indent=1)); print('\nc'); [print(r['sensor'][:36].ljust(37), 'onset', F(r.get('onset')), 'csi', r.get('onset_csi'), 'ground', F(r['g_model']), 'map', F(r.get('map_model')), F(r.get('map_nyc2017')), F(r.get('map_a24')), r.get('crest_model', {}).get('from_sensor_m')) for r in rows if r.get('onset_raw')]; print(json.dumps(out['map'], indent=1))
