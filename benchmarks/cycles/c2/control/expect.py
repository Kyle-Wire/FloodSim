# The 1-D side of control.py: calibrate a standard-step backwater on the model's own sections (G3), check it on G36 K 1,
# then price each candidate at the gauge in G36 K 1. Expectations only: none of these cases has been run in 2-D.
#   py -3 -W ignore control.py && py -3 -W ignore expect.py     → control.json
import json, os, pickle, sys, numpy as np
from scipy.optimize import minimize_scalar
sys.argv = ['x']; from importlib import util
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'control.py'), encoding='utf-8').read(); ns = {}; a = src.index('def backwater'); exec('import numpy as np\nfrom scipy.optimize import brentq\n' + src[a:src.index('prof, rows, info = {}')], ns); bw = ns['backwater']
prof, rows, info = pickle.load(open(os.path.join(os.environ['TEMP'], 'control.pkl'), 'rb')); BS = {s['site']: s for s in json.load(open(os.path.join(HERE, '..', 'bedsurvey', 'bedsurvey.json'), encoding='utf-8'))['sites']}
out = {'sites': {}, 'rule': 'next switch only if ONE identifiable control below the ±200 m reach explains >= 0.25 m of the high bias left at BOTH MN and NH'}
for st in ('MN', 'NH', 'NY'):
    p3, p6 = prof[st + ' G3'], prof[st + ' G36-K1']; ig, off = p3['ig'], p3['off']; x = p3['x']; half = p3['hw']
    i0 = max(0, ig - 60); i1 = len(x) - 8 # leave the last 80 m at the open edge out
    def sec(p):
        T = p['T'][:i1 + 1].copy(); f = np.isfinite(T).sum(1) < 3
        for k in np.nonzero(f)[0]: T[k] = T[k - 1]
        return T
    T3, T6 = sec(p3), sec(p6); sl = slice(ig, i1 - 10)
    def prof1(T, p, n, dz=0.): return bw(T, off, p['wse'][i1] + dz, p['Q'], 10., n, max(.08, n), half, i0)
    f = lambda n: float(np.nanmean((prof1(T3, p3, n) - p3['wse'][:i1 + 1])[sl] ** 2)); n = float(minimize_scalar(f, bounds=(.015, .12), method='bounded').x)
    base3, base = prof1(T3, p3, n), prof1(T6, p6, n); g = lambda w: round(float(np.median(w[ig - 1:ig + 2])), 3)
    o = dict(site=info[st]['site'], nChannel=round(n, 4), rmseG3=round(f(n) ** .5, 3), rmseG36=round(float(np.nanmean((base - p6['wse'][:i1 + 1])[sl] ** 2)) ** .5, 3), gauge1D={'G3': g(base3), 'G36': g(base)}, gauge2D={'G3': g(p3['wse']), 'G36': g(p6['wse'])}, errorG36=round(p6['err'], 3), measuredTop=round(p6['top'], 2), scoredTop=p6['scored'])
    ch = np.abs(off) <= half; dzs = {}
    for dz in (-.5, .5): dzs[f'outlet stage {dz:+.1f} m'] = round(g(prof1(T6, p6, n, dz)) - g(base), 3)
    r = next(q for q in rows if q['state'] == st and q['variant'] == 'G36-K1'); line = p6['bed'][ig] - r['slope'] * x
    def shave(lo, hi):
        T = T6.copy()
        for k in range(ig, i1 + 1):
            if lo <= x[k] <= hi: ex = np.nanmin(T[k]) - line[k]; T[k] = np.where(ch & np.isfinite(T[k]) & (ex > 0), T[k] - max(ex, 0), T[k])
        return T
    dzs[f"hump at +{r['hump_at_m']:.0f} m shaved to the bed line (±50 m)"] = round(g(prof1(shave(r['hump_at_m'] - 50, r['hump_at_m'] + 50), p6, n)) - g(base), 3)
    X = max(0, BS[info[st]['site']]['trueDeficit'])
    def extend(L): # channel lowered by the surveyed deficit out to +L m, never less than G36 already has
        T = T6.copy()
        for k in range(i1 + 1):
            if 200 < x[k] <= L: T[k] = np.where(ch & np.isfinite(T[k]), np.fmin(T6[k], T3[k] - X), T[k])
        return T
    for L in (400, 600, 800, 1200, 1e9): dzs[f"surveyed carve carried to {'the outlet' if L > 1e8 else f'+{L:.0f} m'}"] = round(g(prof1(extend(L), p6, n, 0)) - g(base), 3)
    w = p6['wse']; above = np.nonzero((x > 0) & (w > p6['top']))[0]; o['lastStationWithWaterAboveMeasuredGaugeLevel'] = float(x[above[-1]]) if len(above) else None
    for q in (200, 300, 400): o[f'waterAt+{q}mMinusMeasuredGaugeLevel'] = round(float(np.nanmedian(w[ig + q // 10 - 1:ig + q // 10 + 2]) - p6['top']), 2)
    d30 = w[:-3] - w[3:]; m = [k for k in range(ig, i1 - 3)]; m.sort(key=lambda k: -np.nan_to_num(d30[k])); pk = []
    for k in m:
        if all(abs(k - j) > 8 for j in pk): pk.append(k)
        if len(pk) == 6: break
    o['largest30mDropsBelowGauge'] = [{'x': float(x[k]), 'dropM': round(float(d30[k]), 2), 'nearestCrossing': min(((abs(c['x'] - x[k] - 15), c['name'], c['x']) for c in info[st]['crossings']), default=None)} for k in pk]
    o['expectedChangeAtGaugeG36_1D'] = dzs; out['sites'][st] = o; p6['oneD'] = base; p3['oneD'] = base3; p6['ext'] = prof1(extend(1e9), p6, n); print(st, json.dumps(o, indent=1))
json.dump(out, open(os.path.join(HERE, 'control.json'), 'w', encoding='utf-8'), indent=1); pickle.dump((prof, rows, info), open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'wb'))
