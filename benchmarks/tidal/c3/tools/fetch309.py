import json, sys, urllib.request, os
out = sys.argv[1]
B = 'https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items'
ids = {'01311875-62620': 'ceb15056934141e2b073160dc90627aa', '01311875-62619': '7b90dc50c4374e999346f606eaf97e0c',
       '01311850-62620': 'c023eeac021c4dd486354496c5dbef1b', '01311850-62619': '4b5e0a7fc87a468dabf0f4c722b42b4d'}
for tag, i in ids.items():
    url = f'{B}?time_series_id={i}&datetime=2023-08-01T00:00:00Z/2023-12-01T00:00:00Z&properties=time,approval_status,qualifier&limit=20000&skipGeometry=true&f=json'
    rows, n = [], 0
    while url:
        d = json.load(urllib.request.urlopen(url, timeout=120))
        open(os.path.join(out, f'approval-{tag}-p{n}.json'), 'w').write(json.dumps(d)); n += 1
        rows += [(f['properties']['time'], f['properties']['approval_status'], f['properties']['qualifier']) for f in d['features']]
        url = next((l['href'] for l in d.get('links', []) if l['rel'] == 'next'), None)
    # run-length summary of approval/qualifier
    runs = []
    for t, a, q in sorted(rows):
        k = (a, json.dumps(q))
        if runs and runs[-1][0] == k: runs[-1][2] = t; runs[-1][3] += 1
        else: runs.append([k, t, t, 1])
    # gaps > 1 h
    import datetime as dt
    ts = [dt.datetime.fromisoformat(r[0]) for r in sorted(rows)]
    gaps = [(ts[k-1].isoformat(), ts[k].isoformat()) for k in range(1, len(ts)) if (ts[k]-ts[k-1]).total_seconds() > 3600]
    print(tag, len(rows), 'points')
    for k, a, b, c in runs: print('  ', k[0], k[1], a, '->', b, c)
    print('   gaps>1h:', gaps)
