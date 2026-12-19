"""EXP-2026-148 follow-up: residual table (4 DEV sites, readable points) + physlib.residuals.gate on reach-n inputs. CPU."""
import csv, json, sys, numpy as np
sys.path.insert(0, '/home/user/gridzip-lab')
from physlib.residuals import ResidualTable, gate
SRC = {'01467048': 'exp144/01467048/verify/residuals.csv', '01480015': 'exp144/01480015/verify/residuals.csv',
       '01408029': 'exp139/score/residuals-01408029.csv', '01410784': 'exp144/01410784/verify/residuals.csv'}
def reach(site):
    g = json.load(open(f'exp148/map/{site}.geojson'))
    ns = [f['properties']['n'] for f in g['features'] if f['properties']['layer'] == 'channel_n']
    return float(np.mean([n >= 0.07 for n in ns])), float(np.median(ns))
y, grp, ff, nm = [], [], [], []
for s, p in SRC.items():
    f, m = reach(s)
    for r in csv.DictReader(open(p)):
        if str(r.get('readable')).lower() in ('yes', 'true') and r.get('e_m'):
            y.append(float(r['e_m'])); grp.append(s); ff.append(f); nm.append(m)
y = np.array(y); X = {'forest_frac': np.array(ff), 'reach_n_median': np.array(nm)}
meta = {'engine': 'FloodSim', 'bucket': 'DEV', 'y': 'e_m', 'y_def': 'model minus observed', 'unit': 'm', 'groups': 'site',
        'inputs': {'forest_frac': {'unit': '1', 'meaning': 'share of mapped channel stretches with n >= 0.07', 'uses_obs': False, 'cap': None},
                   'reach_n_median': {'unit': 's/m^(1/3)', 'meaning': 'median channel n over mapped stretches', 'uses_obs': False, 'cap': None}}}
t = ResidualTable(y=y, X=X, groups=np.array(grp), meta=meta)
res = gate(t)
print(json.dumps({'n': int(len(y)), 'per_site': {s: [int((np.array(grp) == s).sum()), float(np.median(y[np.array(grp) == s])), reach(s)] for s in SRC}, 'gate': res}, indent=1, default=float))
