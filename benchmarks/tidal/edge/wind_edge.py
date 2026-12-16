"""EXP-2026-308: Rockaway Inlet edge + k x along-bay wind, scored with EXP-301's gaugechoice.py, leave-one-year-out.
  python wind_edge.py --events ../data/floodnet-events-slim.csv --sensors <sensors csv with snake_case columns>
Writes wind_edge.json. hw files and the full table go to a scratch folder (--scratch, default /tmp/exp308).
"""
import argparse, json, os, subprocess, sys
import numpy as np, pandas as pd
here = os.path.dirname(os.path.abspath(__file__)); IN = 0.0254; AXIS = 205.0; BREAK = pd.Timestamp('2023-10-02T14:42Z')
OPEN = ['Q - 161st Ave/99th St', 'Q - 102nd St/160th Ave', 'Q - Russell St 1']
ap = argparse.ArgumentParser(); ap.add_argument('--events'); ap.add_argument('--sensors'); ap.add_argument('--scratch', default='/tmp/exp308'); A = ap.parse_args()
os.makedirs(A.scratch, exist_ok=True)
w = pd.DataFrame(json.load(open(os.path.join(here, 'wind-8531680.json')))['rows'], columns=['t', 's', 'd']); w['t'] = pd.to_datetime(w.t, utc=True); w = w.set_index('t').sort_index()
ua = (w.s * np.cos(np.radians(w.d - AXIS))).rolling('3h').mean()
hw = json.load(open(os.path.join(here, '..', 'gauge', 'hw-01311875.json')))
t = pd.to_datetime([r[0] for r in hw['hw']], utc=True)
u = ua.reindex(ua.index.union(t)).sort_index().ffill(limit=3).reindex(t).fillna(0.0).values
step = json.load(open(os.path.join(here, 'gauge_step.json')))['gauge_only']['rk_minus_bat']
KS = [round(x, 3) for x in np.arange(-0.004, 0.0101, 0.001)]
specs = []
for variant, off in (('rec', np.zeros(len(t))), ('stp', -step * (t >= BREAK))):
    for k in KS:
        key = f'{variant}{int(round(k * 1000)):+d}'.replace('+', 'p').replace('-', 'm')
        rows = [[r[0], r[1] + k * uu + o] + r[2:] for r, uu, o in zip(hw['hw'], u, off)]
        f = os.path.join(A.scratch, f'hw-{key}.json'); json.dump({'site': '01311875', 'hw': rows}, open(f, 'w')); specs.append((variant, k, key, f))
tab = os.path.join(A.scratch, 'table.csv')
cmd = [sys.executable, os.path.join(here, '..', 'gauge', 'gaugechoice.py'), '--events', A.events, '--sensors', A.sensors, '--hw', 'battery=' + os.path.join(here, '..', 'gauge', 'hw-8518750.json'),
       '--boot', '2', '--table', tab, '--out', os.path.join(A.scratch, 'gc.json')] + sum([['--hw', f'{key}={f}'] for _, _, key, f in specs], [])
if not os.path.exists(tab) or os.environ.get('REBUILD'): subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
T = pd.read_csv(tab); T['t'] = pd.to_datetime(T.t, utc=True); T['year'] = T.t.dt.year; O = T[T.sensor.isin(OPEN)]
def sc(D, key):
    wet = D[D.obs_in >= 2]; dry = D[D.obs_in < 2]
    return float(np.median(np.abs(wet[key] - wet.obs_in))), float((dry[key] >= 2).mean())
res = {'n_tides': int(T.t.nunique()), 'k_grid': KS, 'variants': {}}
rng = np.random.default_rng(308)
for variant in ('rec', 'stp'):
    keys = {k: key for v, k, key, _ in specs if v == variant}; base = keys[0.0]
    full = {k: sc(O, key) for k, key in keys.items()}
    folds, held = [], []
    for y in sorted(O.year.unique()):
        tr, te = O[O.year != y], O[O.year == y]
        if (te.obs_in >= 2).sum() == 0: continue
        kb = min(KS, key=lambda k: sc(tr, keys[k])[0])
        folds.append({'year': int(y), 'k': kb, 'n_wet': int((te.obs_in >= 2).sum())})
        held.append(te.assign(cv=te[keys[kb]], base=te[base]))
    H = pd.concat(held); a, fa = sc(H, 'cv'); b, fb = sc(H, 'base')
    H = H.reset_index(drop=True); idx = [g.values for _, g in H.groupby('t').groups.items()] if False else list(H.groupby('t').indices.values())
    wet = (H.obs_in >= 2).values; ec, eb = np.abs(H.cv - H.obs_in).values, np.abs(H.base - H.obs_in).values; d = []
    for _ in range(2000):
        ii = np.concatenate([idx[j] for j in rng.integers(0, len(idx), len(idx))]); m = wet[ii]
        if m.any(): d.append(np.median(ec[ii][m]) - np.median(eb[ii][m]))
    other = T[~T.sensor.isin(OPEN)]; kmed = float(np.median([f['k'] for f in folds]))
    res['variants'][variant] = {'full_fit_curve': {str(k): {'wet_median_abs_in': v[0], 'false_wet_share': v[1]} for k, v in full.items()},
        'folds': folds, 'heldout': {'cv_wet_median_abs_in': a, 'base_wet_median_abs_in': b, 'gain_in': b - a, 'gain_ci90': [-float(np.percentile(d, 95)), -float(np.percentile(d, 5))],
        'false_wet_cv': fa, 'false_wet_base': fb, 'false_wet_change_pts': 100 * (fa - fb)},
        'apart_sensors_at_median_k': {s: {'base': sc(other[other.sensor == s], base)[0], 'k': sc(other[other.sensor == s], keys[min(KS, key=lambda k: abs(k - kmed))])[0]} for s in other.sensor.unique()}}
r = res['variants']['rec']['heldout']; ks = [f['k'] for f in res['variants']['rec']['folds']]
res['verdict'] = 'KEEP' if (r['gain_in'] >= 0.10 and r['gain_ci90'][0] > 0 and r['false_wet_change_pts'] <= 0.5) else 'DROP'
json.dump(res, open(os.path.join(here, 'wind_edge.json'), 'w'), indent=1)
print(json.dumps({v: {'folds': x['folds'], 'heldout': x['heldout'], 'apart': x['apart_sensors_at_median_k']} for v, x in res['variants'].items()}, indent=1), res['verdict'])
