#!/usr/bin/env python3
"""EXP-2026-620: NYC DEP catch basins (NYC Open Data 2w2g-fk3i) and outfalls (8rjn-kpsh) near EXP-616's sensors.

Written fresh (16 Dec 2026). Counts basins within 50 m of each sensor (FloodNet location) and outfalls within 500 m,
and checks whether one basin-count threshold splits EXP-616's land-path (|y| <= 0.15 m) and drain-path (y > 0.15 m) kinds.
    python3 exp620_basins.py
"""
import json, os, ssl, urllib.parse, urllib.request
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
ca = os.environ.get('CURL_CA_BUNDLE'); ctx = ssl.create_default_context(cafile=ca) if ca else None


def count(ds, lat, lon, r):
    q = urllib.parse.urlencode({'$select': 'count(*)', '$where': f'within_circle(the_geom, {lat}, {lon}, {r})'})
    return int(json.loads(urllib.request.urlopen(f'https://data.cityofnewyork.us/resource/{ds}.json?{q}', context=ctx, timeout=60).read())[0]['count'])


T = pd.read_csv(os.path.join(R, 'exp616-sensors.csv')); P = T[T.primary == 1].copy()
P['basins50'] = [count('2w2g-fk3i', a, b, 50) for a, b in zip(P.lat, P.lon)]
P['basins100'] = [count('2w2g-fk3i', a, b, 100) for a, b in zip(P.lat, P.lon)]
P['outfalls500'] = [count('8rjn-kpsh', a, b, 500) for a, b in zip(P.lat, P.lon)]
P['kind'] = ['drain' if y > 0.15 else ('land' if abs(y) <= 0.15 else 'early') for y in P.y]
core = P[P.nta.isin(['QN1003', 'QN1401', 'QN1402', 'QN1403'])]
best = None
for col in ('basins50', 'basins100'):
    for th in range(0, 15):
        ok = int(((core[col] >= th) == (core.kind == 'drain')).sum())
        if best is None or ok > best[2]:
            best = (col, th, ok)
res = dict(exp='EXP-2026-620', n_core=int(len(core)), best=dict(column=best[0], threshold=best[1], right=best[2]),
           verdict='PASS' if best[2] >= 11 else 'FAIL',
           rows=P[['name', 'nta', 'y', 'kind', 'basins50', 'basins100', 'outfalls500']].to_dict('records'))
json.dump(res, open(os.path.join(R, 'exp620-result.json'), 'w'), indent=1)
print(P[['name', 'nta', 'y', 'kind', 'basins50', 'basins100', 'outfalls500']].to_string()); print(res['best'], res['verdict'])
