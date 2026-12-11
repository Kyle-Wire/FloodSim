# MN and NH again in 1-D: close the break in the carve (0..+100 m), alone and with the carve carried on. Adds to control.json.
import json, os, pickle, numpy as np
from scipy.optimize import brentq
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'control.py'), encoding='utf-8').read(); ns = {'np': np, 'brentq': brentq}; exec(src[src.index('def backwater'):src.index('prof, rows, info = {}')], ns); bw = ns['backwater']
prof, rows, info = pickle.load(open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'rb')); J = json.load(open(os.path.join(HERE, 'control.json'), encoding='utf-8')); D = {'MN': 1.18, 'NH': 1.09}
for st in D:
    p3, p6 = prof[st + ' G3'], prof[st + ' G36-K1']; ig, off, x, half = p3['ig'], p3['off'], p3['x'], p3['hw']; i1 = len(x) - 8; i0 = max(0, ig - 60); n = J['sites'][st]['nChannel']; ch = np.abs(off) <= half
    def sec(p):
        T = p['T'][:i1 + 1].copy()
        for k in np.nonzero(np.isfinite(T).sum(1) < 3)[0]: T[k] = T[k - 1]
        return T
    T3, T6 = sec(p3), sec(p6)
    def low(a, b): T = T6.copy(); m = (x[:i1 + 1] >= a) & (x[:i1 + 1] <= b); T[m] = np.where(ch & np.isfinite(T6[m]), np.fmin(T6[m], T3[m] - D[st]), T6[m]); return T
    run = lambda T: bw(T, off, p6['wse'][i1], p6['Q'], 10., n, .08, half, i0); base = run(T6); r = {}
    for name, T in (('gap closed (0..+100 m)', low(0, 100)), ('gap closed, carve to +600 m', low(0, 600)), ('gap closed, carve to the outlet', low(0, 1e9))):
        w = run(T); r[name] = {f'+{q}': round(float(w[ig + q // 10] - base[ig + q // 10]), 3) for q in (0, 50, 100, 200, 300, 400)}
    r['1-D minus 2-D (G36)'] = {f'+{q}': round(float(base[ig + q // 10] - p6['wse'][ig + q // 10]), 3) for q in (0, 50, 100, 200, 300, 400)}
    J['sites'][st]['gapAndLongCarve1D'] = r; print(st, json.dumps(r, indent=1))
json.dump(J, open(os.path.join(HERE, 'control.json'), 'w', encoding='utf-8'), indent=1)
