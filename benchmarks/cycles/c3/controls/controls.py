"""EXP-2026-105 (T1, CPU, DEV only): mapped controls along the snapped stem, 50 m upstream to 200 m downstream of the gauge.
Data only; the river thread scores it (experiments/proposed/EXP-2026-105-controls.md). Gauge stage, measurements and errors
are not inputs: the rt1 file gives only the gauge point, UTM zone and COMID (for the stem).

Sources, each recorded per gauge with ok / failed:
  osm   OpenStreetMap: waterway=weir|dam|lock_gate|waterfall, man_made=weir (nodes and ways within 15 m of the stem);
        crossings: highway/railway ways that cross the stem (bridge=* / layer>0 -> bridge, else road crossing, no bridge tag),
        waterway ways with tunnel=culvert within 15 m, ford=yes. Read from the local Geofabrik extract when the state's file is
        in FLOODSIM_OSM_DIR, else from the OSM API map call (api.openstreetmap.org, one small box per gauge). Not Overpass.
  usgs  Water Data API monitoring-locations record: every text field scanned for flume, weir, control, dam, sill, riffle, bedrock
  nid   National Inventory of Dams (USACE), public feature service: dams within 200 m of the stem window
  nbi   FHWA National Bridge Inventory (as the c2 crossing screen): waterway structures within 30 m of the stem window,
        kind from item 43B (19 = culvert, else bridge)
  py -3 -W ignore controls.py [site ...]  -> controls.json, controls.csv
"""
import json, os, sys, math, time, csv, re, datetime as dt, xml.etree.ElementTree as ET
import numpy as np
from pyproj import Transformer
from shapely.geometry import LineString, Point
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', 'dempos'))
import dempos as D  # stem_lines, lidar_window, snap (c2 geo.py, unchanged), cached()
D.LOG = os.environ.get('SPARC_LOG', os.path.join(os.path.expanduser('~'), 'sparc-live', 'logs', 'Flood--river-exp105.log'))
ROOT = D.ROOT; C2 = D.C2; RT = D.RT; WIN = D.WIN; UP, DOWN, OSMTOL, NBITOL, NIDTOL = -50, 200, 15.0, 30.0, 200.0
OSMDIR = os.environ.get('FLOODSIM_OSM_DIR', 'C:/Users/kylew/sparc-data/osm')
WORDS = ['flume', 'weir', 'control', 'dam', 'sill', 'riffle', 'bedrock']
NIDURL = 'https://services2.arcgis.com/FiaPA4ga0iQKduv3/arcgis/rest/services/NID_v1/FeatureServer/0/query'
NBIURL = 'https://geo.dot.gov/server/rest/services/Hosted/National_Bridge_Inventory/FeatureServer/0/query'
OSMAPI = 'https://api.openstreetmap.org/api/0.6/map'

def stem(rt1):
    zone = rt1['zone']; gx, gy = rt1['gaugeXY']; cx, cy = round(gx), round(gy); x0, y1 = cx - WIN, cy + WIN
    tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); pix = lambda x, y: (x - x0, y1 - y)
    L = D.lidar_window(zone, cx, cy); P_ = np.array([pix(*tr.transform(a, b)) for a, b in D.stem_lines(rt1['comid'])])
    keep = (P_[:, 0] > -50) & (P_[:, 0] < 2 * WIN + 50) & (P_[:, 1] > -50) & (P_[:, 1] < 2 * WIN + 50); X, Y = D.snap(L, P_[keep])
    g = np.array(pix(gx, gy)); ig = int(np.argmin(np.hypot(X - g[0], Y - g[1])))
    ux, uy = X + x0, y1 - Y; s = np.arange(len(X)) - ig   # UTM, stem metres (+ = downstream)
    return zone, ux, uy, s, float(np.hypot(X[ig] - g[0], Y[ig] - g[1]))

