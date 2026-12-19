"""Build a corridor (EPSG:3857 WKT) around the main creek lines in a gauge's exp148 geojson.
usage: corridor.py <geojson> <creek name> <buffer_m_true> <out.wkt>"""
import sys, json, math
from shapely.geometry import shape, mapping
from shapely.ops import unary_union, transform
from pyproj import Transformer
gj, name, buf, out = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4]
d=json.load(open(gj))
area=[shape(f['geometry']) for f in d['features'] if f['properties'].get('layer')=='area' and f['geometry']['type']=='Polygon'][0]
lines=[shape(f['geometry']) for f in d['features'] if f['properties'].get('layer')=='channel_n' and name in f['properties'].get('label','')]
u=unary_union(lines).intersection(area)
t=Transformer.from_crs(4326,3857,always_xy=True).transform
u3=transform(t,u); lat=area.centroid.y
c=u3.buffer(buf/math.cos(math.radians(lat)))
open(out,'w').write(c.wkt); print(len(lines),'lines; corridor km2 (true)', round(c.area*math.cos(math.radians(lat))**2/1e6,3))
