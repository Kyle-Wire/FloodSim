"""EXP-2026-424 read-out B: mean model minus observed level over the forerunner window (9 Oct 00Z to 10 Oct 06Z) at every
gauge in a run-regional.mjs result (full JSON, before slimming). Diagnosis only (no line on the model).
  python benchmarks/surge/regional/forerunner-read.py <michael-regional-<tag>.json>"""
import sys, json, datetime as dt, numpy as np
d = json.load(open(sys.argv[1])); out = {}
P = lambda s: dt.datetime.fromisoformat(s.replace('Z', '').replace(' ', 'T')[:16])
a, z = dt.datetime(2018, 10, 9), dt.datetime(2018, 10, 10, 6)
for id, g in d['gauges'].items():
    S = g['series']; mt = np.array([P(t).timestamp() for t in S['t']]); mv = np.array(S['model'])
    ot = [P(t) for t in S['obs_t']]; ov = S['obs']
    pairs = [(t.timestamp(), v) for t, v in zip(ot, ov) if v is not None and a <= t <= z]
    if not pairs: continue
    t_, v_ = map(np.array, zip(*pairs)); r = np.interp(t_, mt, mv) - v_
    out[id] = dict(name=g['name'], mean_res=round(float(r.mean()), 3), n=len(r), lon=None)
    print(id, g['name'].ljust(18), 'mean model-obs %.3f m' % r.mean(), 'n', len(r))
v = [x['mean_res'] for x in out.values()]
print('spread %.3f  all low by >0.10: %s' % (max(v) - min(v), all(x < -0.10 for x in v)))
json.dump(out, open(sys.argv[1].replace('.json', '-forerunner.json'), 'w'), indent=1)
