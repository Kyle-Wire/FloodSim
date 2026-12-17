"""EXP-2026-301: which gauge should set the tide on Jamaica Bay box edges? Connected bathtub at the Hamilton Beach
open-street sensors, scored on every DEV dry-weather high tide 2021-2026.

  python benchmarks/tidal/gauge/gaugechoice.py --events events.csv --sensors sensors.csv \
      --hw battery=hw-8518750.json --hw inwood=hw-01311850.json --hw rockaway=hw-01311875.json --out result.json

events/sensors: NYC Open Data aq7i-eu5q / kb2e-tjy3 as CSV (times GMT). hw files: {"hw": [[isoUTC, peak_m, ...], ...]}.
Rules (fixed in experiments/proposed/EXP-2026-301-*.md before any bay series was read):
- held out: TEST/SEALED episode days +-1 and the compound TEST days (sites.json, as triage/), never read per sensor;
- a high tide counts at a sensor if the sensor was installed and not removed, and is dropped as rain if more than 2
  non-tidal sensors had a flood within 3 h of it (A1 dry proxy); the tide's time is the Battery's, each gauge's own
  high water is matched within 3 h;
- observed = largest FloodNet peak of a flood overlapping 2 h before to 5 h after the Battery high water, else 0;
- predicted (connected bathtub) = gauge high water minus model ground at the point if it tops the land-path crest
  (pathcheck/inputs.json g_model, map_model), else 0; wet = 2 in;
- wet median |miss| over observed floods; false-wet share over observed no-flood tides; difference vs the Battery with a
  90 % bootstrap that resamples high tides (the event is the unit; all sensors of a tide move together).
"""
import argparse, json, os, datetime as dt
import numpy as np, pandas as pd
here = os.path.dirname(os.path.abspath(__file__)); IN = 0.0254
ap = argparse.ArgumentParser(); ap.add_argument('--events'); ap.add_argument('--sensors'); ap.add_argument('--hw', action='append')
ap.add_argument('--out'); ap.add_argument('--boot', type=int, default=2000); ap.add_argument('--table')
A = ap.parse_args()
SENS = ['Q - 161st Ave/99th St', 'Q - 102nd St/160th Ave', 'Q - Russell St 1', 'Q - 1st St/104th St', 'Q - Davenport Ct 1', 'Q - Davenport Ct 2']
FLAG = {'Q - 1st St/104th St'}
inp = {r['sensor']: r for r in json.load(open(os.path.join(here, '..', 'pathcheck', 'inputs.json')))['rows']}
S = pd.read_csv(A.sensors); S.columns = [c.lower() for c in S.columns]
E = pd.read_csv(A.events, usecols=range(5)); E.columns = ['name', 'sid', 'start', 'end', 'peak']
for c in ('start', 'end'): E[c] = pd.to_datetime(E[c].str.replace('.000', ''), utc=True)
sites = json.load(open(os.path.join(here, '..', 'sites.json')))
held = set()
for ep in sites['episodes']:
    if ep['role'] != 'DEV':
        d0 = dt.date.fromisoformat(ep['start'])
        for i in range(-1, ep['days'] + 1): held.add(d0 + dt.timedelta(days=i))
for d in ('2026-09-26', '2026-09-27'): held.add(dt.date.fromisoformat(d))
tid = set(S[S.tidally_influenced == 'Yes'].sensor_id)
nt = E[~E.sid.isin(tid)]
G = {}
for spec in A.hw:
    k, f = spec.split('='); h = json.load(open(f))['hw']
    G[k] = pd.Series([r[1] for r in h], index=pd.to_datetime([r[0] for r in h], utc=True)).sort_index()
