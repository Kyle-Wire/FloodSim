# Independent check of the 1-D model: n fitted on G3 only; predict the G13 (whole-stem BED-3 carve) and G36 K 1 change at the
# gauge and compare with the finished 2-D runs. Adds 'oneDCheck' to control.json.
import json, os, pickle, numpy as np
from scipy.optimize import brentq
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'control.py'), encoding='utf-8').read(); ns = {}; exec(src[:src.index('META = []')].replace('__file__', repr(os.path.join(HERE, 'control.py'))) + src[src.index('def backwater'):src.index('prof, rows, info = {}')], ns)
prof, rows, info = pickle.load(open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'rb')); J = json.load(open(os.path.join(HERE, 'control.json'), encoding='utf-8'))
for st in ('MN', 'NH', 'NY', 'PA'):
    p3 = prof[st + ' G3']; site = info[st]['site']; ig, off, hw, x = p3['ig'], p3['off'], p3['hw'], p3['x']; X, Y = p3['X'], p3['Y']; i1 = len(x) - 8; i0 = max(0, ig - 60); c = len(off) // 2
    tx, ty = np.gradient(X), np.gradient(Y); from scipy.ndimage import gaussian_filter1d as g1; tx, ty = np.gradient(g1(X, 2)), np.gradient(g1(Y, 2)); l = np.hypot(tx, ty); R = {}
    from scipy.optimize import minimize_scalar
    def sect(cfg):
        _, r = ns['newest'](site, cfg); w, x0, y1, dx = ns['grid'](r, 'max_wse'); dp = ns['grid'](r, 'max_depth')[0]; ny, nx = w.shape; b = np.where(dp > .02, w - dp, np.nan); TJ = np.clip(np.floor(y1 - (Y[:, None] + (tx / l)[:, None] * off)).astype(int), 0, ny - 1); TI = np.clip(np.floor(X[:, None] - (ty / l)[:, None] * off - x0).astype(int), 0, nx - 1); T = b[TJ, TI]
        W = np.nanmedian(np.where(dp[TJ, TI] > .05, w[TJ, TI], np.nan)[:, c - hw:c + hw + 1], 1)
        for k in range(len(X)):
            ok = np.isfinite(T[k]); near = np.nonzero(ok[c - hw:c + hw + 1])[0]
            if not len(near): T[k] = T[k - 1]; continue
            m = c - hw + near[np.argmin(T[k][c - hw:c + hw + 1][near])]; a = e = m
            while a > 0 and ok[a - 1]: a -= 1
            while e < len(off) - 1 and ok[e + 1]: e += 1
            T[k][:a] = np.nan; T[k][e + 1:] = np.nan
            if np.isfinite(T[k]).sum() < 3: T[k] = T[k - 1]
        sc = json.load(open(r + '/rt2-score.json', encoding='utf-8')); return T[:i1 + 1], W, sc['levels'][0]['qGauge'], sc['levels'][0]['z']
    S = {cfg: sect(cfg) for cfg in ('G3', 'G13', 'G36-K1')}; run = lambda cfg, n: ns['backwater'](S[cfg][0], off, S[cfg][1][i1], S[cfg][2], 10., n, max(.08, n), hw, i0)
    n = float(minimize_scalar(lambda n: float(np.nanmean((run('G3', n) - S['G3'][1][:i1 + 1])[ig:i1 - 10] ** 2)), bounds=(.015, .12), method='bounded').x); b = run('G3', n); med = lambda a, q: float(np.median(a[ig + q // 10 - 1:ig + q // 10 + 2]))
    for cfg in ('G13', 'G36-K1'): w = run(cfg, n); R[cfg] = {f'+{q}': dict(oneD=round(med(w, q) - med(b, q), 2), twoD=round(med(S[cfg][1], q) - med(S['G3'][1], q), 2)) for q in (0, 100, 200, 400)}; R[cfg]['scoredCells2D'] = round(S[cfg][3] - S['G3'][3], 2)
    R['n'] = round(n, 4); J.setdefault('oneDCheck', {})[st] = R; print(st, json.dumps(R))
json.dump(J, open(os.path.join(HERE, 'control.json'), 'w', encoding='utf-8'), indent=1)