class Stem:
    def __init__(self, zone, ux, uy, s):
        self.zone = zone; m = (s >= UP - 60) & (s <= DOWN + 60); self.x, self.y, self.s = ux[m], uy[m], s[m]
        w = (self.s >= UP) & (self.s <= DOWN); self.line = LineString(np.c_[self.x[w], self.y[w]]); self.w = w
        self.to = Transformer.from_crs(4326, 32600 + zone, always_xy=True); self.back = Transformer.from_crs(32600 + zone, 4326, always_xy=True)
    def utm(self, lon, lat): return self.to.transform(lon, lat)
    def proj(self, x, y):
        """nearest stem point: (distance to the stem, stem metres)"""
        d = np.hypot(self.x - x, self.y - y); k = int(np.argmin(d)); return float(d[k]), int(self.s[k])
    def projline(self, pts):
        best = (1e9, None)
        for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
            n = max(1, int(math.hypot(bx - ax, by - ay)));
            for t in np.linspace(0, 1, n + 1):
                d, s = self.proj(ax + (bx - ax) * t, ay + (by - ay) * t)
                if d < best[0] and UP <= s <= DOWN: best = (d, s)
                elif d < best[0] and best[1] is None: best = (d, s)
        return best
    def cross(self, pts):
        """stem metres where a polyline crosses the window stretch of the stem, or None"""
        ln = LineString(pts)
        if not ln.intersects(self.line): return None
        p = ln.intersection(self.line); p = p if p.geom_type == 'Point' else list(getattr(p, 'geoms', [p.centroid]))[0]
        if p.geom_type != 'Point': p = p.centroid
        return self.proj(p.x, p.y)[1]
    def bbox_ll(self, pad):
        xs, ys = self.x[self.w], self.y[self.w]; lon, lat = self.back.transform([xs.min() - pad, xs.max() + pad, xs.min() - pad, xs.max() + pad], [ys.min() - pad, ys.min() - pad, ys.max() + pad, ys.max() + pad])
        return min(lon), min(lat), max(lon), max(lat)

STATEFILE = {'New York': 'new-york', 'New Jersey': 'new-jersey', 'Connecticut': 'connecticut'}
def osm_elements(state, bb):
    """(nodes {id: (lon, lat, tags)}, ways [(id, [node ids], tags)], how)"""
    f = os.path.join(OSMDIR, f"{STATEFILE.get(state, state.lower().replace(' ', '-'))}-latest.osm.pbf")
    if os.path.exists(f):
        import osmium
        nodes, ways = {}, []
        class Hd(osmium.SimpleHandler):
            def node(self, n):
                if n.location.valid() and bb[0] <= n.location.lon <= bb[2] and bb[1] <= n.location.lat <= bb[3]: nodes[n.id] = (n.location.lon, n.location.lat, dict(n.tags))
            def way(self, w):
                try: ll = [(nd.lon, nd.lat) for nd in w.nodes]
                except Exception: return
                if any(bb[0] <= a <= bb[2] and bb[1] <= b <= bb[3] for a, b in ll):
                    ways.append((w.id, ll, dict(w.tags)))
        Hd().apply_file(f, locations=True, idx='flex_mem'); return nodes, ways, f'Geofabrik extract {os.path.basename(f)} ({len(nodes)} nodes, {len(ways)} ways in the box)'
    x = D.cached(OSMAPI, params={'bbox': ','.join(f'{v:.6f}' for v in bb)}); root = ET.fromstring(x); nodes, nd = {}, {}
    for n in root.iter('node'):
        nd[n.get('id')] = (float(n.get('lon')), float(n.get('lat'))); t = {k.get('k'): k.get('v') for k in n.iter('tag')}
        nodes[int(n.get('id'))] = (nd[n.get('id')][0], nd[n.get('id')][1], t)
    ways = [(int(w.get('id')), [nd[r.get('ref')] for r in w.iter('nd') if r.get('ref') in nd], {k.get('k'): k.get('v') for k in w.iter('tag')}) for w in root.iter('way')]
    return nodes, ways, f'OSM API map call (api.openstreetmap.org/api/0.6/map, live data; {len(nodes)} nodes, {len(ways)} ways in the box)'

