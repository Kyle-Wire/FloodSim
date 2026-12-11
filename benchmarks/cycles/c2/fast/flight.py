# P7 step 0: lidar collection window at each DEV gauge (USGS 3DEP index, DEM-source work units), the NWIS daily mean flow
# over that window (median), and Q2 as build.mjs uses it (rt1.q2Cfs). Writes flight.json and flight-table.json.
#   py -3 flight.py   (public USGS services; cached in .flight-cache/)
import json, os, statistics, urllib.request, urllib.parse, datetime, hashlib, sys
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, '.flight-cache'); os.makedirs(CACHE, exist_ok=True)
PROJ = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'))
SITES = '09143000 06402430 0242354750 05063398 03202750 01452000 04276842 010965852 03431060 10265150'.split()
CFS = 0.028316846592
def get(url):
    f = os.path.join(CACHE, hashlib.sha256(url.encode()).hexdigest()[:24])
    if os.path.exists(f): return open(f, encoding='utf-8').read()
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'floodsim-bench'}), timeout=90) as r: s = r.read().decode()
    open(f, 'w', encoding='utf-8').write(s); return s
day = lambda ms: datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).date()
out, table = {}, []
for s in SITES:
    rt1 = json.load(open(os.path.join(PROJ, f'C2 {s} G3', 'rt1.json'), encoding='utf-8'))
    lon, lat = rt1['gauge']['lon'] if isinstance(rt1.get('gauge'), dict) else None, None
    sd = json.loads(json.load(open(os.path.join(PROJ, f'C2 {s} G3', 'project.json'), encoding='utf-8'))['inputs']['steadyTest'])
    lon, lat = sd['gauge']['lon'], sd['gauge']['lat']
    q = urllib.parse.urlencode({'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'inSR': 4326, 'spatialRel': 'esriSpatialRelIntersects', 'outFields': 'workunit,project,collect_start,collect_end,ql', 'returnGeometry': 'false', 'f': 'json'})
    feats = [f['attributes'] for f in json.loads(get(f'https://index.nationalmap.gov/arcgis/rest/services/3DEPElevationIndex/MapServer/27/query?{q}')).get('features', []) if f['attributes'].get('collect_end')]
    if not feats: out[s] = {'ratio': None, 'note': 'no 3DEP work unit with dates at the gauge'}; continue
    wu = max(feats, key=lambda a: a['collect_end']); a, b = day(wu['collect_start']), day(wu['collect_end'])
    dv = json.loads(get(f'https://waterservices.usgs.gov/nwis/dv/?format=json&sites={s}&parameterCd=00060&statCd=00003&startDT={a}&endDT={b}'))
    vals = [float(v['value']) for ts in dv['value']['timeSeries'] for v in ts['values'][0]['value'] if float(v['value']) >= 0]
    q2 = rt1['q2Cfs'] * CFS
    if not vals: out[s] = {'ratio': None, 'date': f'{a}..{b}', 'q2': round(q2, 3), 'note': f'no NWIS daily flow in the window; work unit {wu["workunit"]}'}; continue
    qL = statistics.median(vals) * CFS; one = a == b
    out[s] = {'ratio': round(qL / q2, 4), 'date': str(a) if one else f'{a}..{b}', 'qL': round(qL, 3), 'q2': round(q2, 3),
              'note': f'3DEP work unit {wu["workunit"]} ({wu["ql"]}); ' + ('single collection day' if one else f'collection window {(b - a).days + 1} days, qL = median daily mean over {len(vals)} days (no exact flight date in the index)') + (f'; {len(feats)} work units at the point, newest collect_end used' if len(feats) > 1 else '')}
    table.append({'site': s, **out[s], 'days': len(vals), 'qMin': round(min(vals) * CFS, 3), 'qMax': round(max(vals) * CFS, 3)})
json.dump(out, open(os.path.join(HERE, 'flight.json'), 'w', encoding='utf-8'), indent=1)
json.dump(table, open(os.path.join(HERE, 'flight-table.json'), 'w', encoding='utf-8'), indent=1)
for t in table: print(t['site'], t['date'], 'qL', t['qL'], 'q2', t['q2'], 'ratio', t['ratio'], 'days', t['days'], 'range', t['qMin'], t['qMax'], '|', t['note'][:90])
for s, v in out.items():
    if v.get('ratio') is None: print(s, 'NONE', v)
