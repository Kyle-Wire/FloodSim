"""EXP-2026-307: is the 2 Oct 2023 step in Rockaway Inlet (USGS 01311875) high waters a gauge artefact or a real bay change?
Street water surface = point lidar ground + FloodNet peak at the open-street sensors (EXP-306 rows, DEV wet readings).
Compares it with each gauge before/after the break; tide-cluster bootstrap. Then re-scores EXP-301's bathtub and re-runs
the EXP-306 gate with the step removed. Writes gauge_step.json.
"""
import json, os, sys
import numpy as np, pandas as pd
here = os.path.dirname(os.path.abspath(__file__)); IN = 0.0254; BREAK = pd.Timestamp('2023-10-02T14:42Z')
inp = {r['sensor']: r for r in json.load(open(os.path.join(here, '..', 'pathcheck', 'inputs.json')))['rows']}
OPEN = ['Q - 161st Ave/99th St', 'Q - 102nd St/160th Ave', 'Q - Russell St 1']
T = pd.read_csv(os.path.join(here, '..', 'gauge', 'exp301-residuals.csv')); T['t'] = pd.to_datetime(T.t, utc=True)
def S(f):
    h = json.load(open(os.path.join(here, '..', 'gauge', f)))['hw']; return pd.Series([r[1] for r in h], index=pd.to_datetime([r[0] for r in h], utc=True)).sort_index()
# gauge-only step size over all paired high tides, 1 year each side
r, i, b = S('hw-01311875.json'), S('hw-01311850.json'), S('hw-8518750.json')
m = pd.merge_asof(r.rename('rk').to_frame(), i.rename('inw').to_frame(), left_index=True, right_index=True, tolerance=pd.Timedelta('3h'), direction='nearest')
m = pd.merge_asof(m, b.rename('bat').to_frame(), left_index=True, right_index=True, tolerance=pd.Timedelta('3h'), direction='nearest').dropna()
pre, post = m[BREAK - pd.Timedelta(days=365):BREAK], m[BREAK:BREAK + pd.Timedelta(days=365)]
res = {'break': BREAK.isoformat(), 'gauge_only': {k: float((post[a] - post[c]).median() - (pre[a] - pre[c]).median()) for k, (a, c) in
       {'rk_minus_bat': ('rk', 'bat'), 'inw_minus_bat': ('inw', 'bat'), 'inw_minus_rk': ('inw', 'rk')}.items()}, 'n_pre': len(pre), 'n_post': len(post)}
step = res['gauge_only']['rk_minus_bat'] - res['gauge_only']['inw_minus_bat'] / 2 * 0  # Rockaway step taken against the Battery
step = res['gauge_only']['rk_minus_bat']
W = T[(T.obs_in >= 2) & T.sensor.isin(OPEN)].copy()
W['Ls'] = W.sensor.map(lambda s: inp[s]['g_model']) + W.obs_in * IN; W['post'] = W.t >= BREAK; W['tide'] = W.t.dt.strftime('%Y-%m-%dT%H:%M')
for k in ('battery', 'inwood', 'rockaway'): W['d_' + k] = W.Ls - W['L_' + k]
def change(D, col):
    a, c = D[~D.post][col], D[D.post][col]
    return float(c.median() - a.median()) if len(a) and len(c) else np.nan
def boot(D, col, n=2000, seed=307):
    rng = np.random.default_rng(seed); by = {t: g for t, g in D.groupby('tide')}; tides = list(by); out = []
    for _ in range(n):
        x = change(pd.concat([by[t] for t in rng.choice(tides, len(tides))]), col)
        if not np.isnan(x): out.append(x)
    return [float(np.percentile(out, 5)), float(np.percentile(out, 95))]