def osm(state, S):
    bb = S.bbox_ll(60); nodes, ways, how = osm_elements(state, bb); out = []
    ctrl = lambda t: (t.get('waterway') in ('weir', 'dam', 'lock_gate', 'waterfall') and f"waterway={t['waterway']}") or (t.get('man_made') == 'weir' and 'man_made=weir')
    for i, (lon, lat, t) in nodes.items():
        k = ctrl(t) or (t.get('ford') in ('yes', 'stepping_stones') and f"ford={t['ford']}")
        if not k: continue
        d, s = S.proj(*S.utm(lon, lat))
        if d <= OSMTOL and UP <= s <= DOWN: out.append({'source': 'osm', 'kind': 'ford' if k.startswith('ford') else 'control', 'tag_or_word': k, 'stem_m': s, 'off_stem_m': round(d, 1), 'id': f'node/{i}', 'name': t.get('name')})
    for i, ll, t in ways:
        if len(ll) < 2: continue
        pts = [S.utm(a, b) for a, b in ll]; k = ctrl(t)
        if k or t.get('ford') in ('yes', 'stepping_stones') or (t.get('waterway') and t.get('tunnel') == 'culvert'):
            d, s = S.projline(pts)
            if s is not None and d <= OSMTOL and UP <= s <= DOWN:
                kind = 'control' if k else ('ford' if t.get('ford') else 'culvert'); tag = k or (f"ford={t.get('ford')}" if t.get('ford') else f"waterway={t['waterway']}+tunnel=culvert")
                out.append({'source': 'osm', 'kind': kind, 'tag_or_word': tag, 'stem_m': s, 'off_stem_m': round(d, 1), 'id': f'way/{i}', 'name': t.get('name')})
        if (t.get('highway') or t.get('railway')) and not t.get('waterway'):
            s = S.cross(pts)
            if s is not None:
                br = t.get('bridge') not in (None, 'no') or (t.get('layer') not in (None, '0') and t.get('layer', '0').lstrip('-').isdigit() and int(t['layer']) > 0)
                cul = t.get('tunnel') == 'culvert' or t.get('culvert') == 'yes'
                kind = 'bridge' if br else ('culvert' if cul else 'road crossing, no bridge tag')
                tag = ';'.join(f'{a}={t[a]}' for a in ('highway', 'railway', 'bridge', 'layer', 'tunnel', 'ford') if t.get(a))
                out.append({'source': 'osm', 'kind': kind, 'tag_or_word': tag, 'stem_m': s, 'off_stem_m': 0.0, 'id': f'way/{i}', 'name': t.get('name')})
    # one row per OSM way per kind (a road split into ways at the bridge gives several)
    seen, uniq = set(), []
    for o in sorted(out, key=lambda o: o['stem_m']):
        key = (o['id'], o['kind'])
        if key not in seen: seen.add(key); uniq.append(o)
    return uniq, how

def usgs(sid):
    j = json.loads(D.cached(f'{D.API}/monitoring-locations/items/USGS-{sid}', params={'f': 'json'})); p = j['properties']; out = []
    for k, v in p.items():
        if not isinstance(v, str): continue
        for w in WORDS:
            if re.search(rf'\b{w}s?\b', v, re.I): out.append({'source': 'usgs', 'kind': 'name word' if k == 'monitoring_location_name' else 'record word', 'tag_or_word': f'{w} ({k}: {v})', 'stem_m': 0})
    return out, p.get('monitoring_location_name')

