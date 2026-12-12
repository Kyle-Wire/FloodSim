# Review check B, step 1: every USGS measurement with a channel (width, area, depth) at the 10 DEV gauges, from the same two
# cached open sources and the same joins as ../bedsurvey/bedsurvey.py. Writes %TEMP%/reviewB-meas.json for bed3pred.mjs.
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); BS = os.path.join(HERE, '..', 'bedsurvey', 'bedsurvey.py'); src = open(BS, encoding='utf-8').read()
src = src[:src.index("    for r in rows:\n        r['bedMax']")].replace("def log(s):", "def log(s): return\ndef _log(s):") + "    ALL.append(dict(site=sid, state=stt, areaKm2=rt1['areaKm2'], q2=rt1['q2Cfs'] * FT ** 3, lon=rt1['gauge'][0], lat=rt1['gauge'][1], alt=rt1['lidarAtGauge'], hTop=rt1['hTop'], qTop=rt1['steps'][0][0], datum=datum, rows=[{k: (None if v is None or v != v else v) for k, v in r.items()} for r in rows]))\n"
ns = {'__file__': BS, 'ALL': []}; exec(compile(src, BS, 'exec'), ns); json.dump({'K': ns['K'], 'sites': ns['ALL']}, open(os.path.join(os.environ['TEMP'], 'reviewB-meas.json'), 'w'))
for s in ns['ALL']:
    q = sorted(r['q'] for r in s['rows'] if r['q'] and r['q'] > 0); b = [r for r in s['rows'] if r['q'] and .5 <= r['q'] / s['q2'] <= 1.5 and r['W'] and r['A']]
    print(s['state'], 'Q2', round(s['q2'], 1), 'n', len(s['rows']), 'HS', sum(r['src'] == 'HYDRoSWOT' for r in s['rows']), 'Q/Q2', round(q[0] / s['q2'], 3), '-', round(q[-1] / s['q2'], 2), 'in 0.5-1.5 Q2:', len(b), 'qTop/Q2', round(s['qTop'] / s['q2'], 2))