res['street'] = {}
R = W[W.sensor == 'Q - Russell St 1']
P = W[W.t >= pd.Timestamp('2023-06-01T00:00Z')].copy()
for c in ('d_battery', 'd_inwood', 'd_rockaway'): P[c] = P[c] - P.groupby('sensor')[c].transform('median')
for lab, D in (('russell1', R), ('pooled_from_jun2023_sensor_centred', P)):
    res['street'][lab] = {'n_pre': int((~D.post).sum()), 'n_post': int(D.post.sum())}
    for c in ('d_battery', 'd_inwood', 'd_rockaway'): res['street'][lab][c] = {'change_m': change(D, c), 'ci90': boot(D, c)}
# verdict per line 4 (Russell St 1, the only sensor well on both sides, is primary)
s = res['street']['russell1']; bat, rk = s['d_battery'], s['d_rockaway']
art = abs(bat['change_m']) <= 0.015 and -0.03 <= bat['ci90'][0] and bat['ci90'][1] <= 0.03 and rk['change_m'] < -0.025 and rk['ci90'][1] < 0
real = bat['change_m'] >= 0.025 and bat['ci90'][0] > 0
res['verdict'] = 'artefact' if art else 'real' if real else 'no verdict'
# re-score EXP-301 bathtub with the step removed both ways
def score(col, D):
    wet = D[D.obs_in >= 2]; dry = D[D.obs_in < 2]
    return {'wet_median_abs_in': float(np.median(np.abs(wet[col] - wet.obs_in))), 'wet_bias_in': float(np.median(wet[col] - wet.obs_in)), 'false_wet_rows': int((dry[col] >= 2).sum())}
A = T.copy(); A['crest'] = A.sensor.map(lambda s: inp[s]['map_model']); A['g'] = A.sensor.map(lambda s: inp[s]['g_model'])
post = A.t >= BREAK
for lab, L in (('as_recorded', A.L_rockaway), ('pre_as_reference', A.L_rockaway - step * post), ('post_as_reference', A.L_rockaway + step * (~post))):
    A['p_' + lab] = np.where(L > A.crest, np.maximum(0, L - A.g) / IN, 0.0)
res['exp301_rescore'] = {lab: score('p_' + lab, A) for lab in ('as_recorded', 'pre_as_reference', 'post_as_reference')}
res['exp301_rescore']['note'] = 'rows are EXP-301 floods + predicted-wet tides only: false_wet_rows is a count on those rows, not a share of all tides'
res['exp301_rescore']['inwood'] = score('inwood', A); res['exp301_rescore']['battery'] = score('battery', A)
# EXP-306 gate with the step removed (earlier period as reference)
gz = os.environ.get('GRIDZIP')
if gz:
    sys.path.insert(0, gz); from physlib import residuals as RR
    O = pd.read_csv(os.path.join(here, 'street_below.csv')); O['t'] = pd.to_datetime(O.t, utc=True); q = (O.t >= BREAK).astype(float)
    O['y'] = O.y - step / IN * q; O['pred'] = O.pred - step / IN * q; O['grad_in'] = O.grad_in + step * q; O['amp'] = O.amp - step * q; O['excess'] = O.excess - step * q
    O['t'] = O.t.dt.strftime('%Y-%m-%dT%H:%M:%SZ'); p = os.path.join(here, 'street_below_step.csv'); O.to_csv(p, index=False)
    meta = json.load(open(os.path.join(here, 'street_below.meta.json'))); meta['run'] = 'EXP-2026-307: EXP-306 rows with the Rockaway Inlet step removed (pre-2 Oct 2023 as reference)'
    json.dump(meta, open(os.path.join(here, 'street_below_step.meta.json'), 'w'), indent=1)
    g = RR.gate(RR.load(p), n_perm=1999, seed=307)
    res['gate_step_removed'] = {k: {kk: v.get(kk) for kk in ('rho', 'fam_p', 'gain', 'status')} for k, v in g['inputs'].items()}
    res['gate_step_removed'].update(typical=g['typical'], bar=g['bar'], leads=g['leads'], planted_power=g['planted_power'])
json.dump(res, open(os.path.join(here, 'gauge_step.json'), 'w'), indent=1, default=float)
print(json.dumps(res, indent=1, default=float))
