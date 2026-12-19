# FloodSim/EXP-2026-148 (B): OSM ways within R m of Red Clay's raised strip (EXP-147: UTM 18N 444729, 4395523), from the
# Geofabrik Delaware extract on THE-COW (the strip is in Delaware). Tags kept as published (ODbL, OpenStreetMap contributors).
#   python osm148.py <pbf> <out json> [x y R]
import sys, json, math
import osmium
from pyproj import Transformer
pbf, out = sys.argv[1], sys.argv[2]; X, Y, R = (float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])) if len(sys.argv) > 5 else (444729.0, 4395523.0, 400.0)
to_ll = Transformer.from_crs(32618, 4326, always_xy=True); to_xy = Transformer.from_crs(4326, 32618, always_xy=True)
lon0, lat0 = to_ll.transform(X, Y); dlat = (R + 200) / 111000; dlon = dlat / math.cos(math.radians(lat0))
KEEP = ('highway', 'railway', 'bridge', 'tunnel', 'culvert', 'waterway', 'layer', 'name', 'ref', 'embankment', 'man_made', 'bridge:structure', 'covered', 'location', 'landuse', 'natural', 'water', 'aeroway')
ways = []
fp = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.KeyFilter('highway', 'railway', 'waterway', 'bridge', 'man_made', 'embankment', 'natural', 'landuse'))
for o in fp:
    if not o.is_way(): continue
    pts = []
    for nd in o.nodes:
        if not nd.location.valid(): continue
        if abs(nd.lat - lat0) > dlat * 3 or abs(nd.lon - lon0) > dlon * 3: continue
        pts.append((nd.lon, nd.lat))
    if not pts: continue
    xy = [to_xy.transform(a, b) for a, b in pts]; dmin = min(math.hypot(x - X, y - Y) for x, y in xy)
    if dmin > R: continue
    tags = {k: o.tags.get(k) for k in KEEP if o.tags.get(k) is not None}
    ways.append({'id': o.id, 'min_dist_m': round(dmin, 1), 'tags': tags, 'xy': [[round(x, 1), round(y, 1)] for x, y in xy]})
ways.sort(key=lambda w: w['min_dist_m'])
json.dump({'source': pbf, 'licence': 'ODbL, (c) OpenStreetMap contributors', 'centre_utm18n': [X, Y], 'radius_m': R, 'ways': ways}, open(out, 'w', encoding='utf-8'))
for w in ways[:25]: print(w['id'], w['min_dist_m'], w['tags'])
