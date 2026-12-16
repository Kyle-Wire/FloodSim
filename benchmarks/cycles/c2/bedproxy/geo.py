# P10 step 0, part 1: per DEV gauge, everything except the NWM flows (nwm.py). CPU only, open public data, cached in .cache/.
#   - RT-3 intermediate project of each of the 23 DEV gauges (bed3/dev.json): gauge, datum, section, COMID, Q2, area, slope
#   - USGS NLDI main-stem flowlines (1.5 km up and down), snapped to the lidar channel as ../stemsnap/snap.py does
#   - 3DEP 1 m bare earth (ImageServer exportImage, same request as src/ingest.js) around the gauge
#   - surveyed bed as ../bedsurvey/bedsurvey.py (HYDRoSWOT + USGS channel measurements, cached by BED-3)
#   - 3DEP work unit at the gauge (ImageServer catalog + WESM.csv) and, where USGS publishes it as EPT, the lidar points at
#     the gauge (GPS time -> flight day, local point density)
#   - NLCD 2021 (MRLC WMS) within 30 m of the snapped channel; FHWA NBI and the OSM screen (rating/nbi) for bridges
#   py -3 -W ignore geo.py [site ...]   -> .cache/geo.json (one record per gauge), .cache/<site>.npz (lidar window)
import json, os, sys, math, io, time, hashlib, datetime, statistics as st
import numpy as np, requests, pandas as pd
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, minimum_filter, gaussian_filter1d, uniform_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
HERE = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(HERE, '.cache'); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); FT = 0.3048; S = requests.Session(); S.headers['User-Agent'] = 'floodsim-bench'
SITES = json.load(open(os.path.join(ROOT, 'benchmarks', 'rating', 'bed3', 'dev.json')))['sites']
NLDI = 'https://api.water.usgs.gov/nldi/linked-data'; DEP = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
WIN = 700  # half-size of the lidar window (m) around the gauge

def cached(url, binary=False, params=None):
    key = hashlib.sha256((url + json.dumps(params, sort_keys=True)).encode()).hexdigest()[:24]; f = os.path.join(C, 'http', key)
    if os.path.exists(f): b = open(f, 'rb').read(); return b if binary else b.decode('utf-8', 'replace')
    os.makedirs(os.path.dirname(f), exist_ok=True); last = None
    for k in range(5):
        try:
            r = S.get(url, params=params, timeout=180)
            if r.status_code == 200 and r.content: open(f, 'wb').write(r.content); return r.content if binary else r.text
            last = f'HTTP {r.status_code}'
        except Exception as e: last = repr(e)
        time.sleep(5 * (k + 1))
    raise RuntimeError(f'{url}: {last}')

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
    # flowlines run downstream: chain end -> start
    start = {tuple(np.round(cs[0], 5)): i for i, cs in enumerate(uniq)}; ends = {tuple(np.round(cs[-1], 5)) for cs in uniq}
    heads = [i for i, cs in enumerate(uniq) if tuple(np.round(cs[0], 5)) not in ends]; best = []
    for h in heads:
        path, i = [], h
        while i is not None and len(path) < 500:
            path += uniq[i] if not path else uniq[i][1:]; i = start.get(tuple(np.round(uniq[i][-1], 5)))
        if len(path) > len(best): best = path
    return best

