"""EXP-2026-103 (T1, CPU, DEV only): data for "can the DEM's position against the flight-day water be read from the lidar?".
Computes, does not score (the river thread scores it in experiments/proposed/EXP-2026-103-dem-position.md).

Part R1: flight-day (or collection-window) stage from USGS daily values, D_usgs = lidarLow - stage.
Part detector: lowest class 2/9 EPT return within half the rt1 bankfull width of the snapped stem, every 5 m from -100 to
+100 m around the gauge station, minus the 1 m DEM's lowest cell in the same strip.

Inputs (all committed, only the 23 DEV gauges are opened): ../../c2/bedproxy/rows.csv, ../../c2/bedproxy/estcheck.json,
../../../rating/rt2/results/<id>.rt1.json; the stem snap, DEM window and EPT traversal are those of ../../c2/bedproxy/geo.py
(copied below). Network: USGS Water Data API (daily), USGS NLDI, 3DEP ImageServer, s3 usgs-lidar-public (EPT, over https).
HTTP responses are cached in .cache/ (and read from the c2 bedproxy cache when that checkout is present, same key scheme).
  py -3 -W ignore dempos.py [--r1-only] [site ...]   -> dempos.json, dempos.csv
"""
import json, os, sys, math, io, time, hashlib, csv, datetime as dt, statistics as st
import numpy as np, requests
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, minimum_filter, gaussian_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

H = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(H, '.cache'); ROOT = os.path.abspath(os.path.join(H, '..', '..', '..', '..'))
C2 = os.path.join(ROOT, 'benchmarks', 'cycles', 'c2', 'bedproxy'); RT = os.path.join(ROOT, 'benchmarks', 'rating', 'rt2', 'results')
# read-only fallback caches: this checkout's c2 bedproxy cache, and a sibling checkout's (FloodSim-c2) if present
FALLBACK = [os.path.join(C2, '.cache'), os.path.join(os.path.dirname(ROOT), 'FloodSim-c2', 'benchmarks', 'cycles', 'c2', 'bedproxy', '.cache')]
LOG = os.environ.get('SPARC_LOG', os.path.join(os.path.expanduser('~'), 'sparc-live', 'logs', 'Flood--river-exp103.log'))
FT = 0.3048; CFS = FT ** 3; S = requests.Session(); S.headers['User-Agent'] = 'floodsim-bench'
NLDI = 'https://api.water.usgs.gov/nldi/linked-data'; DEP = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
API = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections'; WIN = 700; STATIONS = np.arange(-100, 101, 5)

def log(msg):
    line = f"{dt.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%SZ')}  {msg}"; print(line, flush=True)
    try: open(LOG, 'a', encoding='utf-8').write(line + '\n')
    except Exception: pass

def cached(url, binary=False, params=None):
    key = hashlib.sha256((url + json.dumps(params, sort_keys=True)).encode()).hexdigest()[:24]
    for d in [C] + FALLBACK:
        f = os.path.join(d, 'http', key)
        if os.path.exists(f): b = open(f, 'rb').read(); return b if binary else b.decode('utf-8', 'replace')
    f = os.path.join(C, 'http', key); os.makedirs(os.path.dirname(f), exist_ok=True); last = None
    for k in range(5):
        try:
            r = S.get(url, params=params, timeout=180)
            if r.status_code == 200 and r.content: open(f, 'wb').write(r.content); return r.content if binary else r.text
            last = f'HTTP {r.status_code}'
            if r.status_code == 404: break
        except Exception as e: last = repr(e)
        time.sleep(5 * (k + 1))
    raise RuntimeError(f'{url}: {last}')

