# P10 step 2: what lies downstream of each of the 10 fast-loop DEV gauges, and does it line up with the G3 error?
# CPU only, no GPU. Per gauge, along the lidar-snapped main stem (+ = downstream of the gauge):
#   hump_m, sill_dist_m   highest point of the stem bed profile (lowest lidar within 3 m of the stem) above the gauge's lidar
#                         low (lowest lidar in the RT-3 gauge section), 5..1000 m below the gauge (or to the outlet)
#   min_width_m, width_ratio   narrowest G3 wetted width (max depth > 5 cm at the highest step flow) across the stem
#                         20..1000 m below, and its ratio to the wetted width at the gauge (+-10 m); the same for a lidar
#                         channel width (contiguous cells below the stem low + 1 m) in lidar_min_width_m, lidar_width_ratio
#   crossings_1km         road and rail ways (OSM, from the Overpass answers already cached by FloodSim's server for these
#                         builds; no new Overpass call) crossing the snapped stem 0..1000 m below the gauge, merged within 30 m
#   outlet_dist_m         stem distance from the gauge to the G3 project's outlet section (else to the domain edge)
#   slope_break           fall per m of the stem bed 0..300 m below / 300 m above..0 (straight-line fits)
#   g3_wse_excess_300m    G3 maximum water surface (= the highest step: steps run high to low) minus the stem bed low
#                         (lidar), median over 295..305 m below the gauge
# Inputs: C2 <id> G3 project and run (fast/results/20261209_035239/fast.json), RT-3 rt1.json, 3DEP 1 m (same request as
# src/ingest.js) over the run grid, ../stemsnap/stems.json where it has the site else the same snap (bedproxy/geo.py),
# ../bedproxy/geo.json (lidar low) and estcheck.json (deficit and grade).
#   py -3 -W ignore downstream.py   -> downstream.csv, downstream.json, downstream.png; log in SPARC Live
import json, os, sys, math, glob, time, datetime
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); BP = os.path.join(HERE, '..', 'bedproxy')
# reuse bedproxy/geo.py's helpers (imports, cached HTTP, NLDI stem, snap): its definitions only, not its main loop
src = open(os.path.join(BP, 'geo.py'), encoding='utf-8').read(); src = src[:src.index('# surveyed bed')]
G = {'__file__': os.path.join(BP, 'geo.py')}; exec(compile(src, 'geo.py', 'exec'), G)
cached, stem_lines, snap, Transformer, minimum_filter, distance_transform_edt = G['cached'], G['stem_lines'], G['snap'], G['Transformer'], G['minimum_filter'], G['distance_transform_edt']
from shapely.geometry import LineString, Polygon, Point
C = os.path.join(HERE, '.cache'); os.makedirs(C, exist_ok=True); P = G['P']; ROOT = G['ROOT']; DEP = G['DEP']
LOG = r'C:\Users\kylew\sparc-live\logs\Flood--c2-downstream.log'
def say(m):
    line = f"{datetime.datetime.utcnow():%Y-%m-%dT%H:%M:%SZ}  {m}"; print(line, flush=True); open(LOG, 'a', encoding='utf-8').write(line + '\n')
FAST = json.load(open(os.path.join(HERE, '..', 'fast', 'results', '20261209_035239', 'fast.json')))['sites']
STEMS = json.load(open(os.path.join(HERE, '..', 'stemsnap', 'stems.json'))); GEO = json.load(open(os.path.join(BP, '.cache', 'geo.json')))
EST = {o['site']: o for o in json.load(open(os.path.join(BP, 'estcheck.json')))['sites']}
NOTROAD = {'footway', 'cycleway', 'path', 'pedestrian', 'steps', 'bridleway', 'proposed', 'construction', 'corridor', 'platform', 'elevator', 'abandoned', 'razed'}
RAIL = {'rail', 'light_rail', 'narrow_gauge', 'subway', 'tram', 'preserved', 'disused', 'spur'}
def osm_ways():
    W = {}
    # every FloodSim worktree's server cache on this PC (read only): the RT-3 builds ran in other worktrees
    for f in glob.glob(os.path.join(os.path.dirname(ROOT), 'FloodSim*', '.cache', '*.json')):
        m = json.load(open(f))
        if 'overpass' not in m.get('url', ''): continue
        b = open(f[:-5], 'rb').read()
        if b[:1] != b'{': continue
        for e in json.loads(b).get('elements', []):
            t = e.get('tags', {}); g = e.get('geometry')
            if e.get('type') != 'way' or not g: continue
            hw, rw = t.get('highway'), t.get('railway')
            if (hw and hw not in NOTROAD) or (rw in RAIL): W[e['id']] = (hw or 'rail:' + rw, t.get('name', ''), [(p['lon'], p['lat']) for p in g])
    return W
WAYS = osm_ways()

