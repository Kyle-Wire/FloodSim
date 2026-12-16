"""OpenStreetMap for rt4/sites.mjs from a local Geofabrik extract: the structure check's own Overpass query
(rt2/sites.mjs, unchanged) answered from disk, in Overpass's shape. overpass-api.de has banned THE-COW's address
(it answers HTTP 200 with an "error" body), so nothing here asks a public server.
  python rt4/osm_sites.py <extract.osm.pbf> s,w,n,e   -> JSON on stdout; exit 3 if the extract does not cover the box
"""
import json, os, re, sys
import osmium
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools'))
from osm_local import covers, crosses

path, bb = sys.argv[1], sys.argv[2]
s, w, n, e = map(float, bb.split(','))
if not covers(path, w, s, e, n): sys.exit(3)
NODE = re.compile(r'^(dam|weir|lock_gate|waterfall|rapids)$'); CTRL = re.compile(r'^(dam|weir|lock_gate)$')
LINE = re.compile(r'^(river|stream|canal|ditch|drain)$'); TUN = re.compile(r'culvert|yes')
els = []
for o in osmium.FileProcessor(path, osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter("waterway", "bridge")):
    t = o.tags; ww = t.get('waterway')
    if o.is_node():
        if ww and NODE.match(ww) and o.location.valid() and w <= o.location.lon <= e and s <= o.location.lat <= n:
            els.append(dict(type='node', id=o.id, lat=o.location.lat, lon=o.location.lon, tags={x.k: x.v for x in t}))
        continue
    br = t.get('bridge')
    if not ((ww and (CTRL.match(ww) or LINE.match(ww) or TUN.search(t.get('tunnel') or ''))) or (br and br != 'no')): continue
    g = [(d.location.lon, d.location.lat) for d in o.nodes if d.location.valid()]
    if len(g) < 2 or not crosses(g, w, s, e, n): continue
    els.append(dict(type='way', id=o.id, tags={x.k: x.v for x in t}, geometry=[dict(lat=b, lon=a) for a, b in g]))
json.dump(dict(generator='rt4/osm_sites.py', extract=os.path.basename(path), elements=els), sys.stdout)