# ---------------------------------------------------------------- geo.py (c2 bedproxy), unchanged
def stem_lines(comid):
    feats = []
    for nav in ('UM', 'DM'):
        j = json.loads(cached(f'{NLDI}/comid/{comid}/navigation/{nav}/flowlines', params={'distance': 2, 'f': 'json'}))
        for f in j['features']:
            g = f['geometry']; cs = g['coordinates'] if g['type'] == 'LineString' else [p for l in g['coordinates'] for p in l]; feats.append((f['properties'].get('nhdplus_comid'), cs))
    seen, uniq = set(), []
    for c, cs in feats:
        if c in seen: continue
        seen.add(c); uniq.append(cs)
    start = {tuple(np.round(cs[0], 5)): i for i, cs in enumerate(uniq)}; ends = {tuple(np.round(cs[-1], 5)) for cs in uniq}
    heads = [i for i, cs in enumerate(uniq) if tuple(np.round(cs[0], 5)) not in ends]; best = []
    for h in heads:
        path, i = [], h
        while i is not None and len(path) < 500:
            path += uniq[i] if not path else uniq[i][1:]; i = start.get(tuple(np.round(uniq[i][-1], 5)))
        if len(path) > len(best): best = path
    return best

def lidar_window(zone, cx, cy):
    name = f'lidar-{zone}-{int(cx)}-{int(cy)}.npy'
    for d in [C] + FALLBACK:
        if os.path.exists(os.path.join(d, name)): return np.load(os.path.join(d, name))
    f = os.path.join(C, name); os.makedirs(C, exist_ok=True)
    n = 2 * WIN; x0, y1 = cx - WIN, cy + WIN; z = np.full((n, n), np.nan, 'f4'); T = 1400
    for r0 in range(0, n, T):
        for c0 in range(0, n, T):
            w, h = min(T, n - c0), min(T, n - r0); bx0, by1 = x0 + c0, y1 - r0
            b = cached(f'{DEP}/exportImage', True, {'bbox': f'{bx0},{by1 - h},{bx0 + w},{by1}', 'bboxSR': 32600 + zone, 'imageSR': 32600 + zone, 'size': f'{w},{h}', 'format': 'bsq', 'pixelType': 'F32',
                                                     'noData': -9999, 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
            a = np.frombuffer(b[:w * h * 4], '<f4').reshape(h, w).copy(); a[a < -1000] = np.nan; z[r0:r0 + h, c0:c0 + w] = a
    np.save(f, z); return z

def snap(L, pts):
    ny, nx = L.shape; far = np.ones((ny, nx), bool)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        n = int(max(1, math.hypot(bx - ax, by - ay) * 2)); t = np.linspace(0, 1, n + 1); i = np.round(ax + (bx - ax) * t).astype(int); j = np.round(ay + (by - ay) * t).astype(int)
        ok = (i >= 0) & (j >= 0) & (i < nx) & (j < ny); far[j[ok], i[ok]] = False
    ok = (distance_transform_edt(far) <= 80) & np.isfinite(L); h = L - minimum_filter(np.where(np.isfinite(L), L, 1e9), 81); c = .05 + h ** 2
    ids = np.full(L.shape, -1); J, I = np.nonzero(ok); ids[J, I] = np.arange(len(J)); R, Cc, V = [], [], []
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a, b = J + dj, I + di; q = (a < ny) & (b < nx) & (b >= 0); q[q] &= ok[a[q], b[q]]; R.append(ids[J[q], I[q]]); Cc.append(ids[a[q], b[q]]); V.append((c[J[q], I[q]] + c[a[q], b[q]]) / 2 * math.hypot(dj, di))
    G = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(Cc))), shape=(len(J),) * 2).tocsr()
    inn = [p for p in pts if 0 <= p[0] < nx and 0 <= p[1] < ny and ok[int(p[1]), int(p[0])]]
    near = lambda p: int(np.argmin((I - p[0]) ** 2 + (J - p[1]) ** 2)); s, k = near(inn[0]), near(inn[-1])
    _, pr = dijkstra(G, directed=False, indices=s, return_predecessors=True); o = [k]
    while o[-1] != s: o.append(pr[o[-1]])
    o = np.array(o[::-1]); X = gaussian_filter1d(I[o].astype(float), 8); Y = gaussian_filter1d(J[o].astype(float), 8)
    d = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]; q = np.arange(0, d[-1], 1.0); return np.interp(q, d, X), np.interp(q, d, Y)