base = G['battery']
rows = []
for t, lev in base.items():
    lday = (t - pd.Timedelta(hours=5)).date()
    if lday in held or t.year < 2021: continue
    nrain = ((nt.start <= t + pd.Timedelta(hours=3)) & (nt.end >= t - pd.Timedelta(hours=3))).sum()
    if nrain > 2: continue
    lv = {}
    for k, s in G.items():
        w = s[(s.index >= t - pd.Timedelta(hours=3)) & (s.index <= t + pd.Timedelta(hours=3))]
        lv[k] = float(w.max()) if len(w) else np.nan
    for name in SENS:
        srow = S[S.sensor_name == name]
        if srow.empty: continue
        srow = srow.iloc[0]; ins = pd.to_datetime(srow.date_installed, utc=True); rem = pd.to_datetime(srow.date_removed, utc=True) if isinstance(srow.date_removed, str) else None
        if t < ins + pd.Timedelta(days=1) or (rem is not None and t > rem): continue
        ev = E[(E.sid == srow.sensor_id) & (E.start <= t + pd.Timedelta(hours=5)) & (E.end >= t - pd.Timedelta(hours=2))]
        obs = float(ev.peak.max()) if len(ev) else 0.0
        r = inp[name]; g, crest = r['g_model'], r['map_model']
        row = {'t': t.isoformat(), 'sensor': name, 'obs_in': obs}
        for k, L in lv.items(): row[k] = np.nan if np.isnan(L) else (max(0.0, L - g) / IN if L > crest else 0.0); row['L_' + k] = L
        rows.append(row)
T = pd.DataFrame(rows)
keys = list(G)
T = T.dropna(subset=keys)  # every gauge must have the tide
def score(D, k):
    wet = D[D.obs_in >= 2]; dry = D[D.obs_in < 2]
    return {'n_wet': int(len(wet)), 'n_dry': int(len(dry)), 'wet_median_abs_in': float(np.median(np.abs(wet[k] - wet.obs_in))) if len(wet) else None,
            'wet_bias_in': float(np.median(wet[k] - wet.obs_in)) if len(wet) else None,
            'wet_called_wet': float((wet[k] >= 2).mean()) if len(wet) else None, 'false_wet_share': float((dry[k] >= 2).mean()) if len(dry) else None}
res = {'n_tides': int(T.t.nunique()), 'n_rows': int(len(T)), 'all': {}, 'no_1st': {}, 'per_sensor': {}, 'diff_vs_battery': {}}
for lab, D in (('all', T), ('no_1st', T[~T.sensor.isin(FLAG)])):
    for k in keys: res[lab][k] = score(D, k)
for s in SENS:
    D = T[T.sensor == s]
    if len(D): res['per_sensor'][s] = {k: score(D, k) for k in keys}
rng = np.random.default_rng(301); tides = T.t.unique(); byt = {t: g for t, g in T.groupby('t')}
for k in keys:
    if k == 'battery': continue
    d_wet, d_fw = [], []
    for _ in range(A.boot):
        D = pd.concat([byt[t] for t in rng.choice(tides, len(tides))]); a, b = score(D, k), score(D, 'battery')
        if a['wet_median_abs_in'] is not None: d_wet.append(a['wet_median_abs_in'] - b['wet_median_abs_in']); d_fw.append(a['false_wet_share'] - b['false_wet_share'])
    res['diff_vs_battery'][k] = {'wet_median_abs_in': res['all'][k]['wet_median_abs_in'] - res['all']['battery']['wet_median_abs_in'],
        'wet_ci90': [float(np.percentile(d_wet, 5)), float(np.percentile(d_wet, 95))],
        'false_wet_pts': 100 * (res['all'][k]['false_wet_share'] - res['all']['battery']['false_wet_share']),
        'false_wet_ci90_pts': [100 * float(np.percentile(d_fw, 5)), 100 * float(np.percentile(d_fw, 95))]}
print(json.dumps({k: v for k, v in res.items() if k != 'per_sensor'}, indent=1))
for s, v in res['per_sensor'].items(): print(s, {k: (x['n_wet'], None if x['wet_median_abs_in'] is None else round(x['wet_median_abs_in'], 2), None if x['false_wet_share'] is None else round(x['false_wet_share'], 3)) for k, x in v.items()})
if A.out: json.dump(res, open(A.out, 'w'), indent=1)
if A.table: T.to_csv(A.table, index=False)
