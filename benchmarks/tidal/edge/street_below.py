"""EXP-2026-306: why do Hamilton street water levels sit below (or above) the Rockaway Inlet high water on some tides?

Rows: DEV wet FloodNet readings (peak >= 2 in) in ../gauge/exp301-residuals.csv (EXP-301; TEST/SEALED days already gone).
y = Rockaway Inlet (USGS 01311875) high water - point lidar ground - observed peak, inches (positive = street below gauge).
Writes street_below.csv + .meta.json (physlib-residual-table/1, bucket DEV, group = high tide) and street_below.json.
The gate is gridzip-lab physlib.residuals.gate, called as an outside tool: GRIDZIP=<path to gridzip-lab checkout>.
Wind: wind-8531680.json (fetch_wind.py). Along-bay axis: wind FROM 205 deg (Rockaway Inlet -> Hamilton Beach, ~25 deg
true; approximate, from the two gauge/sensor positions) counts positive.
"""
import json, os, sys, subprocess
import numpy as np, pandas as pd
here = os.path.dirname(os.path.abspath(__file__)); IN = 0.0254
OPEN = ['Q - 161st Ave/99th St', 'Q - 102nd St/160th Ave', 'Q - Russell St 1']
APART = ['Q - Davenport Ct 1', 'Q - Davenport Ct 2', 'Q - 1st St/104th St']
AXIS = 205.0
inp = {r['sensor']: r for r in json.load(open(os.path.join(here, '..', 'pathcheck', 'inputs.json')))['rows']}
T = pd.read_csv(os.path.join(here, '..', 'gauge', 'exp301-residuals.csv')); T['t'] = pd.to_datetime(T.t, utc=True)
T = T[T.obs_in >= 2].copy()
T['g'] = T.sensor.map(lambda s: inp[s]['g_model']); T['crest'] = T.sensor.map(lambda s: inp[s]['map_model'])
T['y'] = (T.L_rockaway - T.g) / IN - T.obs_in
T['pred'] = (T.L_rockaway - T.g) / IN
W = json.load(open(os.path.join(here, 'wind-8531680.json')))['rows']
w = pd.DataFrame(W, columns=['t', 's', 'd']); w['t'] = pd.to_datetime(w.t, utc=True); w = w.set_index('t').sort_index()
ua = w.s * np.cos(np.radians(w.d - AXIS)); uc = w.s * np.sin(np.radians(w.d - AXIS))
def mean3(s, t):
    v = s[(s.index > t - pd.Timedelta(hours=3)) & (s.index <= t)]
    return float(v.mean()) if len(v) >= 2 else np.nan
T['wind_axis'] = [mean3(ua, t) for t in T.t]; T['wind_cross'] = [mean3(uc, t) for t in T.t]
T['wind_axis_12h'] = [float(ua[(ua.index > t - pd.Timedelta(hours=12)) & (ua.index <= t)].mean()) for t in T.t]
T['grad_in'] = T.L_inwood - T.L_rockaway; T['amp'] = T.L_rockaway - T.L_battery; T['excess'] = T.L_rockaway - T.crest
T['year'] = T.t.dt.year + T.t.dt.dayofyear / 365.25; T['tide'] = T.t.dt.strftime('%Y-%m-%dT%H:%M')
O = T[T.sensor.isin(OPEN)].dropna(subset=['wind_axis', 'wind_axis_12h']).reset_index(drop=True)
res = {'n_rows': int(len(O)), 'n_tides': int(O.tide.nunique()), 'typical_abs_in': float(np.median(np.abs(O.y))),
       'median_y_in': float(np.median(O.y)), 'per_sensor': {}, 'apart': {}}
for s in OPEN + APART:
    D = T[T.sensor == s]
    if len(D): (res['per_sensor'] if s in OPEN else res['apart'])[s] = {'n': int(len(D)), 'median_y': float(np.median(D.y)), 'median_abs': float(np.median(np.abs(D.y))), 'iqr': [float(np.percentile(D.y, 25)), float(np.percentile(D.y, 75))]}