# ---------------------------------------------------------------- EPT points in a box (geo.py's traversal, box instead of disc)
def ept_box(name, bx3857):
    """all points of EPT cloud `name` inside the EPSG:3857 box (xmin, ymin, xmax, ymax): X, Y, Z, Classification"""
    RES = json.load(open(os.path.join(FALLBACK_RES(), 'resources.geojson')))['features']; f = next((f for f in RES if f['properties']['name'] == name), None)
    if f is None: return None
    base = f['properties']['url'].rsplit('/', 1)[0]; E = json.loads(cached(base + '/ept.json'))
    assert int(E['srs'].get('horizontal', 3857)) == 3857, E['srs']
    import laspy; out = []; xa, ya, xb, yb = bx3857; nodes = [0]
    def visit(key, bx):
        if bx[0] > xb or bx[3] < xa or bx[1] > yb or bx[4] < ya: return
        d, X, Y, Z = map(int, key.split('-'))
        if hier.get(key, 0) == 0: return
        if hier[key] == -1: hier.update(json.loads(cached(f'{base}/ept-hierarchy/{key}.json')))
        if hier.get(key, 0) > 0:
            las = laspy.read(io.BytesIO(cached(f'{base}/ept-data/{key}.laz', True))); nodes[0] += 1
            x, y = np.asarray(las.x), np.asarray(las.y); m = (x >= xa) & (x <= xb) & (y >= ya) & (y <= yb)
            if m.any(): out.append(np.c_[x[m], y[m], np.asarray(las.z)[m], np.asarray(las.classification)[m]])
        hx, hy, hz = (bx[3] - bx[0]) / 2, (bx[4] - bx[1]) / 2, (bx[5] - bx[2]) / 2
        for a in (0, 1):
            for c in (0, 1):
                for e in (0, 1):
                    ck = f'{d + 1}-{2 * X + a}-{2 * Y + c}-{2 * Z + e}'
                    if ck in hier: visit(ck, [bx[0] + a * hx, bx[1] + c * hy, bx[2] + e * hz, bx[0] + (a + 1) * hx, bx[1] + (c + 1) * hy, bx[2] + (e + 1) * hz])
    hier = json.loads(cached(f'{base}/ept-hierarchy/0-0-0-0.json')); visit('0-0-0-0', E['bounds'])
    return {'pts': np.concatenate(out) if out else np.zeros((0, 4)), 'nodes': nodes[0], 'url': base}

def FALLBACK_RES():
    for d in [C] + FALLBACK:
        if os.path.exists(os.path.join(d, 'resources.geojson')): return d
    raise RuntimeError('resources.geojson (USGS EPT index, cached by c2 bedproxy) not found')

# ---------------------------------------------------------------- USGS daily values
def daily(site, pc, a, b):
    url = f'{API}/daily/items'; p = {'monitoring_location_id': f'USGS-{site}', 'parameter_code': pc, 'statistic_id': '00003', 'time': f'{a}/{b}', 'limit': 10000, 'f': 'json'}
    j = json.loads(cached(url, params=p)); vals = []
    for f in j.get('features', []):
        q = f['properties']
        try: v = float(q['value'])
        except Exception: continue
        vals.append((q['time'], v, q.get('unit_of_measure'), q.get('approval_status')))
    return vals

def fitlnq(meas, datum, q):
    pts = [(math.log(m['q']), m['gh'] + datum) for m in meas if m.get('q') and m['q'] > 0 and m.get('gh') is not None and q / 3 <= m['q'] <= q * 3]
    if len(pts) < 4 or len({round(x, 3) for x, _ in pts}) < 3: return None, len(pts), None, None
    n = len(pts); mx = sum(x for x, _ in pts) / n; my = sum(y for _, y in pts) / n; sxx = sum((x - mx) ** 2 for x, _ in pts)
    b = sum((x - mx) * (y - my) for x, y in pts) / sxx; a = my - b * mx; rmse = math.sqrt(sum((y - a - b * x) ** 2 for x, y in pts) / max(n - 2, 1))
    return a + b * math.log(q), n, rmse, b