def lidar_window(zone, cx, cy):
    f = os.path.join(C, f'lidar-{zone}-{int(cx)}-{int(cy)}.npy')
    if os.path.exists(f): return np.load(f)
    n = 2 * WIN; x0, y1 = cx - WIN, cy + WIN; z = np.full((n, n), np.nan, 'f4'); T = 1400
    for r0 in range(0, n, T):
        for c0 in range(0, n, T):
            w, h = min(T, n - c0), min(T, n - r0); bx0, by1 = x0 + c0, y1 - r0
            b = cached(f'{DEP}/exportImage', True, {'bbox': f'{bx0},{by1 - h},{bx0 + w},{by1}', 'bboxSR': 32600 + zone, 'imageSR': 32600 + zone, 'size': f'{w},{h}', 'format': 'bsq', 'pixelType': 'F32',
                                                     'noData': -9999, 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
            a = np.frombuffer(b[:w * h * 4], '<f4').reshape(h, w).copy(); a[a < -1000] = np.nan; z[r0:r0 + h, c0:c0 + w] = a
    np.save(f, z); return z

def snap(L, pts):
    """cheapest path over the lidar within 80 m of the NHD stem (stemsnap/snap.py), pixel path upstream -> downstream"""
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

def planar(L, k=5, tol=0.003):
    """cells whose k x k neighbourhood fits a plane to within tol (RMS, m): the signature of a hydro-flattened surface"""
    ny, nx = L.shape; z = np.where(np.isfinite(L), L, np.nan); r = k // 2
    jj, ii = np.mgrid[-r:r + 1, -r:r + 1]; A = np.c_[np.ones(k * k), ii.ravel(), jj.ravel()]; Pm = np.eye(k * k) - A @ np.linalg.pinv(A)
    from numpy.lib.stride_tricks import sliding_window_view
    W = sliding_window_view(np.pad(z, r, constant_values=np.nan), (k, k)).reshape(ny, nx, k * k)
    res = np.sqrt(np.einsum('ijk,ijk->ij', W @ Pm.T, W @ Pm.T) / (k * k - 3)); return np.where(np.isfinite(res), res < tol, False)

# surveyed bed (bedsurvey.py, unchanged method)
hs = pd.read_csv(os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'hydroswot', 'SWOT_ADCP_Dataset.txt'), sep='\t', dtype={'site_no': str}, low_memory=False, encoding='latin1',
                 usecols=['site_no', 'q_meas_dt', 'q_va', 'stage_va', 'stream_wdth_va', 'xsec_area_va', 'mean_depth_va', 'max_depth_va'])
both = hs[(hs.max_depth_va > 0) & (hs.mean_depth_va > 0)]; KMM = float((both.max_depth_va / both.mean_depth_va).median())
chan = {}; api = os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'api')
for f in os.listdir(api):
    s = open(os.path.join(api, f), encoding='utf-8').read()
    if 'channel_width' not in s: continue
    try: j = json.loads(s)
    except Exception: continue
    for x in j.get('features', []):
        p = x.get('properties', {}); sid = (p.get('monitoring_location_id') or '').replace('USGS-', '')
        if p.get('channel_width') is not None: chan.setdefault(sid, {})[p.get('id') or x.get('id')] = p
def survey(sid, rt1):
    datum = rt1['datum']; rows = []
    for _, r in hs[hs.site_no == sid].iterrows():
        if not (r.stage_va > -50): continue
        md = r.mean_depth_va if r.mean_depth_va > 0 else (r.xsec_area_va / r.stream_wdth_va if r.stream_wdth_va > 0 and r.xsec_area_va > 0 else None)
        rows.append({'q': r.q_va * FT ** 3, 'stage': datum + r.stage_va * FT, 'W': r.stream_wdth_va * FT if r.stream_wdth_va > 0 else None, 'A': r.xsec_area_va * FT * FT if r.xsec_area_va > 0 else None,
                     'meanD': md * FT if md else None, 'maxD': r.max_depth_va * FT if r.max_depth_va > 0 else None})
    vis = {m.get('visit'): m for m in rt1.get('measurements', [])}
    for p in chan.get(sid, {}).values():
        m = vis.get(p.get('field_visit_id'))
        if not m or not (float(p.get('channel_area') or 0) > 0 and float(p.get('channel_width') or 0) > 0): continue
        W, A = float(p['channel_width']) * FT, float(p['channel_area']) * FT * FT; rows.append({'q': m['q'], 'stage': datum + m['gh'], 'W': W, 'A': A, 'meanD': A / W, 'maxD': None})
    for r in rows: r['bedMax'] = r['stage'] - r['maxD'] if r['maxD'] else None; r['bedEst'] = r['stage'] - KMM * r['meanD'] if r['meanD'] else None
    qs = sorted(r['q'] for r in rows if r['q'] and r['q'] > 0); q25 = qs[max(0, int(0.25 * (len(qs) - 1)))] if qs else None
    low = [r for r in rows if q25 is not None and r['q'] <= q25]; mx = [r for r in low if r['bedMax'] is not None]
    if len(mx) < 3: mx = [r for r in rows if r['bedMax'] is not None]
    est = [r for r in low if r['bedEst'] is not None]
    if mx: return st.median(r['bedMax'] for r in mx), len(mx), 'max depth (HYDRoSWOT)'
    if est: return st.median(r['bedEst'] for r in est), len(est), f'est: stage - {KMM:.2f} x mean depth'
    return None, 0, 'no usable measurement'

