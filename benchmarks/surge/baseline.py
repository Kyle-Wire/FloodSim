"""Storm surge fast loop, step 0 (FASTLOOP.md): the no-model baseline. For every Sandy 2012 USGS high-water mark, the
error of saying "the water stood at the nearest NOAA tide gauge's peak" (gauge peak minus the mark, NAVD88). This is
the edge level FloodSim's replay holds on tidal cells, so it is the error budget's first row and the baseline every
model run is scored beside. Reads data/sandy-hwms.json and data/sandy-coops-peaks.json; writes data/baseline.json.
    python benchmarks/surge/baseline.py
"""
import json, math, os, re, statistics as S
here = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(here, 'data'); FT = 0.3048
marks = json.load(open(os.path.join(D, 'sandy-hwms.json')))['marks']
G = {k: g for k, g in json.load(open(os.path.join(D, 'sandy-coops-peaks.json'))).items() if g.get('navd')}

def km(a, b, c, d):
    p = math.pi / 180; x = (d - b) * p * math.cos((a + c) * p / 2); y = (c - a) * p
    return 6371 * math.hypot(x, y)
def water(m):
    w = (m.get('waterbody') or '').lower()
    if re.search(r'atlantic|ocean', w): return 'open ocean'
    if re.search(r'sound', w): return 'sound'
    if re.search(r'bay|harbor|harbour|inlet|cove|kill|channel|basin|lagoon|thorofare', w): return 'bay or harbor'
    if re.search(r'river|creek|brook|canal|pond|lake', w): return 'tidal river or creek'
    return 'not named'
rows = []
for m in marks:
    if m.get('environment') != 'Coastal' or m.get('elev_ft') is None: continue
    lat, lon = m['latitude_dd'], m['longitude_dd']
    near = sorted(((km(lat, lon, g['lat'], g['lon']), k) for k, g in G.items()))
    app = near[0]; good = next(x for x in near if G[x[1]]['complete'])
    wse = m['elev_ft'] * FT
    rows.append(dict(id=m['id'], site=m['site_number'], state=m['state_fetched'], lat=lat, lon=lon, wse=round(wse, 3), type=m['hwm_type_name'], quality=m['hwm_quality_name'],
        water=water(m), indoors=bool(re.search(r'\b(inside|interior|indoors|basement)\b', m.get('location_description') or '', re.I)), hag=m.get('height_above_ground'),
        gauge=app[1], gauge_km=round(app[0], 1), gauge_ok=G[app[1]]['complete'], err_app=round(G[app[1]]['peak'] - wse, 3),
        gauge2=good[1], gauge2_km=round(good[0], 1), err=round(G[good[1]]['peak'] - wse, 3)))
def stat(r, k='err'):
    e = [x[k] for x in r]
    return dict(n=len(e), median_abs=round(S.median(map(abs, e)), 3), bias=round(S.median(e), 3), rmse=round(math.sqrt(sum(v * v for v in e) / len(e)), 3), within_1ft=round(sum(abs(v) <= FT for v in e) / len(e), 3)) if e else dict(n=0)
out = dict(note='gauge peak minus mark, m; err uses the nearest gauge with a complete record, err_app the nearest gauge whatever its record',
    all=stat(rows), within60=stat([r for r in rows if r['gauge2_km'] <= 60]), within20=stat([r for r in rows if r['gauge2_km'] <= 20]), within10=stat([r for r in rows if r['gauge2_km'] <= 10]),
    by_water={w: stat([r for r in rows if r['water'] == w and r['gauge2_km'] <= 60]) for w in sorted({r['water'] for r in rows})},
    by_type={w: stat([r for r in rows if r['type'] == w and r['gauge2_km'] <= 60]) for w in sorted({r['type'] for r in rows})},
    by_state={w: stat([r for r in rows if r['state'] == w and r['gauge2_km'] <= 60]) for w in sorted({r['state'] for r in rows})},
    clipped=dict(n=sum(not r['gauge_ok'] for r in rows), app=stat([r for r in rows if not r['gauge_ok']], 'err_app'), guarded=stat([r for r in rows if not r['gauge_ok']])),
    marks=rows)
json.dump(out, open(os.path.join(D, 'baseline.json'), 'w'), indent=0)
for k in ('all', 'within60', 'within20', 'within10', 'by_water', 'by_type', 'by_state', 'clipped'): print(k, json.dumps(out[k]))