def r1(row, rt1, zL):
    sid = row['site']; datum = rt1['datum']; flight = row['lidar_date_how'].startswith('flight day')
    a, b = (row['lidar_date'], row['lidar_date']) if flight else row['lidar_date'].split('..')
    o = {'r1_kind': 'flight day' if flight else 'window', 'r1_dates': row['lidar_date'], 'q_nwm': float(row['q_flight_nwm']) if row['q_flight_nwm'] not in ('', 'nan') else None}
    Q = daily(sid, '00060', a, b); G = daily(sid, '00065', a, b)
    o['n_days_q'] = len(Q); o['n_days_gh'] = len(G)
    if Q:
        assert all(u == 'ft^3/s' for _, _, u, _ in Q), set(u for _, _, u, _ in Q)
        o['q_usgs'] = round(float(np.median([v for _, v, _, _ in Q])) * CFS, 4); o['q_usgs_approval'] = sorted(set(s for *_, s in Q))
    else: o['q_usgs'] = None
    if G:
        assert all(u == 'ft' for _, _, u, _ in G), set(u for _, _, u, _ in G)
        o['stage'] = round(float(np.median([v for _, v, _, _ in G])) * FT + datum, 3); o['stage_how'] = 'USGS daily mean gage height (00065) + rt1 datum' + ('' if flight else ', median over the window')
    elif o['q_usgs'] == 0: o['stage'] = None; o['stage_how'] = 'no gage height; USGS daily flow is 0 (no flow), the ln(Q) fit cannot be read there'
    elif o['q_usgs']:
        s_, n, rmse, slope = fitlnq(rt1.get('measurements', []), datum, o['q_usgs'])
        if s_ is None: o['stage'] = None; o['stage_how'] = f'no gage height; only {n} rt1 measurements within x3 of the USGS flow (need >= 4)'
        else: o['stage'] = round(s_, 3); o['fit_n'] = n; o['fit_rmse'] = round(rmse, 3); o['fit_slope'] = round(slope, 3); o['stage_how'] = f'no gage height; stage = a + b ln(Q) on {n} rt1 measurements within x3 of the USGS flow, RMSE {rmse:.3f} m'
    else: o['stage'] = None; o['stage_how'] = 'no USGS daily discharge for the date(s)'
    o['lidarLow'] = zL; o['D_usgs'] = round(zL - o['stage'], 3) if o.get('stage') is not None else None
    return o

