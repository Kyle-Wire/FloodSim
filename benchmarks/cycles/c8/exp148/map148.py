# FloodSim/EXP-2026-148 cross-check map layers (CPU, DEV). One GeoJSON per site (WGS84 lon/lat), lines simplified to ~5 m,
# every feature with properties {layer, label, source, kind: model | observed | mapped}, and a summary.json per site.
#   python map148.py <grid dir (grid148.mjs)> <exp148 out dir (ana148.py)> <osm dir> <map out dir> <commit>
# Layers: gauge, area, outlet, inflow, channel_n, structures, concerns, wse_profile (see README).
import sys, os, json, math
import numpy as np, osmium
from shapely.geometry import LineString, Polygon, Point, mapping
from shapely.ops import transform as stransform
from pyproj import Transformer
GD, A_OUT, OSMD, OUT, COMMIT = sys.argv[1:6]; os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE)
src = open(os.path.join(C8, 'exp147', 'ana147.py'), encoding='utf-8').read()
_keep = (GD, OUT, COMMIT)
exec(src[:src.index("GD, OUT, COMMIT = sys.argv[1], sys.argv[2], sys.argv[3]")])
exec(src[src.index("HERE = os.path.dirname"):src.index("res = {'experiment'")].replace("HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE); ", ""))
GD, OUT, COMMIT = _keep; HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE)
OSMF = {'01467048': ['pennsylvania'], '01480015': ['delaware', 'pennsylvania'], '01408029': ['new-jersey'], '01410784': ['new-jersey']}
E147 = {s['site']: s for s in json.load(open(os.path.join(C8, 'exp147', 'out', 'exp147.json'), encoding='utf-8'))['sites']}
A148 = json.load(open(os.path.join(A_OUT, 'exp148.json'), encoding='utf-8'))
NLCD = {11: 'open water', 21: 'developed, open space', 22: 'developed, low', 23: 'developed, medium', 24: 'developed, high', 31: 'barren', 41: 'deciduous forest', 42: 'evergreen forest',
        43: 'mixed forest', 52: 'shrub', 71: 'grassland', 81: 'pasture', 82: 'crops', 90: 'woody wetlands', 95: 'emergent herbaceous wetlands'}
TO_LL = Transformer.from_crs(32618, 4326, always_xy=True); TO_XY = Transformer.from_crs(4326, 32618, always_xy=True)
ll = lambda geom: stransform(lambda x, y, z=None: TO_LL.transform(x, y), geom)
def feat(geom_utm, layer, label, source, kind, simplify=5.0, **props):
    g = geom_utm.simplify(simplify, preserve_topology=True) if simplify and geom_utm.geom_type != 'Point' else geom_utm
    m = mapping(ll(g)); rnd = lambda c: [round(c[0], 6), round(c[1], 6)] if isinstance(c[0], float) else [rnd(x) for x in c]
    m = {'type': m['type'], 'coordinates': rnd(list(m['coordinates'])) if m['type'] != 'Point' else [round(m['coordinates'][0], 6), round(m['coordinates'][1], 6)]}
    if m['type'] == 'Polygon': m['coordinates'] = [rnd([list(p) for p in r]) for r in mapping(ll(g))['coordinates']]
    return {'type': 'Feature', 'geometry': m, 'properties': dict(layer=layer, label=label, source=source, kind=kind, **props)}
def runs_of(cells_xy, gap):
    """split ordered points into lines where the gap between neighbours is > gap m (order by PCA)"""
    P = np.array(cells_xy, float)
    if len(P) < 2: return []
    c = P - P.mean(0); _, V = np.linalg.eigh(np.cov(c.T)); o = np.argsort(c @ V[:, -1]); P = P[o]; out, cur = [], [P[0]]
    for a, b in zip(P[:-1], P[1:]):
        if math.hypot(*(b - a)) > gap: out.append(cur); cur = []
        cur.append(b)
    out.append(cur); return [LineString(r) if len(r) > 1 else Point(r[0]).buffer(1).exterior for r in out]