def nid(S):
    bb = S.bbox_ll(NIDTOL); j = json.loads(D.cached(NIDURL, params={'where': '1=1', 'geometry': f'{bb[0]},{bb[1]},{bb[2]},{bb[3]}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 4326,
        'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'NIDID,NAME,LATITUDE,LONGITUDE,PRIMARY_DAM_TYPE,NID_HEIGHT,RIVER_OR_STREAM', 'returnGeometry': 'false', 'f': 'json'}))
    if 'error' in j: raise RuntimeError(str(j['error'])[:200])
    out = []
    for f in j.get('features', []):
        a = f['attributes']; d, s = S.proj(*S.utm(a['LONGITUDE'], a['LATITUDE']))
        if d <= NIDTOL and UP <= s <= DOWN: out.append({'source': 'nid', 'kind': 'dam', 'tag_or_word': f"{a['NIDID']} {a['NAME']} ({a.get('PRIMARY_DAM_TYPE')}, {a.get('NID_HEIGHT')} ft, {a.get('RIVER_OR_STREAM')})", 'stem_m': s, 'off_stem_m': round(d, 1)})
    return out

def nbi(S):
    bb = S.bbox_ll(NBITOL); j = json.loads(D.cached(NBIURL, params={'where': '1=1', 'geometry': f'{bb[0]},{bb[1]},{bb[2]},{bb[3]}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 4326,
        'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'structure_,features_d,facility_c,service_un,structur_1,structur_2,max_span_l', 'returnGeometry': 'true', 'f': 'json'}))
    if 'error' in j: raise RuntimeError(str(j['error'])[:200])
    out = []
    for f in j.get('features', []):
        a = f['attributes']
        try: su = int(a.get('service_un'))
        except Exception: su = None
        if su is None or not 5 <= su <= 9: continue
        d, s = S.proj(*S.utm(f['geometry']['x'], f['geometry']['y']))
        if d <= NBITOL and UP <= s <= DOWN:
            t = str(a.get('structur_2') or '').strip(); kind = 'culvert' if t in ('19', '019') else 'bridge'
            out.append({'source': 'nbi', 'kind': kind, 'tag_or_word': f"NBI {str(a.get('structure_')).strip()} type 43B={t} over {str(a.get('features_d')).strip()} carrying {str(a.get('facility_c')).strip()}, max span {a.get('max_span_l')} m", 'stem_m': s, 'off_stem_m': round(d, 1)})
    return out

if __name__ == '__main__':
    only = sys.argv[1:]; rows = list(csv.DictReader(open(os.path.join(C2, 'rows.csv'), encoding='utf-8'))); assert len(rows) == 23 and all(r['bucket'] == 'DEV' for r in rows)
    res = []; t00 = time.time(); D.log('EXP-2026-105 controls start, 23 DEV gauges')
    for i, r in enumerate(rows, 1):
        sid = r['site']
        if only and sid not in only: continue
        t0 = time.time(); D.log(f'job {i} of 23: {sid} {r["state"]}')
        rt1 = json.load(open(os.path.join(RT, f'{sid}.rt1.json'), encoding='utf-8'))
        o = {'site': sid, 'state': r['state'], 'window_stem_m': [UP, DOWN], 'sources': {}, 'items': []}
        try:
            zone, ux, uy, s, off = stem(rt1); S = Stem(zone, ux, uy, s); o['gauge_off_stem_m'] = round(off, 1); o['stem_covers_m'] = [int(s.min()), int(s.max())]
        except Exception as e: o['error'] = f'stem: {e!r}'[:300]; res.append(o); D.log(f'job {i} failed: stem'); continue
        for name, fn in (('osm', lambda: osm(r['state'], S)), ('usgs', lambda: usgs(sid)), ('nid', lambda: nid(S)), ('nbi', lambda: nbi(S))):
            try:
                v = fn()
                if name == 'osm': items, how = v; o['sources']['osm'] = 'ok: ' + how
                elif name == 'usgs': items, nm = v; o['sources']['usgs'] = 'ok: Water Data API monitoring-locations'; o['usgs_name'] = nm
                else: items = v; o['sources'][name] = 'ok'
                o['items'] += items
            except Exception as e: o['sources'][name] = f'failed: {e!r}'[:300]
        o['items'].sort(key=lambda x: x['stem_m']); o['secs'] = round(time.time() - t0); res.append(o)
        D.log(f"job {i} done in {o['secs']} s: " + '; '.join(f"{x['source']} {x['kind']} @{x['stem_m']}" for x in o['items']) + (' FAILED ' + ','.join(k for k, v in o['sources'].items() if v.startswith('failed')) if any(v.startswith('failed') for v in o['sources'].values()) else ''))
    json.dump({'experiment': 'EXP-2026-105', 'made': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'window_stem_m': [UP, DOWN], 'sites': res}, open(os.path.join(H, 'controls.json'), 'w'), indent=1)
    CONTROL = ('control', 'dam', 'name word', 'record word')
    with open(os.path.join(H, 'controls.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['site', 'state', 'usgs_name', 'any_control_200m_down', 'usgs_words', 'nearest_control_kind', 'nearest_control_stem_m', 'control_items', 'nearest_crossing_kind', 'nearest_crossing_stem_m', 'crossing_items', 'sources_ok', 'sources_failed', 'osm_how'])
        for o in res:
            it = o['items']; ctl = [x for x in it if x['kind'] in CONTROL and (x['source'] == 'usgs' or 0 <= x['stem_m'] <= DOWN)]; crs = [x for x in it if x['kind'] not in CONTROL]
            nc = min(ctl, key=lambda x: abs(x['stem_m']), default=None); nx = min(crs, key=lambda x: abs(x['stem_m']), default=None)
            src = o.get('sources', {})
            w.writerow([o['site'], o['state'], o.get('usgs_name'), int(bool(ctl)), ' '.join(sorted({x['tag_or_word'].split(' ')[0] for x in it if x['source'] == 'usgs'})), nc and f"{nc['source']} {nc['kind']}: {nc['tag_or_word'][:60]}", nc and nc['stem_m'], len(ctl), nx and f"{nx['source']} {nx['kind']}", nx and nx['stem_m'], len(crs),
                        ' '.join(k for k, v in src.items() if v.startswith('ok')), ' '.join(k for k, v in src.items() if not v.startswith('ok')), src.get('osm', '')[4:]])
    D.log(f'controls finished in {round(time.time() - t00)} s')