# ---------------------------------------------------------------- detector
def detector(sid, rt1, ept):
    zone = rt1['zone']; gx, gy = rt1['gaugeXY']; cx, cy = round(gx), round(gy); x0, y1 = cx - WIN, cy + WIN
    tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); pix = lambda x, y: (x - x0, y1 - y)
    L = lidar_window(zone, cx, cy); st_ll = stem_lines(rt1['comid']); P_ = np.array([pix(*tr.transform(a, b)) for a, b in st_ll])
    keep = (P_[:, 0] > -50) & (P_[:, 0] < 2 * WIN + 50) & (P_[:, 1] > -50) & (P_[:, 1] < 2 * WIN + 50); X, Y = snap(L, P_[keep])
    g = np.array(pix(gx, gy)); ig = int(np.argmin(np.hypot(X - g[0], Y - g[1]))); hw = rt1['bankfull']['W'] / 2
    o = {'half_width_m': round(hw, 2), 'gauge_off_stem_m': round(float(np.hypot(X[ig] - g[0], Y[ig] - g[1])), 1), 'stem_station_range': [int(-ig), int(len(X) - 1 - ig)]}
    lo, hi = max(0, ig - 150), min(len(X), ig + 151); SX, SY = X[lo:hi], Y[lo:hi]; sk = np.arange(lo, hi) - ig; tree = cKDTree(np.c_[SX, SY])
    def assign(px, py):
        d, k = tree.query(np.c_[px, py]); s = sk[k]; b = np.round(s / 5) * 5; return d, s, b
    # DEM cells (centre at pixel + 0.5) near the stem
    m = (np.abs(sk) <= 103); bx0, bx1 = int(max(0, SX[m].min() - hw - 3)), int(min(2 * WIN, SX[m].max() + hw + 4)); by0, by1 = int(max(0, SY[m].min() - hw - 3)), int(min(2 * WIN, SY[m].max() + hw + 4))
    JJ, II = np.mgrid[by0:by1, bx0:bx1]; Z = L[by0:by1, bx0:bx1]; dd, ss, bb = assign(II.ravel() + .5, JJ.ravel() + .5); zr = Z.ravel()
    dem_low = {}
    for s in STATIONS:
        q = (bb == s) & (dd <= hw) & (np.abs(ss - s) <= 2.5) & np.isfinite(zr)
        dem_low[int(s)] = float(zr[q].min()) if q.any() else None
    # points: box in UTM around the +-100 m stem plus half width, to EPSG:3857
    ux = SX[m] + x0; uy = y1 - SY[m]; pad = hw + 30; box = (ux.min() - pad, uy.min() - pad, ux.max() + pad, uy.max() + pad)
    to3857 = Transformer.from_crs(32600 + zone, 3857, always_xy=True); back = Transformer.from_crs(3857, 32600 + zone, always_xy=True)
    cxs, cys = to3857.transform([box[0], box[2], box[0], box[2]], [box[1], box[1], box[3], box[3]]); E = ept_box(ept, (min(cxs), min(cys), max(cxs), max(cys)))
    if E is None: o['detector_why'] = f'EPT {ept} not in the resource index'; return o
    p = E['pts']; o['ept_nodes_read'] = E['nodes']; o['ept_url'] = E['url']
    px_, py_ = back.transform(p[:, 0], p[:, 1]); px_, py_ = np.asarray(px_) - x0, y1 - np.asarray(py_); pz = p[:, 2]; cl = p[:, 3].astype(int)
    d, s_, b = assign(px_, py_); inch = (d <= hw) & (np.abs(s_) <= 102.5) & (np.abs(s_ - b) <= 2.5)
    gw = inch & ((cl == 2) | (cl == 9)); strip_area = 2 * hw * 205.0
    o['pts_in_strip_all'] = int(inch.sum()); o['pts_in_strip_2_9'] = int(gw.sum()); o['n_class9_in_strip'] = int((inch & (cl == 9)).sum())
    o['density_all_per_m2'] = round(inch.sum() / strip_area, 2); o['density_2_9_per_m2'] = round(gw.sum() / strip_area, 2)
    o['classes_in_strip'] = {str(k): int(v) for k, v in zip(*np.unique(cl[inch], return_counts=True))}
    # vertical check: class 2 points on the banks (W/2 + 5 to W/2 + 25 m off the stem) against the DEM cell they fall in
    bank = (cl == 2) & (d >= hw + 5) & (d <= hw + 25) & (np.abs(s_) <= 102.5)
    ci, cj = np.floor(px_[bank]).astype(int), np.floor(py_[bank]).astype(int); okc = (ci >= 0) & (cj >= 0) & (ci < 2 * WIN) & (cj < 2 * WIN)
    dz = pz[bank][okc] - L[cj[okc], ci[okc]]; dz = dz[np.isfinite(dz)]
    o['bank_n'] = int(len(dz)); o['bank_offset_med_m'] = round(float(np.median(dz)), 3) if len(dz) else None; o['bank_offset_iqr_m'] = [round(float(v), 3) for v in np.percentile(dz, [25, 75])] if len(dz) else None
    per = []
    for sv in STATIONS:
        q = gw & (b == sv); dl = dem_low[int(sv)]
        lp = float(pz[q].min()) if q.any() else None; lcl = int(cl[q][np.argmin(pz[q])]) if q.any() else None
        per.append({'s': int(sv), 'n_pts': int(q.sum()), 'low_pt': None if lp is None else round(lp, 3), 'low_cls': lcl, 'dem_low': None if dl is None else round(dl, 3),
                    'diff': None if lp is None or dl is None else round(lp - dl, 3)})
    diffs = [r['diff'] for r in per if r['diff'] is not None]; off = o['bank_offset_med_m'] or 0.0
    o['stations'] = per; o['n_stations'] = len(per); o['n_no_return'] = sum(1 for r in per if r['n_pts'] == 0); o['n_dem_missing'] = sum(1 for r in per if r['dem_low'] is None)
    o['diff_median_m'] = round(float(np.median(diffs)), 3) if diffs else None; o['diff_min_m'] = round(float(np.min(diffs)), 3) if diffs else None
    o['diff_median_bankcorr_m'] = round(o['diff_median_m'] - off, 3) if diffs else None; o['diff_min_bankcorr_m'] = round(o['diff_min_m'] - off, 3) if diffs else None
    o['diff_p25_m'], o['diff_p75_m'] = ([round(float(v), 3) for v in np.percentile(diffs, [25, 75])] if diffs else (None, None))
    o['share_below_-0.30'] = round(sum(x <= -0.30 for x in diffs) / len(diffs), 2) if diffs else None
    return o