WESM = pd.read_csv(os.path.join(C, 'WESM.csv'), low_memory=False); WESM['end'] = pd.to_datetime(WESM.collect_end, errors='coerce'); WESM['start'] = pd.to_datetime(WESM.collect_start, errors='coerce')
RES = json.load(open(os.path.join(C, 'resources.geojson')))['features']; RESN = {f['properties']['name']: f for f in RES}
from shapely.geometry import shape, Point
def workunit(lon, lat):
    """the DEM the ImageServer serves at the point (catalog item with the best mosaic rank among the finest sources), its
    project in WESM, and the work unit of that project whose published point-cloud footprint holds the point"""
    j = json.loads(cached(f'{DEP}/query', params={'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects',
                                                  'outFields': 'Name,LowPS,Category,Best,StartDate,EndDate', 'returnGeometry': 'false', 'f': 'json'}))
    cat = [f['attributes'] for f in j['features'] if f['attributes']['Category'] == 1]
    if not cat: return [], None, 0, None
    lo = min(a['LowPS'] for a in cat); fin = [a for a in cat if a['LowPS'] <= lo * 1.01]
    # the served value at the gauge and 4 points 30 m away, against each candidate alone (lock raster): the one that matches is served
    tr = Transformer.from_crs(4326, 3857, always_xy=True); X0, Y0 = tr.transform(lon, lat)
    def ident(x, y, oid=None):
        p = {'geometry': json.dumps({'x': x, 'y': y, 'spatialReference': {'wkid': 3857}}), 'geometryType': 'esriGeometryPoint', 'returnGeometry': 'false', 'returnCatalogItems': 'false', 'f': 'json'}
        if oid: p['mosaicRule'] = json.dumps({'mosaicMethod': 'esriMosaicLockRaster', 'lockRasterIds': [oid]})
        v = json.loads(cached(f'{DEP}/identify', params=p)).get('value')
        try: return float(v)
        except Exception: return None
    pts = [(X0 + dx, Y0 + dy) for dx, dy in ((0, 0), (40, 0), (-40, 0), (0, 40), (0, -40))]; ref = [ident(x, y) for x, y in pts]
    oid = {a['Name']: a.get('OBJECTID') for a in fin}
    j2 = json.loads(cached(f'{DEP}/query', params={'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'OBJECTID,Name,LowPS,Category', 'returnGeometry': 'false', 'f': 'json'}))
    for f in j2['features']: oid[f['attributes']['Name']] = f['attributes']['OBJECTID']
    score = []
    for a in fin:
        v = [ident(x, y, oid[a['Name']]) for x, y in pts]; m = sum(1 for p, q in zip(ref, v) if p is not None and q is not None and abs(p - q) < 0.005); score.append((m, -a['Best'], a))
    top = max(score, key=lambda s: s[:2])[2]; matched = max(score, key=lambda s: s[:2])[0]
    w = WESM[(WESM.project == top['Name']) | (WESM.workunit == top['Name'])]; pt = Point(lon, lat); inside = []
    for _, r in w.iterrows():
        f = RESN.get(r.workunit)
        if f and shape(f['geometry']).contains(pt): inside.append(r)
    if not inside and len(w) > 1:  # work units not published as EPT: pick by the WESM footprint is not possible offline; try EPT names that contain the work unit's name
        for _, r in w.iterrows():
            for nm, f in RESN.items():
                if r.workunit in nm and shape(f['geometry']).contains(pt): inside.append(r); break
    if inside: r = sorted(inside, key=lambda r: r['end'])[-1].to_dict(); how = 'work unit point-cloud footprint holds the gauge'
    elif len(w) == 1: r = w.iloc[0].to_dict(); how = 'single work unit in the project'
    elif len(w): r = {'workunit': None, 'project': top['Name'], 'start': w.start.min(), 'end': w.end.max(), 'ql': '/'.join(sorted(set(w.ql.astype(str))))}; how = f'{len(w)} work units, none placed: project window'
    else: r = {'workunit': None, 'project': top['Name'], 'start': pd.to_datetime(str(top['StartDate'])), 'end': pd.to_datetime(str(top['EndDate'])), 'ql': None}; how = 'not in WESM: ImageServer catalog dates'
    return [a['Name'] for a in fin], r, len(w), f"{top['Name']} at {lo:.2f} m (served values match at {matched} of 5 points); {how}"
def ept_points(name, lon, lat, R=25.0):
    """points of the EPT cloud within R ground metres of (lon, lat): GPS times and local density"""
    f = RESN.get(name)
    if not f: return None
    base = f['properties']['url'].rsplit('/', 1)[0]; E = json.loads(cached(base + '/ept.json')); epsg = int(E['srs'].get('horizontal', 3857))
    x, y = Transformer.from_crs(4326, epsg, always_xy=True).transform(lon, lat); k = 1 / math.cos(math.radians(lat)) if epsg == 3857 else 1; r = R * k
    b = E['bounds']; import laspy; pts = []; t_type = None
    def visit(key, bx):
        nonlocal t_type
        if bx[0] > x + r or bx[3] < x - r or bx[1] > y + r or bx[4] < y - r: return
        d, X, Y, Z = map(int, key.split('-'))
        if hier.get(key, 0) == 0: return
        if hier[key] == -1: hier.update(json.loads(cached(f'{base}/ept-hierarchy/{key}.json')))
        if hier.get(key, 0) > 0:
            las = laspy.read(io.BytesIO(cached(f'{base}/ept-data/{key}.laz', True))); t_type = las.header.global_encoding.gps_time_type
            m = (las.x - x) ** 2 + (las.y - y) ** 2 <= r * r
            if m.any(): pts.append(np.asarray(las.gps_time)[m])
        hx, hy, hz = (bx[3] - bx[0]) / 2, (bx[4] - bx[1]) / 2, (bx[5] - bx[2]) / 2
        for a in (0, 1):
            for c in (0, 1):
                for e in (0, 1):
                    ck = f'{d + 1}-{2 * X + a}-{2 * Y + c}-{2 * Z + e}'
                    if ck in hier: visit(ck, [bx[0] + a * hx, bx[1] + c * hy, bx[2] + e * hz, bx[0] + (a + 1) * hx, bx[1] + (c + 1) * hy, bx[2] + (e + 1) * hz])
    hier = json.loads(cached(f'{base}/ept-hierarchy/0-0-0-0.json')); visit('0-0-0-0', b)
    t = np.concatenate(pts) if pts else np.array([]); return {'ept': f['properties']['name'], 'n': int(len(t)), 'density': len(t) / (math.pi * R * R), 't': t, 'adjusted': str(t_type)}

def gps_days(t, adjusted):
    # EPT nodes often carry global encoding 0 even when the times are adjusted standard GPS time; decide by size:
    # GPS week seconds are < 604800, adjusted standard time (GPS seconds - 1e9) is about 1e8-5e8 for 2013-2026
    if not len(t) or not (np.median(t) > 1e6 or 'STANDARD' in adjusted.upper()): return None
    d = pd.to_datetime(datetime.datetime(1980, 1, 6) + pd.to_timedelta(t + 1e9 - 18, unit='s')).normalize().value_counts(); return {str(k.date()): int(v) for k, v in d.items()}

NLCD = {11: (70, 107, 159), 12: (209, 222, 248), 21: (222, 197, 197), 22: (217, 146, 130), 23: (235, 0, 0), 24: (171, 0, 0), 31: (179, 172, 159), 41: (104, 171, 95), 42: (28, 95, 44), 43: (181, 197, 143),
        51: (175, 150, 60), 52: (204, 184, 121), 71: (223, 223, 194), 72: (209, 209, 130), 73: (163, 204, 81), 74: (130, 186, 158), 81: (220, 217, 57), 82: (171, 108, 40), 90: (184, 217, 235), 95: (108, 159, 184)}
def nlcd(zone, cx, cy, n=2 * WIN, px=2.0):
    from PIL import Image
    w = int(n / px); b = cached('https://www.mrlc.gov/geoserver/mrlc_display/wms', True, {'service': 'WMS', 'version': '1.1.1', 'request': 'GetMap', 'layers': 'NLCD_2021_Land_Cover_L48', 'styles': '',
        'srs': f'EPSG:{32600 + zone}', 'bbox': f'{cx - WIN},{cy - WIN},{cx + WIN},{cy + WIN}', 'width': w, 'height': w, 'format': 'image/png', 'transparent': 'true'})
    im = np.asarray(Image.open(io.BytesIO(b)).convert('RGBA')).astype(int); codes = np.array(list(NLCD)); cols = np.array(list(NLCD.values()))
    d = ((im[..., None, :3] - cols[None, None]) ** 2).sum(-1); c = codes[d.argmin(-1)]; c[im[..., 3] < 128] = 0; return c

NBI = 'https://geo.dot.gov/server/rest/services/Hosted/National_Bridge_Inventory/FeatureServer/0/query'
OSMSCREEN = {s['id']: s.get('osm', []) for s in json.load(open(os.path.join(ROOT, 'benchmarks', 'rating', 'nbi', 'dev-sites.json')))['sites']}
def bridges(lon, lat, zone, gx, gy):
    dl = 0.004; j = json.loads(cached(NBI, params={'where': '1=1', 'geometry': f'{lon - dl / math.cos(math.radians(lat))},{lat - dl},{lon + dl / math.cos(math.radians(lat))},{lat + dl}', 'geometryType': 'esriGeometryEnvelope',
                                                   'inSR': 4326, 'outSR': 4326, 'spatialRel': 'esriSpatialRelIntersects', 'outFields': '*', 'returnGeometry': 'true', 'f': 'json'}))
    tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); near = []
    for f in j.get('features', []):
        a = f['attributes']; su = a.get('service_un', a.get('service_under_042b', a.get('SERVICE_UND')))
        try: su = int(su)
        except Exception: su = None
        if su is None or not 5 <= su <= 9: continue
        x, y = tr.transform(f['geometry']['x'], f['geometry']['y']); d = math.hypot(x - gx, y - gy)
        if d <= 200: near.append(round(d))
    osm = [o for o in OSMSCREEN.get(SITE, []) if o['kind'] == 'bridge' and abs(o['s']) <= 200 and o['what'] not in ('footway', 'cycleway', 'path', 'proposed', 'pedestrian', 'steps', 'bridleway')]
    return near, osm, j.get('error')

out = json.load(open(os.path.join(C, 'geo.json'))) if os.path.exists(os.path.join(C, 'geo.json')) else {}
only = sys.argv[1:]
for i, s in enumerate(SITES, 1):
    SITE = s['id']
    if only and SITE not in only: continue
    t0 = time.time(); d = os.path.join(P, f'RT-3 {SITE} A'); rt1 = json.load(open(os.path.join(d, 'rt1.json'), encoding='utf-8')); zone = rt1['zone']; lon, lat = rt1['gauge']
    tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); gx, gy = rt1['gaugeXY']; cx, cy = round(gx), round(gy); x0, y1 = cx - WIN, cy + WIN; o = {'site': SITE, 'state': s['state'], 'errorRT3A': s['error']}
    try:
        L = lidar_window(zone, cx, cy); pix = lambda x, y: (x - x0, y1 - y)
        # stem
        st_ll = stem_lines(rt1['comid']); P_ = np.array([pix(*tr.transform(a, b)) for a, b in st_ll]); keep = (P_[:, 0] > -50) & (P_[:, 0] < 2 * WIN + 50) & (P_[:, 1] > -50) & (P_[:, 1] < 2 * WIN + 50)
        P_ = P_[keep]; X, Y = snap(L, P_); g = np.array(pix(gx, gy)); ig = int(np.argmin(np.hypot(X - g[0], Y - g[1]))); ch = np.arange(len(X)) - ig
        o['gaugeOffSnapped_m'] = round(float(np.hypot(X[ig] - g[0], Y[ig] - g[1])), 1); o['stem_m'] = [int(ch[0]), int(ch[-1])]
        # lidar low in the gauge section (reach.mjs: min lidar along rt1.sections.gauge, 0.5 m steps, nearest cell)
        (ax, ay), (bx, by) = [pix(*tr.transform(*p)) for p in rt1['sections']['gauge']]; n = int(math.hypot(bx - ax, by - ay) / 0.5) + 1
        sx, sy = np.linspace(ax, bx, n), np.linspace(ay, by, n); v = L[np.clip(sy.astype(int), 0, 2 * WIN - 1), np.clip(sx.astype(int), 0, 2 * WIN - 1)]; lidLow = float(np.nanmin(v))
        bed, nb, how = survey(SITE, rt1); o.update(lidar_low_m=round(lidLow, 2), surveyed_bed_m=None if bed is None else round(bed, 2), surveyed_deficit_m=None if bed is None else round(lidLow - bed, 2), n_survey=nb, survey_how=how)
        # profile along the snapped stem: lowest lidar within 3 m
        lo = minimum_filter(np.where(np.isfinite(L), L, 1e9), 7); zp = lo[np.clip(Y.astype(int), 0, 2 * WIN - 1), np.clip(X.astype(int), 0, 2 * WIN - 1)]; zp[zp > 1e8] = np.nan
        m = (np.abs(ch) <= 500) & np.isfinite(zp); o['lidar_ws_slope'] = round(float(-np.polyfit(ch[m], zp[m], 1)[0]), 5) if m.sum() > 50 else None; o['slope_span_m'] = [int(ch[m].min()), int(ch[m].max())] if m.any() else None
        # hydro-flattened surface: planar 5 x 5 neighbourhoods, within 1 m of the channel low, connected to the snapped stem
        pl = planar(L); onstem = pl[np.clip(Y.round().astype(int), 0, 2 * WIN - 1), np.clip(X.round().astype(int), 0, 2 * WIN - 1)]
        # flat reach: contiguous run of stem points on planar cells through the gauge station (gaps <= 5 m bridged)
        good = onstem.copy(); idx = np.nonzero(good)[0]
        for a_, b_ in zip(idx[:-1], idx[1:]):
            if 1 < b_ - a_ <= 6: good[a_:b_] = True
        k0 = next((k for k in range(0, 11) for kk in (ig - k, ig + k) if 0 <= kk < len(good) and good[kk]), None)
        if k0 is None: o['flat_reach_len_m'] = 0; o['lidar_flat_width_m'] = 0; o['flat_at_gauge'] = False
        else:
            kk = ig - k0 if ig - k0 >= 0 and good[ig - k0] else ig + k0; a_ = kk
            while a_ > 0 and good[a_ - 1]: a_ -= 1
            b_ = kk
            while b_ + 1 < len(good) and good[b_ + 1]: b_ += 1
            o['flat_reach_len_m'] = int(b_ - a_ + 1); o['flat_at_gauge'] = k0 == 0; o['flat_reach_m'] = [int(ch[a_]), int(ch[b_])]
            # width: across the stem at the gauge station, the contiguous planar run (0.5 m steps) through the stem point
            tx, ty = X[min(kk + 5, len(X) - 1)] - X[max(kk - 5, 0)], Y[min(kk + 5, len(X) - 1)] - Y[max(kk - 5, 0)]; l = math.hypot(tx, ty); nxv, nyv = -ty / l, tx / l; u = np.arange(-80, 80.5, 0.5)
            qx, qy = X[kk] + u * nxv, Y[kk] + u * nyv; ok = (qx >= 0) & (qy >= 0) & (qx < 2 * WIN) & (qy < 2 * WIN); f_ = np.zeros(len(u), bool); f_[ok] = pl[qy[ok].astype(int), qx[ok].astype(int)]
            c0 = int(np.argmin(np.abs(u))); c0 = next((c for c in sorted(range(len(u)), key=lambda c: abs(u[c])) if f_[c] and abs(u[c]) <= 3), None)
            if c0 is None: o['lidar_flat_width_m'] = 0
            else:
                a2 = c0
                while a2 > 0 and f_[a2 - 1]: a2 -= 1
                b2 = c0
                while b2 + 1 < len(u) and f_[b2 + 1]: b2 += 1
                o['lidar_flat_width_m'] = round((b2 - a2 + 1) * 0.5, 1)
        o['planar_share_100m'] = round(float(onstem[np.abs(ch) <= 100].mean()), 2)
        # land cover within 30 m of the snapped stem, +-500 m of the gauge (open water left out: it is the channel)
        try:
            lc = nlcd(zone, cx, cy); px = 2 * WIN / lc.shape[0]; mask = np.ones(lc.shape, bool); sel = np.abs(ch) <= 500
            mask[np.clip((Y[sel] / px).astype(int), 0, lc.shape[0] - 1), np.clip((X[sel] / px).astype(int), 0, lc.shape[1] - 1)] = False; near = distance_transform_edt(mask) * px <= 30
            vals = lc[near & (lc != 11) & (lc != 0)]; cnt = pd.Series(vals).value_counts(normalize=True)
            o['bank_landcover'] = int(cnt.index[0]) if len(cnt) else None; o['bank_landcover_share'] = round(float(cnt.iloc[0]), 2) if len(cnt) else None; o['bank_open_water_share'] = round(float((lc[near] == 11).mean()), 2)
        except Exception as e: o['bank_landcover'] = None; o['bank_landcover_why'] = repr(e)[:200]
        # bridges
        try:
            nb_, osm, err = bridges(lon, lat, zone, gx, gy); o['bridge_within_200m'] = int(bool(nb_ or osm)); o['bridge_nbi_m'] = nb_; o['bridge_osm'] = [f"{x['name'] or x['what']} s={x['s']}" for x in osm]
            if err: o['bridge_nbi_error'] = str(err)[:200]
        except Exception as e: o['bridge_within_200m'] = None; o['bridge_why'] = repr(e)[:200]
        # lidar work unit and points
        names, wu, nwu, how = workunit(lon, lat); o['dem_sources_1m'] = names; o['dem_served'] = how
        if wu:
            o.update(lidar_workunit=wu['workunit'], lidar_project=wu['project'], lidar_window=f"{wu['start'].date()}..{wu['end'].date()}", lidar_year=int(wu['end'].year), lidar_ql=wu['ql'], workunits_in_project=nwu)
            try:
                E = (wu['workunit'] and ept_points(wu['workunit'], lon, lat)) or ept_points(wu['project'], lon, lat)
                if E:
                    days = gps_days(E['t'], E['adjusted']); o.update(ept=E['ept'], ept_points_25m=E['n'], lidar_pts_per_m2=round(E['density'], 1), gps_time=E['adjusted'], flight_days=days)
                    if days: o['lidar_date'] = max(days, key=days.get)
                else:
                    # fallback: any published EPT cloud whose footprint holds the gauge, accepted only if most of its points at the gauge
                    # were flown inside this work unit's WESM collection window (so it is the same flight, published under another name)
                    o['ept'] = None; pt = Point(lon, lat); tried = []
                    for nm, f in RESN.items():
                        if not shape(f['geometry']).contains(pt): continue
                        E = ept_points(nm, lon, lat); days = gps_days(E['t'], E['adjusted']) if E else None; tried.append(nm)
                        if not days: continue
                        inwin = sum(v for k_, v in days.items() if wu['start'] - pd.Timedelta(days=3) <= pd.Timestamp(k_) <= wu['end'] + pd.Timedelta(days=3))
                        if inwin >= 0.8 * sum(days.values()):
                            o.update(ept=nm + ' (name differs; dates inside the work-unit window)', ept_points_25m=E['n'], lidar_pts_per_m2=round(E['density'], 1), gps_time=E['adjusted'], flight_days=days); o['lidar_date'] = max(days, key=days.get); break
                    o['ept_tried'] = tried
            except Exception as e: o['ept_why'] = repr(e)[:300]
        o['secs'] = round(time.time() - t0)
    except Exception as e:
        import traceback; o['error'] = traceback.format_exc()[-600:]
    out[SITE] = o; json.dump(out, open(os.path.join(C, 'geo.json'), 'w'), indent=1, default=str)
    print(f"[{i}/23] {SITE} {s['state']}", {k: v for k, v in o.items() if k not in ('dem_sources_1m', 'flight_days')}, flush=True)
