# The lowest sill the water must cross between stations (minimax bed over wet cells), G3 vs G36 K 1, and plan maps at the
# gauge and at the first large step below it. Adds 'sill' to control.json; writes maps.png
#   py -3 -W ignore sill.py        (after control.py and expect.py)
import heapq, json, os, pickle, sys, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'control.py'), encoding='utf-8').read(); ns = {}; exec(src[:src.index('META = []')].replace('__file__', repr(os.path.join(HERE, 'control.py'))), ns)
prof, rows, info = pickle.load(open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'rb')); J = json.load(open(os.path.join(HERE, 'control.json'), encoding='utf-8'))
def minimax(b, a, z):
    ny, nx = b.shape; best = {a: b[a]}; pr = {a: None}; q = [(b[a], a)]
    while q:
        h, u = heapq.heappop(q)
        if u == z: break
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                v = (u[0] + dj, u[1] + di)
                if v == u or not (0 <= v[0] < ny and 0 <= v[1] < nx) or not np.isfinite(b[v]): continue
                n = max(h, b[v])
                if n < best.get(v, 1e9): best[v] = n; pr[v] = u; heapq.heappush(q, (n, v))
    p = [z]
    while pr[p[-1]] is not None: p.append(pr[p[-1]])
    k = max(p, key=lambda c: b[c]); return float(best[z]), k
fig, ax = plt.subplots(2, 3, figsize=(19, 10))
for r, (st, far) in enumerate((('MN', 470), ('NH', 420))):
    site = info[st]['site']; res = {}
    for c, cfg in enumerate(('G3', 'G36-K1')):
        _, rd = ns['newest'](site, cfg); w, x0, y1, dx = ns['grid'](rd, 'max_wse'); dp = ns['grid'](rd, 'max_depth')[0]; b = np.where(dp > .05, w - dp, np.nan); p = prof[f'{st} {cfg}']; x, X, Y, ig = p['x'], p['X'], p['Y'], p['ig']
        def low(s): # the lowest bed cell within 12 m of the station
            k = ig + s // 10; j, i = int(y1 - Y[k]), int(X[k] - x0); t = b[j - 12:j + 13, i - 12:i + 13]; q = np.unravel_index(np.nanargmin(t), t.shape); return (j - 12 + q[0], i - 12 + q[1])
        for a, z in ((-100, 0), (0, 100), (100, 200), (200, 300), (300, 400), (400, 500), (500, 600)):
            A, Z = low(a), low(z); h, k = minimax(b, A, Z); xx = float(x[np.argmin((X - (x0 + k[1])) ** 2 + (Y - (y1 - k[0])) ** 2)]); res.setdefault(f'{a}..{z}', {})[cfg] = dict(sill=round(h, 2), at=xx, above=round(h - float(max(b[A], b[Z])), 2))
        for col, s in ((c, 20), (2, far)):
            if col == 2 and cfg == 'G3': continue
            k = ig + s // 10; R = 110; a = ax[r, col]; e = [x0, x0 + b.shape[1], y1 - b.shape[0], y1]; m = np.nanmin(b[int(y1 - Y[k]) - R:int(y1 - Y[k]) + R, int(X[k] - x0) - R:int(X[k] - x0) + R])
            im = a.imshow(b, extent=e, vmin=m, vmax=m + 3, cmap='viridis'); a.plot(X, Y, 'w-', lw=.7); a.set_xlim(X[k] - R, X[k] + R); a.set_ylim(Y[k] - R, Y[k] + R); a.set_xticks([]); a.set_yticks([])
            for t in range(k - 15, k + 16, 5): a.text(X[t], Y[t], f'{x[t]:+.0f}', color='w', fontsize=8)
            a.plot(X[ig], Y[ig], 'r*', ms=13); plt.colorbar(im, ax=a, shrink=.8, label='bed (m NAVD88), wet cells'); a.set_title(f"{st} {cfg}: {'at the gauge' if s == 20 else f'step near +{far} m'}", fontsize=10)
    J['sites'][st]['sill'] = res; print(st, json.dumps(res))
fig.suptitle('Bed the model used (labels: metres below the gauge; red star: station nearest the gauge point)', x=.01, ha='left'); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'maps.png'), dpi=75)
json.dump(J, open(os.path.join(HERE, 'control.json'), 'w', encoding='utf-8'), indent=1)