# ---------------------------------------------------------------- main
if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; r1only = '--r1-only' in sys.argv
    rows = list(csv.DictReader(open(os.path.join(C2, 'rows.csv'), encoding='utf-8'))); est = {s['site']: s for s in json.load(open(os.path.join(C2, 'estcheck.json')))['sites']}
    assert len(rows) == 23 and all(r['bucket'] == 'DEV' for r in rows)
    geo = {}
    for d in FALLBACK:
        if os.path.exists(os.path.join(d, 'geo.json')): geo = json.load(open(os.path.join(d, 'geo.json'))); break
    outp = os.path.join(H, 'dempos.json'); out = {o['site']: o for o in json.load(open(outp))['sites']} if os.path.exists(outp) else {}
    t00 = time.time(); log(f'EXP-2026-103 dempos start ({"R1 only" if r1only else "R1 + detector"}), 23 DEV gauges')
    for i, r in enumerate(rows, 1):
        sid = r['site']
        if args and sid not in args: continue
        t0 = time.time(); log(f'job {i} of 23: {sid} {r["state"]}'); o = {'site': sid, 'state': r['state'], 'lidar_date': r['lidar_date'], 'lidar_date_how': r['lidar_date_how'], 'lidar_source': r['lidar_source']}
        try:
            rt1 = json.load(open(os.path.join(RT, f'{sid}.rt1.json'), encoding='utf-8')); o.update(r1(r, rt1, est[sid]['lidarLow']))
        except Exception as e:
            import traceback; o['r1_error'] = traceback.format_exc()[-500:]
        ept = (geo.get(sid) or {}).get('ept'); ept = ept.split(' (')[0] if ept else None; o['ept'] = ept
        if not r1only:
            if not ept: o['detector_why'] = 'no USGS EPT cloud for this gauge (c2 bedproxy geo.py found none; date is the WESM collection window)'
            else:
                try: o.update(detector(sid, rt1, ept))
                except Exception as e:
                    import traceback; o['detector_error'] = traceback.format_exc()[-800:]
        elif sid in out: o.update({k: v for k, v in out[sid].items() if k not in o})
        o['secs'] = round(time.time() - t0); out[sid] = o
        json.dump({'experiment': 'EXP-2026-103', 'made': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'sites': [out[x['site']] for x in rows if x['site'] in out]}, open(outp, 'w'), indent=1)
        log(f'job {i} done in {o["secs"]} s: D_usgs={o.get("D_usgs")} q_usgs={o.get("q_usgs")} q_nwm={o.get("q_nwm")} det_med={o.get("diff_median_m")} det_min={o.get("diff_min_m")} gaps={o.get("n_no_return")} bank={o.get("bank_offset_med_m")}'
            + (' ERROR' if o.get('r1_error') or o.get('detector_error') else ''))
    # csv (no per-station list)
    cols = ['site', 'state', 'r1_kind', 'r1_dates', 'q_nwm', 'q_usgs', 'n_days_q', 'n_days_gh', 'stage', 'stage_how', 'fit_n', 'fit_rmse', 'lidarLow', 'D_usgs', 'ept', 'half_width_m', 'gauge_off_stem_m',
            'n_stations', 'n_no_return', 'n_dem_missing', 'diff_median_m', 'diff_min_m', 'diff_p25_m', 'diff_p75_m', 'share_below_-0.30', 'bank_n', 'bank_offset_med_m', 'diff_median_bankcorr_m', 'diff_min_bankcorr_m',
            'density_all_per_m2', 'density_2_9_per_m2', 'n_class9_in_strip', 'detector_why', 'r1_error', 'detector_error']
    with open(os.path.join(H, 'dempos.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(cols)
        for x in rows:
            o = out.get(x['site'])
            if o: w.writerow([(o.get(c) if not isinstance(o.get(c), str) else o.get(c).replace('\n', ' | ')[:300]) for c in cols])
    log(f'dempos finished in {round(time.time() - t00)} s')