def osm_read(files, bbox_ll):
    w, s, e, n = bbox_ll; ways, nodes = [], []
    for name in files:
        fp = osmium.FileProcessor(os.path.join(OSMD, f'{name}-latest.osm.pbf')).with_locations().with_filter(osmium.filter.KeyFilter('waterway', 'bridge', 'tunnel'))
        for o in fp:
            if o.is_node():
                if o.tags.get('waterway') in ('dam', 'weir', 'waterfall', 'lock_gate') and w <= o.location.lon <= e and s <= o.location.lat <= n: nodes.append((o.id, o.location.lon, o.location.lat, dict(o.tags)))
                continue
            if not o.is_way(): continue
            pts = [(nd.lon, nd.lat) for nd in o.nodes if nd.location.valid() and w <= nd.lon <= e and s <= nd.lat <= n]
            if len(pts) >= 1: ways.append((o.id, pts, {k: v for k, v in o.tags}))
    seen, uw = set(), []
    for x in ways:
        if x[0] not in seen: seen.add(x[0]); uw.append(x)
    return uw, nodes

summary_all = {}
for s in SITES:
    site = s['site']; tag = ''.join(c if c.isalnum() or c == '_' else '_' for c in s['project']); P_ = os.path.join(PRJ, s['project'])
    g = json.load(open(os.path.join(GD, f'grid-{tag}.json'), encoding='utf-8')); nx, ny, d, f = g['nx'], g['ny'], g['cellM'], g['fine']; ex = json.load(open(os.path.join(GD, f'extra-{tag}.json'), encoding='utf-8'))
    z = np.fromfile(os.path.join(GD, f'grid-{tag}.z.bin'), '<f4').reshape(ny, nx); n = np.fromfile(os.path.join(GD, f'grid-{tag}.n.bin'), '<f4').reshape(ny, nx); m = np.fromfile(os.path.join(GD, f'grid-{tag}.mask.bin'), 'u1').reshape(ny, nx)
    cls = np.fromfile(os.path.join(GD, f'cls-{tag}.bin'), 'u1').reshape(ex['clsNy'], ex['clsNx'])
    pj_ = json.load(open(os.path.join(P_, 'project.json'), encoding='utf-8')); st = json.loads(pj_['inputs']['steadyTest']); rt1 = json.load(open(os.path.join(P_, 'rt1.json'), encoding='utf-8'))
    F = []; src_run = f"FloodSim run {s['run']} ({s['run_id']}), commit {COMMIT}"
    cell_xy = lambda i, j: (f['x0'] + (i + 0.5) * d, f['y1'] - (j + 0.5) * d)
    # 1 gauge
    gl = rt1['gauge']; F.append(feat(Point(*TO_XY.transform(*gl)), 'gauge', f"USGS {site} {rt1['name']}", 'USGS NWIS site location (rt1.json)', 'observed', e_median_m=s['e_med']))
    # 2 area + box
    poly = Polygon([TO_XY.transform(*p) for p in pj_['poly']]); F.append(feat(poly, 'area', 'model area (walls outside)', f'project.json poly; {src_run}', 'model'))
    bw, bs, be, bn = pj_['area']; F.append(feat(Polygon([TO_XY.transform(*p) for p in [(bw, bs), (be, bs), (be, bn), (bw, bn)]]).exterior, 'area', 'model box', 'project.json area', 'model', simplify=0))
    # 3 outlet (+ held edge)
    oc = targets(g); how = 'outlet stage cells' if (g.get('outlet') and g['outlet'].get('cells')) else 'outlet section line (warm-up has no outlet cells)'
    for L in runs_of([cell_xy(k % nx, k // nx) for k in oc], 3 * d): F.append(feat(L, 'outlet', f"outlet: {how}, side {(g.get('outlet') or {}).get('side') or pj_['inputs'].get('outSide', '?')}", src_run, 'model', outStage_m=pj_['inputs'].get('outStage')))
    hs = pj_['inputs'].get('heldSide')
    if hs:
        J, I = np.nonzero(m); sel = {'east': I >= I.max() - 1, 'west': I <= I.min() + 1, 'north': J <= J.min() + 1, 'south': J >= J.max() - 1}[hs]
        for L in runs_of([cell_xy(i, j) for i, j in zip(I[sel], J[sel])], 3 * d): F.append(feat(L, 'outlet', f'held edge ({hs}): mask cells on that side of the box (derived)', src_run, 'model'))
    # 4 inflow
    F.append(feat(Point(*TO_XY.transform(*st['inflow'])), 'inflow', f"main inflow, steps {[x[0] for x in st['steps']]} m3/s", 'project.json steadyTest.inflow', 'model'))
    if st.get('inflow2'): F.append(feat(Point(*TO_XY.transform(*st['inflow2']['at'])), 'inflow', f"second inflow, scale {st['inflow2']['scale']} of the main flow", 'project.json steadyTest.inflow2', 'model'))
    # OSM in the box
    ways, nodes = osm_read(OSMF[site], (bw - 0.002, bs - 0.002, be + 0.002, bn + 0.002)); polyb = poly.buffer(20)
    streams = [(i_, LineString([TO_XY.transform(*p) for p in pts]), t) for i_, pts, t in ways if t.get('waterway') in ('river', 'stream', 'canal', 'ditch', 'drain') and len(pts) > 1]
    # 5 channel_n along the modelled streams (OSM lines inside the area; the build snaps them to the thalweg)
    nseg = 0
    for wid, Ls, t in streams:
        Li = Ls.intersection(poly)
        for part in getattr(Li, 'geoms', [Li]):
            if part.is_empty or part.geom_type != 'LineString' or part.length < 20: continue
            for a0 in np.arange(0, part.length, 50.0):
                xs_ = list(np.arange(a0, min(a0 + 50, part.length), 2.0)) + [min(a0 + 50, part.length)]
                if len(xs_) < 2 or xs_[-1] - xs_[0] < 10: continue
                seg = LineString([part.interpolate(x) for x in xs_])
                if seg.length < 10: continue
                ns_, cs_ = [], []
                for x, y in seg.coords:   # channel cell = lowest masked 2 m cell within 6 m of the mapped line
                    i0, j0 = int((x - f['x0']) / d), int((f['y1'] - y) / d); best = None
                    for jj in range(j0 - 3, j0 + 4):
                        for ii in range(i0 - 3, i0 + 4):
                            if 0 <= ii < nx and 0 <= jj < ny and m[jj, ii] and (best is None or z[jj, ii] < z[best[1], best[0]]): best = (ii, jj)
                    if best: ns_.append(round(float(n[best[1], best[0]]), 4)); cs_.append(int(cls[min(best[1] * d + d // 2, cls.shape[0] - 1), min(best[0] * d + d // 2, cls.shape[1] - 1)]))
                if not ns_: continue
                vals, cnt = np.unique(ns_, return_counts=True); nm = float(vals[np.argmax(cnt)]); cv, cc = np.unique(cs_, return_counts=True); cm = int(cv[np.argmax(cc)])
                F.append(feat(seg, 'channel_n', f"{t.get('name') or t.get('waterway')}: n {nm}", f'OSM way {wid} (ODbL) located on the model; n and NLCD from {src_run}', 'model', simplify=5.0,
                              n=nm, nlcdClass=f'{cm} {NLCD.get(cm, "?")}', forest_like=bool(nm >= 0.07), stream=t.get('name'), waterway=t.get('waterway'))); nseg += 1
    # 6 structures
    sl = [L for _, L, _ in streams]
    for wid, pts, t in ways:
        isb, isc = t.get('bridge') not in (None, 'no'), t.get('tunnel') == 'culvert' or t.get('culvert') == 'yes'
        isd = t.get('waterway') in ('dam', 'weir', 'waterfall', 'lock_gate')
        if not (isb or isc or isd) or len(pts) < 1: continue
        G = LineString([TO_XY.transform(*p) for p in pts]) if len(pts) > 1 else Point(*TO_XY.transform(*pts[0]))
        if not G.intersects(polyb): continue
        if isb and not any(G.distance(L) <= 15 for L in sl): continue   # bridges over water only
        what = 'dam/weir' if isd else ('culvert' if isc else 'bridge')
        F.append(feat(G, 'structures', f"OSM {what}: {t.get('name') or t.get('highway') or t.get('railway') or t.get('waterway')}", f'OSM way {wid} (ODbL)', 'mapped', simplify=2.0, structure=what, tags={k: t[k] for k in ('bridge', 'tunnel', 'waterway', 'highway', 'railway', 'name', 'layer') if k in t}))
    for nid, lo, la, t in nodes:
        Pn = Point(*TO_XY.transform(lo, la))
        if Pn.within(polyb): F.append(feat(Pn, 'structures', f"OSM {t.get('waterway')}: {t.get('name', '')}", f'OSM node {nid} (ODbL)', 'mapped', structure=t.get('waterway')))
    cx = ex.get('crossings') or {}; fx = ex['fine']
    for kind_ in ('closed', 'rises', 'culverts'):
        for c_ in cx.get(kind_) or []:
            Pc = Point(fx['x0'] + (c_['i'] + 0.5) * fx['dx'], fx['y1'] - (c_['j'] + 0.5) * fx['dx'])
            F.append(feat(Pc, 'structures', f"build {kind_[:-1] if kind_ != 'rises' else 'rise'}: {c_.get('name')} (pond {c_.get('pond', 0):.1f} m)", f'build stream-crossing list (src/crossings.js); {src_run}', 'model',
                          structure=f'build-{kind_}', pond_m=round(float(c_.get('pond') or 0), 2), crest_m=round(float(c_.get('crest') or 0), 2), road=c_.get('road'), culvert=c_.get('culvert')))
    # 7 concerns + 8 wse_profile along the EXP-147 path
    run = os.path.join(P_, 'runs', s['run']); wse, _ = grid1m(run, 'max_wse'); dep, _ = grid1m(run, 'max_depth')
    I2 = np.arange(nx) * d + d // 2; J2 = np.arange(ny) * d + d // 2; W2 = wse[np.ix_(J2, I2)]; D2 = dep[np.ix_(J2, I2)]
    gx, gy = rt1['gaugeXY']; Pth = channel_path(g, z, m, D2, gx, gy)
    if Pth is not None:
        sL, px, py, pj, pi = Pth
        for fl in E147[site]['profile'].get('flat_reaches', []):
            q_ = (sL >= fl['from_m']) & (sL <= fl['to_m'])
            if q_.sum() < 2: continue
            hb = fl.get('bed_hump_below')
            what = [w_ for w_ in fl['what'] if not w_.startswith('raised bed')]
            F.append(feat(LineString(list(zip(px[q_], py[q_]))), 'concerns', f"flat water surface {fl['from_m']}-{fl['to_m']} m below the gauge ({', '.join(what) or 'nothing found'})", f'EXP-147 (ii) on {src_run}', 'model',
                          concern='flat_ws', length_m=fl['to_m'] - fl['from_m'], ws_slope=fl['ws_slope'], bed_slope=fl['bed_slope'], what=what,
                          caveat='along the least-cost wet path at the highest step; at Red Clay the path leaves the channel near 1.2 km (see raised_strip)'))
            if hb:
                q2 = (sL >= hb['at_m'] - 20) & (sL <= hb['at_m'] + 70)
                F.append(feat(LineString(list(zip(px[q2], py[q2]))).buffer(6), 'concerns', f"EXP-147 'raised strip' +{hb['rise_m']} m: the path crossed a flooded bend (bank between two channel arms), not a crossing (EXP-148)",
                              f'EXP-147 (ii) / EXP-148 (B) on {src_run}', 'model', concern='raised_strip_path_artifact', rise_above_channel_m=hb['rise_m'], top_m=hb['top_m'], wse_there_m=hb['wse_there_m'],
                              osm='no bridge, dam, weir or culvert within 200 m; OSM Red Clay Creek line 28 m away', build_crossing_list='not listed'))
        for k in np.searchsorted(sL, np.arange(0, sL[-1], 100.0)):
            F.append(feat(Point(px[k], py[k]), 'wse_profile', f"{sL[k]:.0f} m: max WSE {W2[pj[k], pi[k]]:.2f} m, ground {z[pj[k], pi[k]]:.2f} m", f'{src_run} (max_wse = highest step)', 'model',
                          distance_m=round(float(sL[k]), 1), max_wse_m=round(float(W2[pj[k], pi[k]]), 3), ground_m=round(float(z[pj[k], pi[k]]), 3), depth_m=round(float(D2[pj[k], pi[k]]), 3)))
    for c_ in (cx.get('closed') or []) + (cx.get('rises') or []):
        if (c_.get('pond') or 0) > 0.3:
            F.append(feat(Point(fx['x0'] + (c_['i'] + 0.5) * fx['dx'], fx['y1'] - (c_['j'] + 0.5) * fx['dx']).buffer(15), 'concerns', f"ponding {c_['pond']:.1f} m behind a rise on {c_.get('name')} (build list)",
                          f'build stream-crossing list; {src_run}', 'model', concern='ponding_behind_feature', pond_m=round(float(c_['pond']), 2), road=c_.get('road')))
    fc = {'type': 'FeatureCollection', 'name': f'{site} cross-check (DEV)', 'properties': {'site': site, 'run': s['run'], 'run_id': s['run_id'], 'commit': COMMIT, 'crs': 'WGS84 lon/lat',
          'osm': 'OSM data (c) OpenStreetMap contributors, ODbL (Geofabrik extracts on THE-COW, ' + ', '.join(OSMF[site]) + ')', 'map_run_id': os.environ.get('SPARC_RUN_ID')}, 'features': F}
    json.dump(fc, open(os.path.join(OUT, f'{site}.geojson'), 'w', encoding='utf-8'), separators=(',', ':'))
    a = next(x for x in A148['A'] if x['site'] == site)
    sm = {'site': site, 'name': s['name'], 'project': s['project'], 'run': s['run'], 'run_id': s['run_id'], 'commit': COMMIT, 'e_median_m': s['e_med'], 'e_source': 'verifier residuals (exp144 / exp139)',
          'gauge_section_channel': {'W_bf_m': a['W_bf_m'], 'n_median': a['channel_n_median'], 'class_n': a['channel_cells_class_n']},
          'steps': [{k: x[k] for k in ('q_m3s', 'model_level_m', 'observed_level_m', 'e_step_m')} | {'drop_at_n0.035_m': x['n0.035']['drop_m'], 'drop_at_n0.045_m': x['n0.045']['drop_m']} for x in a['steps']],
          'layers': {k: sum(1 for q in F if q['properties']['layer'] == k) for k in ('gauge', 'area', 'outlet', 'inflow', 'channel_n', 'structures', 'concerns', 'wse_profile')}}
    json.dump(sm, open(os.path.join(OUT, f'{site}-summary.json'), 'w', encoding='utf-8'), indent=1)
    print(site, sm['layers'], f"{os.path.getsize(os.path.join(OUT, f'{site}.geojson')) / 1e3:.0f} kB", flush=True)
print('ALL_DONE')