def grid(run, name):
    h = dict(l.split() for l in open(os.path.join(run, 'grids', name + '.hdr')) if l.strip()); nx, ny = int(h['ncols']), int(h['nrows'])
    a = np.fromfile(os.path.join(run, 'grids', name + '.f32'), '<f4').reshape(ny, nx); a = np.where(a == float(h['nodata_value']), np.nan, a)
    return a, float(h['xllcorner']), float(h['yllcorner']), float(h['cellsize'])

def lidar(zone, x0, y1, nx, ny, key):
    f = os.path.join(C, f'lidar-{key}.npy')
    if os.path.exists(f): return np.load(f)
    z = np.full((ny, nx), np.nan, 'f4'); T = 1400
    for r0 in range(0, ny, T):
        for c0 in range(0, nx, T):
            w, h = min(T, nx - c0), min(T, ny - r0); bx0, by1 = x0 + c0, y1 - r0
            b = cached(f'{DEP}/exportImage', True, {'bbox': f'{bx0},{by1 - h},{bx0 + w},{by1}', 'bboxSR': 32600 + zone, 'imageSR': 32600 + zone, 'size': f'{w},{h}', 'format': 'bsq', 'pixelType': 'F32',
                                                     'noData': -9999, 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
            a = np.frombuffer(b[:w * h * 4], '<f4').reshape(h, w).copy(); a[a < -1000] = np.nan; z[r0:r0 + h, c0:c0 + w] = a
    np.save(f, z); return z

def run_one(s):
    sid = s['id']; d = os.path.join(P, f'C2 {sid} G3'); run = os.path.join(d, 'runs', s['G3run']); rt1 = json.load(open(os.path.join(P, f'RT-3 {sid} A', 'rt1.json'), encoding='utf-8'))
    summ = json.load(open(os.path.join(run, 'summary.json'), encoding='utf-8')); zone = rt1['zone']; tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True)
    assert summ['grid']['epsg'] == 32600 + zone, 'zone'
    wse, xll, yll, cs = grid(run, 'max_wse'); dep, *_ = grid(run, 'max_depth'); assert cs == 1.0
    ny, nx = wse.shape; x0, y1 = xll, yll + ny
    L = lidar(zone, x0, y1, nx, ny, f'{sid}-{int(x0)}-{int(y1)}-{nx}x{ny}')
    pix = lambda x, y: (x - x0, y1 - y); gx, gy = rt1['gaugeXY']; g = np.array(pix(gx, gy))
    if sid in STEMS:
        Q = np.array([pix(*tr.transform(a, b)) for a, b in STEMS[sid]]); dd = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; q = np.arange(0, dd[-1], 1.0)
        X, Y = np.interp(q, dd, Q[:, 0]), np.interp(q, dd, Q[:, 1]); stem_src = 'stemsnap/stems.json'
    else:
        Q = np.array([pix(*tr.transform(a, b)) for a, b in stem_lines(rt1['comid'])]); k = (Q[:, 0] > -50) & (Q[:, 0] < nx + 50) & (Q[:, 1] > -50) & (Q[:, 1] < ny + 50)
        X, Y = snap(L, Q[k]); stem_src = 'NLDI main stem snapped as stemsnap (geo.py snap)'
    inside = (X >= 0) & (Y >= 0) & (X < nx) & (Y < ny); X, Y = X[inside], Y[inside]
    lo = minimum_filter(np.where(np.isfinite(L), L, 1e9), 7); zp = lo[Y.astype(int), X.astype(int)].astype(float); zp[zp > 1e8] = np.nan
    ig = int(np.argmin(np.hypot(X - g[0], Y - g[1]))); ch = np.arange(len(X)) - ig
    # orientation: upstream -> downstream (bed falls with chainage)
    m = np.isfinite(zp)
    if np.polyfit(ch[m], zp[m], 1)[0] > 0: X, Y, zp = X[::-1], Y[::-1], zp[::-1]; ig = len(X) - 1 - ig; ch = np.arange(len(X)) - ig
    o = dict(site=sid, state=s['state'], g3_error_m=s['G3'], stem_src=stem_src, gauge_off_stem_m=round(float(np.hypot(X[ig] - g[0], Y[ig] - g[1])), 1), stem_m=[int(ch[0]), int(ch[-1])])
    lidLow = GEO[sid]['lidar_low_m']; o['lidar_low_m'] = lidLow
    # outlet: first stem point below the gauge within 3 m of the outlet section, else the end of the stem inside the grid/polygon
    an = json.load(open(os.path.join(d, 'analysis.geojson'))); outl = [f for f in an['features'] if 'outlet' in f['properties'].get('name', '')]
    poly = Polygon([pix(*tr.transform(a, b)) for a, b in summ['polygon']]); end = len(X) - 1
    for k in range(ig, len(X)):
        if not poly.contains(Point(X[k], Y[k])): end = k - 1; break
    o['outlet_how'] = 'domain edge'
    if outl:
        ln = LineString([pix(*tr.transform(a, b)) for a, b in outl[0]['geometry']['coordinates']])
        hit = next((k for k in range(ig, end + 1) if ln.distance(Point(X[k], Y[k])) <= 3), None)
        if hit is not None: end = hit; o['outlet_how'] = 'outlet section'
    o['outlet_dist_m'] = int(ch[end]); lim = min(1000, ch[end])
    # hump / sill
    sel = (ch >= 5) & (ch <= lim) & np.isfinite(zp); k = np.nonzero(sel)[0][np.argmax(zp[sel])]
    o['hump_m'] = round(float(zp[k] - lidLow), 2); o['sill_dist_m'] = int(ch[k])
    # adverse rise: the largest climb of the bed above the lowest bed between the gauge and that point (a riffle or sill crest)
    run_min = np.fmin.accumulate(np.where(sel, zp, np.inf)); rise = np.where(sel, zp - run_min, -np.inf); k2 = int(np.argmax(rise))
    zg = np.nanmin(zp[(ch >= -5) & (ch <= 5)]); o['stem_low_at_gauge_m'] = round(float(zg), 2); o['hump_stem_m'] = round(float(zp[k] - zg), 2)
    o['adverse_rise_m'] = round(float(rise[k2]), 2); o['adverse_rise_dist_m'] = int(ch[k2]); o['bed_low_1km_m'] = round(float(np.nanmin(zp[sel]) - lidLow), 2)
    # widths across the stem every 5 m
    def across(kk):
        a, b = max(kk - 10, 0), min(kk + 10, len(X) - 1); tx, ty = X[b] - X[a], Y[b] - Y[a]; l = math.hypot(tx, ty); u = np.arange(-300, 300.5, 1.0)
        qx, qy = X[kk] - u * ty / l, Y[kk] + u * tx / l; ok = (qx >= 0) & (qy >= 0) & (qx < nx) & (qy < ny); ii, jj = np.clip(qx.astype(int), 0, nx - 1), np.clip(qy.astype(int), 0, ny - 1)
        def run_(f):
            f = f & ok; c = next((c for c in np.argsort(np.abs(u)) if abs(u[c]) <= 3 and f[c]), None)
            if c is None: return 0.0
            a2 = c
            while a2 > 0 and f[a2 - 1]: a2 -= 1
            b2 = c
            while b2 + 1 < len(u) and f[b2 + 1]: b2 += 1
            return float(b2 - a2 + 1) if a2 > 0 and b2 < len(u) - 1 else np.nan  # touching +-300 m: not a width
        dv = dep[jj, ii]; lv = L[jj, ii]
        return run_(np.nan_to_num(dv) > 0.05), (run_(np.nan_to_num(lv, nan=1e9) < zp[kk] + 1.0) if np.isfinite(zp[kk]) else np.nan)
    ks = [kk for kk in range(len(X)) if -10 <= ch[kk] <= lim and ch[kk] % 5 == 0]; Wd = {int(ch[kk]): across(kk) for kk in ks}
    wg = np.nanmedian([Wd[c][0] for c in Wd if -10 <= c <= 10]); lg = np.nanmedian([Wd[c][1] for c in Wd if -10 <= c <= 10])
    dn = [c for c in Wd if 20 <= c <= lim - 20]
    wv = [(Wd[c][0], c) for c in dn if np.isfinite(Wd[c][0]) and Wd[c][0] > 0]; lv_ = [(Wd[c][1], c) for c in dn if np.isfinite(Wd[c][1]) and Wd[c][1] > 0]
    if wv: mw, mc = min(wv); o.update(min_width_m=mw, min_width_dist_m=mc, width_gauge_m=float(wg), width_ratio=round(mw / wg, 2) if wg > 0 else None)
    if lv_: mw, mc = min(lv_); o.update(lidar_min_width_m=mw, lidar_min_width_dist_m=mc, lidar_width_gauge_m=float(lg), lidar_width_ratio=round(mw / lg, 2) if lg > 0 else None)
    o['width_profile'] = {c: Wd[c] for c in sorted(Wd)}
    # crossings (OSM ways) 0..1000 m below the gauge
    seg = LineString(np.c_[X[ig:ig + int(lim) + 1], Y[ig:ig + int(lim) + 1]]); hits = []
    bx = seg.bounds
    for wid, (kind, name, pts) in WAYS.items():
        P_ = np.array([pix(*tr.transform(a, b)) for a, b in pts])
        if P_[:, 0].max() < bx[0] or P_[:, 0].min() > bx[2] or P_[:, 1].max() < bx[1] or P_[:, 1].min() > bx[3]: continue
        inter = seg.intersection(LineString(P_))
        if inter.is_empty: continue
        for p in getattr(inter, 'geoms', [inter]):
            c = p.centroid; hits.append((seg.project(c), kind, name))
    hits.sort(); merged = []
    for h in hits:
        if merged and h[0] - merged[-1][0] <= 30: continue
        merged.append(h)
    o['osm_ways_in_domain'] = int(sum(1 for kind, name, pts in WAYS.values() if any(0 <= pix(*tr.transform(a, b))[0] < nx and 0 <= pix(*tr.transform(a, b))[1] < ny for a, b in pts[::max(1, len(pts) // 4)])))
    o['crossings_1km'] = len(merged) if o['osm_ways_in_domain'] else None; o['crossings'] = [f"{n or k} s={int(sd)}" for sd, k, n in merged]
    scr = [x for x in json.load(open(os.path.join(ROOT, 'benchmarks', 'rating', 'nbi', 'dev-sites.json')))['sites'] if x['id'] == sid][0].get('osm', [])
    o['osm_screen_structures_1km'] = [f"{x['kind']} {x['name'] or x['what']} s={x['s']}" for x in scr if 0 < x['s'] <= 1000]
    sc = sorted(x['s'] for x in scr if 0 < x['s'] <= 1000 and x['what'] not in NOTROAD and x['kind'] in ('bridge', 'culvert')); o['screen_crossings_1km'] = sum(1 for i_, v in enumerate(sc) if i_ == 0 or v - sc[i_ - 1] > 30)
    # slope break
    def fall(a, b):
        mm = (ch >= a) & (ch <= b) & np.isfinite(zp); return (float(-np.polyfit(ch[mm], zp[mm], 1)[0]), int(ch[mm].min()), int(ch[mm].max())) if mm.sum() > 50 else (None, None, None)
    dn_, a1, b1 = fall(0, min(300, ch[end])); up_, a2, b2 = fall(-300, 0)
    o.update(slope_down=None if dn_ is None else round(dn_, 5), slope_up=None if up_ is None else round(up_, 5), slope_spans=[[a2, b2], [a1, b1]])
    o['slope_break'] = round(dn_ / up_, 2) if dn_ is not None and up_ not in (None, 0) else None
    # G3 water level at 300 m
    if ch[end] >= 305:
        kk = [k for k in range(len(X)) if 295 <= ch[k] <= 305]; mask = np.ones((ny, nx), bool)
        cx_, cy_ = int(np.mean(X[kk])), int(np.mean(Y[kk])); r = 40; sub = (slice(max(cy_ - r, 0), cy_ + r), slice(max(cx_ - r, 0), cx_ + r))
        mk = np.ones(wse[sub].shape, bool); oy, ox = sub[0].start, sub[1].start
        for k in kk: mk[int(Y[k]) - oy, int(X[k]) - ox] = False
        near = distance_transform_edt(mk) <= 5; w_ = wse[sub][near]; w_ = w_[np.isfinite(w_)]
        o['g3_wse_300m'] = round(float(np.median(w_)), 2) if len(w_) else None; o['lidar_ws_300m'] = round(float(np.nanmedian(zp[kk])), 2)
        o['g3_wse_excess_300m'] = round(o['g3_wse_300m'] - o['lidar_ws_300m'], 2) if o['g3_wse_300m'] is not None else None
    # bed deficit and grade
    e = EST[sid]
    if e['how'] == 'max': o['bed_deficit_m'] = e['deficitMax']; o['deficit_grade'] = 'measured all-flow' if e['maxFromAllFlows'] else 'measured low-flow'
    else: o['bed_deficit_m'] = e['deficitCorrected']; o['deficit_grade'] = 'estimated'
    o['highest_step_m3s'] = summ['inflow'][0]['series'][0][1] if summ.get('inflow') else None
    return o

if __name__ == '__main__':
    say(f'c2 downstream (P10 step 2): 10 DEV gauges, CPU only, pid {os.getpid()}'); out = []
    for i, s in enumerate(FAST, 1):
        t0 = time.time()
        try: o = run_one(s)
        except Exception as ex:
            import traceback; o = dict(site=s['id'], state=s['state'], g3_error_m=s['G3'], error=traceback.format_exc()[-500:])
        out.append(o); json.dump(out, open(os.path.join(HERE, 'downstream.json'), 'w'), indent=1, default=float)
        say(f"[{i}/10] {s['id']} {s['state']} done in {time.time() - t0:.0f} s " + str({k: o.get(k) for k in ('hump_m', 'sill_dist_m', 'adverse_rise_m', 'min_width_m', 'width_ratio', 'crossings_1km', 'outlet_dist_m', 'slope_break', 'g3_wse_excess_300m', 'error')}))
    say('ALL_DONE'); say('rc=0')
