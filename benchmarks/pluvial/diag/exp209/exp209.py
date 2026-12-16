"""EXP-2026-209 (T0, cloud): NYC DEP Stormwater Flood Map class at every FloodNet sensor, 30 Oct 2025 peaks beside it.

Provenance: written fresh for FloodSim's ponding thread, 16 Dec 2026. Inputs:
  - DEP NYC Stormwater Flood Maps (NYC Open Data 9i7c-xyvv, zip of 2024-08-02): Moderate (2.13 in/hr) current sea level
    and Extreme (3.66 in/hr, 2080 sea level) layers; Flooding_Category 1 = nuisance (4 in - 1 ft), 2 = deep and contiguous
    (>= 1 ft). CRS EPSG:2263 (US feet). The Limited layer is FileGDB-compressed and cannot be read with open GDAL (A1).
  - FloodNet sensor metadata kb2e-tjy3, flood events aq7i-eu5q filtered to 2025-10-30 12:00Z .. 2025-10-31 12:00Z (DEV).
Usage: python -I exp209.py <unzipped NYCFloodStormwaterFloodMaps dir> <out dir>
"""
import glob, json, os, sys, urllib.parse, urllib.request
import numpy as np, pyogrio, shapely
from shapely.strtree import STRtree
from pyproj import Transformer

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
FT = 0.3048
DEV = ['BK - Ocean Pkwy/Avenue W', 'Q - Bell Blvd / Northern Blvd', 'BK - Utica Ave/Rutland Rd', 'Q - 133rd St/97th Ave',
       'BK - Wallabout St/Throop Ave', 'Q - 51st Ave/Jacobus St', 'Q - Linden Pl/ 28th Ave', 'BX - E Gun Hill Rd/ Gunther Ave',
       'M - W 125th St/12th Ave', 'M - E 108th St/1st Ave']

def soda(ds, params):
    q = urllib.parse.urlencode(params)
    with urllib.request.urlopen(f'https://data.cityofnewyork.us/resource/{ds}.json?{q}', timeout=120) as r:
        return json.load(r)

meta = soda('kb2e-tjy3', {'$limit': 5000})
ev = soda('aq7i-eu5q', {'$limit': 5000, '$select': 'sensor_id,sensor_name,max_depth_inches,flood_start_time',
                        '$where': "flood_start_time between '2025-10-30T12:00:00' and '2025-10-31T12:00:00'"})
peak = {}
for e in ev:
    peak[e['sensor_id']] = max(peak.get(e['sensor_id'], 0.0), float(e['max_depth_inches']))

tr = Transformer.from_crs('EPSG:4326', 'EPSG:2263', always_xy=True)
layers = {}
for key, pat in [('moderate', '*Moderate*Current*/*.gdb'), ('extreme', '*Extreme*/*.gdb')]:
    g = glob.glob(os.path.join(SRC, pat))[0]
    df = pyogrio.read_dataframe(g)
    geoms = shapely.force_2d(df.geometry.values)
    layers[key] = (STRtree(geoms), geoms, df['Flooding_Category'].to_numpy())

def cls_within(key, x, y, r_m):
    tree, geoms, cat = layers[key]
    p = shapely.Point(x, y)
    idx = tree.query(p.buffer(r_m / FT))
    best, dmin = 0, None
    for i in idx:
        d = geoms[i].distance(p) * FT
        if d <= r_m:
            best = max(best, int(cat[i]))
        dmin = d if dmin is None else min(dmin, d)
    return best, (round(dmin, 1) if dmin is not None else None)

rows = []
for m in meta:
    try: lat, lon = float(m['latitude']), float(m['longitude'])
    except (KeyError, ValueError): continue
    inst = (m.get('date_installed') or '')[:10]
    if not inst or inst > '2025-10-30': continue
    x, y = tr.transform(lon, lat)
    r = {'sensor_id': m['sensor_id'], 'name': m['sensor_name'], 'lat': lat, 'lon': lon, 'installed': inst,
         'tidal': str(m.get('tidally_influenced', '')).lower() in ('yes', 'true', '1'),
         'H_in': float(m['lowest_point_height_delta_inches']) if m.get('lowest_point_height_delta_inches') else None,
         'peak_oct30_in': peak.get(m['sensor_id'], 0.0), 'event_row': m['sensor_id'] in peak, 'dev10': m['sensor_name'] in DEV,
         'tile_1km': f'{int(x * FT // 1000)}_{int(y * FT // 1000)}'}
    for key in layers:
        for rad in (15, 30):
            c, d = cls_within(key, x, y, rad)
            r[f'{key}_{rad}m'] = c
        r[f'{key}_nearest_m'] = cls_within(key, x, y, 300)[1]
    rows.append(r)

json.dump(rows, open(os.path.join(OUT, 'exp209-rows.json'), 'w'), indent=1)
import csv
with open(os.path.join(OUT, 'exp209-rows.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)

# (d) baseline: non-tidal sensors, inside Moderate flooding within 15 m vs outside; 1 km-tile cluster bootstrap
nt = [r for r in rows if not r['tidal']]
def diff(sample):
    a = [r['peak_oct30_in'] for r in sample if r['moderate_15m'] > 0]; b = [r['peak_oct30_in'] for r in sample if r['moderate_15m'] == 0]
    return (np.median(a) - np.median(b)) if a and b else np.nan
tiles = sorted({r['tile_1km'] for r in nt}); by = {t: [r for r in nt if r['tile_1km'] == t] for t in tiles}
rng = np.random.default_rng(209); boots = []
for _ in range(2000):
    pick = rng.choice(len(tiles), len(tiles), replace=True)
    boots.append(diff([r for k in pick for r in by[tiles[k]]]))
boots = np.array(boots); boots = boots[np.isfinite(boots)]
inside = [r for r in nt if r['moderate_15m'] > 0]; outside = [r for r in nt if r['moderate_15m'] == 0]
summary = {
    'n_sensors': len(rows), 'n_nontidal': len(nt), 'n_tiles': len(tiles), 'n_event_rows_oct30': len(peak),
    'inside_n': len(inside), 'outside_n': len(outside),
    'inside_median_in': float(np.median([r['peak_oct30_in'] for r in inside])) if inside else None,
    'outside_median_in': float(np.median([r['peak_oct30_in'] for r in outside])) if outside else None,
    'inside_wet_share': float(np.mean([r['peak_oct30_in'] >= 4 for r in inside])) if inside else None,
    'outside_wet_share': float(np.mean([r['peak_oct30_in'] >= 4 for r in outside])) if outside else None,
    'diff_median_in': float(diff(nt)), 'diff_90ci': [float(np.percentile(boots, 5)), float(np.percentile(boots, 95))],
    'dev10': [{k: r[k] for k in ('name', 'peak_oct30_in', 'moderate_15m', 'moderate_30m', 'moderate_nearest_m', 'extreme_15m', 'extreme_nearest_m')} for r in rows if r['dev10']],
}
json.dump(summary, open(os.path.join(OUT, 'exp209-summary.json'), 'w'), indent=1)
print(json.dumps(summary, indent=1))
