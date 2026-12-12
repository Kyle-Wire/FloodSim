"""EXP-2026-410: Michael TEST marks' surveyed height above ground (STN 'height_above_ground'). Runs on THE-COW. Same cut as
fetch-michael-test.py: SEALED and other rows are cut to their id while parsing; nothing is printed but counts.
  py -3 -I -X utf8 benchmarks/surge/fetch-michael-hag.py      -> data/michael-test-hag.json
"""
import json, os, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
LOC = json.load(open(D('michael-marks-loc.json'), encoding='utf-8'))['marks']
TEST = {m['id'] for m in LOC if m['bucket'] == 'TEST'}; SEALED = {m['id'] for m in LOC if m['bucket'] == 'SEALED'}
def cut(x):
    if 'latitude_dd' not in x: return {}
    k = x.get('hwm_id', x.get('id'))
    return {'id': k, 'hag_ft': x.get('height_above_ground'), 'test': True} if k in TEST else {'id': k}
for i in range(4):
    try:
        with urllib.request.urlopen(urllib.request.Request('https://api.waterdata.usgs.gov/stnservices/hwms/filteredhwms/?event=287', headers={'User-Agent': 'floodsim-benchmark/1.0'}), timeout=180) as r:
            rows = [x for x in json.load(r, object_hook=cut) if x]; break
    except OSError:
        if i == 3: raise
        time.sleep(5 * (i + 1))
assert not any(r['id'] in SEALED and len(r) > 1 for r in rows)
marks = sorted(({'id': r['id'], 'hag_ft': r['hag_ft']} for r in rows if r.get('test')), key=lambda r: r['id'])
json.dump({'made': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'storm': '2018 Michael', 'bucket': 'TEST', 'marks': marks},
          open(D('michael-test-hag.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
print(json.dumps({'test_marks': len(marks), 'with_hag': sum(m['hag_ft'] is not None for m in marks)}))