# variance split: remove sensor means, then between-tide share among tides with >= 2 open sensors wet (random-effects ANOVA)
O['yc'] = O.y - O.groupby('sensor').y.transform('mean')
def split(D):
    D = D[D.groupby('tide').yc.transform('size') >= 2]
    g = D.groupby('tide').yc; k = g.size(); n = k.sum(); a = len(k)
    msb = (k * (g.mean() - D.yc.mean()) ** 2).sum() / (a - 1); msw = ((D.yc - g.transform('mean')) ** 2).sum() / (n - a)
    n0 = (n - (k ** 2).sum() / n) / (a - 1); sb = max(0.0, (msb - msw) / n0)
    return sb / (sb + msw), int(a), int(n), float(np.sqrt(msw)), float(np.sqrt(sb))
icc, a, n, sw, sb = split(O); rng = np.random.default_rng(306); tides = O.tide.unique(); byt = {t: g for t, g in O.groupby('tide')}; bs = []
for _ in range(2000):
    D = pd.concat([byt[t].assign(tide=f'{t}#{i}') for i, t in enumerate(rng.choice(tides, len(tides)))])
    try: bs.append(split(D)[0])
    except ZeroDivisionError: pass
res['tide_shared'] = {'share': icc, 'ci90': [float(np.percentile(bs, 5)), float(np.percentile(bs, 95))], 'tides_multi': a, 'rows_multi': n, 'sd_within_in': sw, 'sd_between_in': sb}
res['rho'] = {k: float(pd.Series(O[k]).rank().corr(O.y.rank())) for k in ['wind_axis', 'wind_axis_12h', 'wind_cross', 'grad_in', 'amp', 'excess', 'year', 'L_rockaway']}
cols = ['tide', 'sensor', 't', 'obs_in', 'pred', 'y', 'wind_axis', 'wind_axis_12h', 'wind_cross', 'grad_in', 'amp', 'excess', 'year']
O[cols].assign(t=O.t.dt.strftime('%Y-%m-%dT%H:%M:%SZ')).to_csv(os.path.join(here, 'street_below.csv'), index=False)
commit = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, cwd=here).stdout.strip()
meta = {'schema': 'physlib-residual-table/1', 'engine': 'FloodSim (connected bathtub at the Rockaway Inlet edge; EXP-304: = 2D model on open Hamilton streets)',
 'commit': commit, 'run': 'EXP-2026-306 on EXP-2026-301 rows', 'bucket': 'DEV', 'y': 'y', 'y_def': 'model (gauge high water minus point lidar ground) minus observed FloodNet peak; positive = street below the gauge',
 'unit': 'in', 'obs': 'obs_in', 'pred': 'pred', 'groups': 'tide', 'bar': None,
 'inputs': {'wind_axis': {'unit': 'm/s', 'meaning': 'Sandy Hook wind along the bay axis (from 205 deg positive), mean of 3 h before HW', 'uses_obs': False, 'cap': None},
   'wind_axis_12h': {'unit': 'm/s', 'meaning': 'same, 12 h mean', 'uses_obs': False, 'cap': None},
   'wind_cross': {'unit': 'm/s', 'meaning': 'Sandy Hook wind across the bay axis, 3 h mean', 'uses_obs': False, 'cap': None},
   'grad_in': {'unit': 'm', 'meaning': 'Inwood minus Rockaway Inlet high water', 'uses_obs': False, 'cap': None},
   'amp': {'unit': 'm', 'meaning': 'Rockaway Inlet minus Battery high water', 'uses_obs': False, 'cap': None},
   'excess': {'unit': 'm', 'meaning': 'Rockaway Inlet high water above the sensor land-path crest (fill-time proxy)', 'uses_obs': False, 'cap': None},
   'year': {'unit': 'yr', 'meaning': 'date (sensor drift)', 'uses_obs': False, 'cap': None}}}
meta.pop('bar')
json.dump(meta, open(os.path.join(here, 'street_below.meta.json'), 'w'), indent=1)
gz = os.environ.get('GRIDZIP')
if gz:
    sys.path.insert(0, gz); from physlib import residuals as R
    bad = R.check(os.path.join(here, 'street_below.csv')); res['sidecar_check'] = bad
    g = R.gate(R.load(os.path.join(here, 'street_below.csv')), n_perm=1999, seed=306)
    res['gate'] = json.loads(json.dumps(g, default=float))
    res['gridzip_commit'] = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, cwd=gz).stdout.strip()
json.dump(res, open(os.path.join(here, 'street_below.json'), 'w'), indent=1, default=float)
print(json.dumps(res, indent=1, default=float))
