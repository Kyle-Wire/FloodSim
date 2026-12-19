# FloodSim/EXP-2026-150: USGS field measurements (public domain) for the 4 DEV gauges. Kyle's OK 19 Dec 2026 19:25Z.
# channel = flow, width, area, mean velocity (-0039); gh = gauge height of the field visits (joined on field_visit_id).
#   python pull150.py <out dir>      a file already there is kept
import sys, os, json, hashlib, datetime, requests
OUT = sys.argv[1]; H = {'User-Agent': 'floodsim-bench'}; B = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections/'; os.makedirs(OUT, exist_ok=True); log = []
for s in ('01467048', '01480015', '01408029', '01410784'):
    for fn, col, ex in ((f'{s}.json', 'channel-measurements', {}), (f'{s}-gh.json', 'field-measurements', {'parameter_code': '00065'})):
        p = os.path.join(OUT, fn); url = B + col + '/items'; q = dict(monitoring_location_id=f'USGS-{s}', f='json', limit=10000, **ex)
        if not os.path.exists(p):
            r = requests.get(url, params=q, headers=H, timeout=180); r.raise_for_status(); j = r.json(); assert j.get('features') is not None, r.text[:200]
            assert not any(l.get('rel') == 'next' for l in j.get('links', [])) or len(j['features']) < 10000, 'more pages'
            open(p, 'wb').write(r.content)
        b = open(p, 'rb').read(); log.append(dict(site=s, file=fn, collection=col, query=q, rows=len(json.loads(b)['features']), sha256=hashlib.sha256(b).hexdigest(), file_time_utc=datetime.datetime.fromtimestamp(os.path.getmtime(p), datetime.timezone.utc).isoformat(timespec='seconds'), licence='USGS, public domain'))
        print(fn, log[-1]['rows'], flush=True)
json.dump(log, open(os.path.join(OUT, 'source.json'), 'w'), indent=1); print('ALL_DONE')
