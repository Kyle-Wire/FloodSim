"""Michael 2018, step 1 (EXP-2026-407): NOAA CO-OPS gauge peaks, NAVD88, for every current water-level station within
100 km of a TEST mark (the edge FloodSim's replay would hold). Cloud-safe (api.tidesandcurrents.noaa.gov).
Complete = verified 6-minute record with no gap over 60 min from 2018-10-09 12Z to 2018-10-11 12Z (landfall
2018-10-10 ~17:30Z, NHC TCR). Written and pinned before running.
  python benchmarks/surge/fetch-michael-gauges.py      -> data/michael-coops-peaks.json
"""
import datetime as dt, json, math, os, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
API = 'https://api.tidesandcurrents.noaa.gov'
UA = {'User-Agent': 'floodsim-benchmark/1.0'}
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120))
km = lambda a, b, c, d: 6371 * math.hypot((d - b) * math.pi / 180 * math.cos((a + c) * math.pi / 360), (c - a) * math.pi / 180)
M = [m for m in json.load(open(D('michael-marks-loc.json'), encoding='utf-8'))['marks'] if m['bucket'] == 'TEST']
W0, W1 = dt.datetime(2018, 10, 9, 12), dt.datetime(2018, 10, 11, 12)
out = {}
for s in get(f'{API}/mdapi/prod/webapi/stations.json?type=waterlevels')['stations']:
    d = min(km(m['lat'], m['lon'], s['lat'], s['lng']) for m in M)
    if d > 100: continue
    r = get(f"{API}/api/prod/datagetter?product=water_level&datum=NAVD&station={s['id']}&begin_date=20181008&end_date=20181013&time_zone=gmt&units=metric&format=json&application=floodsim_benchmark")
    if 'data' not in r: out[s['id']] = {'name': s['name'], 'lat': s['lat'], 'lon': s['lng'], 'navd': False, 'note': str(r.get('error', {}).get('message', ''))[:200]}; continue
    v = [(dt.datetime.strptime(x['t'], '%Y-%m-%d %H:%M'), float(x['v'])) for x in r['data'] if x.get('v') not in (None, '')]
    w = [t for t, _ in v if W0 <= t <= W1]
    gaps = [(b - a).total_seconds() / 60 for a, b in zip([W0] + w, w + [W1])]
    t, p = max(v, key=lambda x: x[1]) if v else (None, None)
    out[s['id']] = {'name': s['name'], 'lat': s['lat'], 'lon': s['lng'], 'navd': True, 'peak': p, 'peak_utc': t.strftime('%Y-%m-%dT%H:%MZ') if t else None,
                    'max_gap_min': max(gaps), 'complete': max(gaps) <= 60, 'nearest_test_mark_km': round(d, 1)}
json.dump(out, open(D('michael-coops-peaks.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
print(json.dumps({k: {'complete': g.get('complete'), 'navd': g['navd']} for k, g in out.items()}))
