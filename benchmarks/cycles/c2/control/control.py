# Cycle 2, after G36 K 1: what holds the water up below the gauge? CPU only, reads finished runs and the caches.
# Long profile along the model's real channel (cheapest wet path, weight 1/depth^2, smoothed; the NHD stem runs up to
# 79 m off it), every 10 m: top-step water surface (max_wse), bed the model used (max_wse - max_depth, wet cells),
# 1 m lidar, wetted width, OSM crossings. Writes control.json, terms.csv and profiles.json (for chart.py).
#   py -3 -W ignore control.py
import csv, glob, json, math, os, numpy as np
from urllib.parse import parse_qs, urlparse
from pyproj import Transformer
from scipy.ndimage import gaussian_filter1d, label, median_filter
from scipy.optimize import brentq
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
P = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')); CACHE = os.path.join(ROOT, '.cache')
SITES = [('05063398', 'MN'), ('010965852', 'NH'), ('04276842', 'NY'), ('01452000', 'PA'), ('03202750', 'WV'), ('03431060', 'TN'), ('0242354750', 'AL'), ('09143000', 'CO'), ('06402430', 'SD'), ('10265150', 'CA')]
RUNS = {s: ['G3', 'G36-K1'] if s in ('05063398', '010965852', '04276842', '01452000') else ['G3'] for s, _ in SITES}
STEP = 10.0
load = lambda f: json.load(open(f, encoding='utf-8'))
def newest(site, cfg):
    d = os.path.join(P, f'C2 {site} {cfg}'); return d, sorted(x for x in glob.glob(d + '/runs/2*') if os.path.exists(x + '/rt2-score.json'))[-1]
def grid(r, n):
    h = dict(l.split() for l in open(f'{r}/grids/{n}.hdr').read().strip().splitlines()); nx, ny, dx = int(h['ncols']), int(h['nrows']), float(h['cellsize'])
    z = np.fromfile(f'{r}/grids/{n}.f32', '<f4').reshape(ny, nx); return np.where(z > -1000, z, np.nan), float(h['xllcorner']), float(h['yllcorner']) + ny * dx, dx
META = []
for f in glob.glob(CACHE + '/*.json'):
    try: META.append((load(f).get('url', ''), f[:-5]))
    except Exception: pass
WAYS = {}
for u, f in META:
    if 'overpass' not in u and 'interpreter' not in u: continue
    try: j = load(f)
    except Exception: continue
    for e in j.get('elements', []):
        t = e.get('tags', {})
        if len(e.get('geometry') or []) > 1 and (t.get('highway') or t.get('railway') or t.get('waterway') in ('dam', 'weir') or t.get('man_made') == 'bridge'): WAYS[e['id']] = (t, [(p['lon'], p['lat']) for p in e['geometry']])
def lidar(zone, x0, y1, nx, ny):
    out = np.full((ny, nx), np.nan, 'f4'); X = x0 + .5 + np.arange(nx); Y = y1 - .5 - np.arange(ny); ts = []
    for u, f in META:
        if '3DEPElevation' not in u or 'exportImage' not in u: continue
        q = parse_qs(urlparse(u).query); b = [float(v) for v in q['bbox'][0].split(',')]; n = [int(v) for v in q['size'][0].split(',')]
        if int(q.get('bboxSR', ['0'])[0]) != 32600 + zone or b[0] >= X[-1] or b[2] <= X[0] or b[1] >= Y[0] or b[3] <= Y[-1] or os.path.getsize(f) < n[0] * n[1] * 4: continue
        ts.append(((b[2] - b[0]) / n[0], b, n, f))
    for dx, b, n, f in sorted(ts, key=lambda t: -t[0]):
        if dx > 2: continue # only the 1 m tiles: a 10 m fill must not pass as lidar
        z = np.fromfile(f, '<f4', n[0] * n[1]).reshape(n[1], n[0]); i = np.floor((X - b[0]) / dx).astype(int); j = np.floor((b[3] - Y) / ((b[3] - b[1]) / n[1])).astype(int)
        a, c = (i >= 0) & (i < n[0]), (j >= 0) & (j < n[1]); s = z[np.ix_(j[c], i[a])]; t = out[np.ix_(c, a)]; out[np.ix_(c, a)] = np.where(np.isfinite(s) & (s > -1000), s, t)
    return out
def channel(dp, stemrc):
    """cheapest path over the largest wet body, from the wet cell nearest the stem's first point to the one nearest its last"""
    ny, nx = dp.shape; wet = np.nan_to_num(dp) > .1; lb, _ = label(wet, np.ones((3, 3))); wet = lb == np.bincount(lb[lb > 0]).argmax()
    ids = np.full(dp.shape, -1); J, I = np.nonzero(wet); ids[J, I] = np.arange(len(J)); c = 1 / (dp + .05) ** 2; r_, c_, v_ = [], [], []
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a, b = J + dj, I + di; ok = (a < ny) & (b < nx) & (b >= 0); ok[ok] &= wet[a[ok], b[ok]]
        r_.append(ids[J[ok], I[ok]]); c_.append(ids[a[ok], b[ok]]); v_.append((c[J[ok], I[ok]] + c[a[ok], b[ok]]) / 2 * math.hypot(dj, di))
    n = len(J); G = coo_matrix((np.concatenate(v_), (np.concatenate(r_), np.concatenate(c_))), shape=(n, n)).tocsr()
    near = lambda p: int(np.argmin((J - p[0]) ** 2 + (I - p[1]) ** 2)); s, k = near(stemrc[0]), near(stemrc[-1]); _, pr = dijkstra(G, directed=False, indices=s, return_predecessors=True); o = [k]
    while o[-1] != s: o.append(pr[o[-1]])
    o = np.array(o[::-1]); return J[o], I[o]
def smooth(v, k=3): return median_filter(v, k, mode='nearest')
def backwater(tr, off, z0, Q, dsx, nch, nfp, half, start=0):
    """1-D standard step up from the last station: tr = ground on each transect, stage z0 there; critical depth as the floor"""
    ns = len(tr); w = np.full(ns, np.nan); n = np.where(np.abs(off) <= half, nch, nfp)
    def hyd(i, z): h = np.clip(z - tr[i], 0, None); h = np.where(np.isfinite(h), h, 0); A = h.sum(); return A, (h ** (5 / 3) / n).sum(), max(1, (h > 0).sum())
    def crit(i):
        b = np.nanmin(tr[i]); f = lambda z: Q * Q * hyd(i, z)[2] / (9.81 * max(hyd(i, z)[0], 1e-6) ** 3) - 1; return brentq(f, b + .02, b + 12)
    w[-1] = max(z0, crit(ns - 1))
    for i in range(ns - 2, start - 1, -1):
        A, K, _ = hyd(i + 1, w[i + 1]); E = w[i + 1] + (Q / A) ** 2 / 19.62; s1 = (Q / K) ** 2; zc = crit(i)
        def f(z): A, K, _ = hyd(i, z); return z + (Q / A) ** 2 / 19.62 - E - .5 * (s1 + (Q / K) ** 2) * dsx
        w[i] = zc if f(zc) >= 0 else brentq(f, zc, zc + 15)
    return w
prof, rows, info = {}, [], {}
for site, st in SITES:
    d3, r3 = newest(site, 'G3'); rt = load(d3 + '/rt1.json'); tf = Transformer.from_crs(4326, 32600 + rt['zone'], always_xy=True); U = lambda a: [tf.transform(x, y) for x, y in a]
    stem = U(rt['stemLL']); W0 = rt['bankfull']['W']; info[st] = {'site': site, 'bankfullW': W0}
    for cfg in RUNS[site]:
        _, r = newest(site, cfg); w, x0, y1, dx = grid(r, 'max_wse'); dp = grid(r, 'max_depth')[0]; ny, nx = w.shape; bed = np.where(dp > .02, w - dp, np.nan)
        if cfg == 'G3': # one line per site, so the variants share chainage
            inn = [p for p in stem if 0 <= y1 - p[1] < ny and 0 <= p[0] - x0 < nx]; J, I = channel(dp, [(y1 - p[1], p[0] - x0) for p in inn])
            X, Y = gaussian_filter1d(x0 + I + .5, 12), gaussian_filter1d(y1 - J - .5, 12); s = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]; g = np.arange(0, s[-1], STEP); X, Y = np.interp(g, s, X), np.interp(g, s, Y)
            tx, ty = np.gradient(gaussian_filter1d(X, 2)), np.gradient(gaussian_filter1d(Y, 2)); l = np.hypot(tx, ty); nxv, nyv = -ty / l, tx / l; L = lidar(rt['zone'], x0, y1, nx, ny)
            ig = int(np.argmin((X - rt['gaugeXY'][0]) ** 2 + (Y - rt['gaugeXY'][1]) ** 2)); x = g - g[ig]
            cr = []
            for wid, (t, ll) in WAYS.items():
                q = np.array(U(ll)) if abs(ll[0][0] - rt['gauge'][0]) < .08 and abs(ll[0][1] - rt['gauge'][1]) < .08 else None
                if q is None: continue
                for a, b in zip(q[:-1], q[1:]): # segment-segment crossings with the line
                    p1, p2 = np.c_[X[:-1], Y[:-1]], np.c_[X[1:], Y[1:]]; e, f = p2 - p1, b - a; den = e[:, 0] * f[1] - e[:, 1] * f[0]; den = np.where(abs(den) < 1e-9, np.nan, den); h = a - p1
                    u, v = (h[:, 0] * f[1] - h[:, 1] * f[0]) / den, (h[:, 0] * e[:, 1] - h[:, 1] * e[:, 0]) / den
                    for k in np.nonzero((u >= 0) & (u < 1) & (v >= 0) & (v <= 1))[0]: cr.append({'x': round(float(x[k]) + 5), 'kind': t.get('highway') or t.get('railway') or t.get('waterway') or 'bridge', 'name': t.get('name'), 'bridge': t.get('bridge'), 'osm': wid})
            info[st]['crossings'] = cr = sorted(cr, key=lambda c: c['x']); off = np.arange(-120, 121)
        TJ = np.clip(np.floor(y1 - (Y[:, None] + nyv[:, None] * off)).astype(int), 0, ny - 1); TI = np.clip(np.floor(X[:, None] + nxv[:, None] * off - x0).astype(int), 0, nx - 1)
        T, TW, TL = bed[TJ, TI], np.where(dp[TJ, TI] > .05, w[TJ, TI], np.nan), L[TJ, TI]; c = len(off) // 2; hw = int(max(6, W0 / 2))
        # keep the wetted run that touches the channel centre
        for k in range(len(X)):
            ok = np.isfinite(T[k]); near = np.nonzero(ok[c - hw:c + hw + 1])[0]
            if not len(near): T[k] = np.nan; continue
            m = c - hw + near[np.argmin(T[k][c - hw:c + hw + 1][near])]; a = b = m
            while a > 0 and ok[a - 1]: a -= 1
            while b < len(off) - 1 and ok[b + 1]: b += 1
            T[k][:a] = np.nan; T[k][b + 1:] = np.nan; TW[k][:a] = np.nan; TW[k][b + 1:] = np.nan
        cs = slice(c - hw, c + hw + 1); wse = np.nanmedian(TW[:, cs], 1); b = np.nanmin(T[:, cs], 1); lid = np.nanmin(TL[:, cs], 1); wid = np.isfinite(T).sum(1).astype(float)
        if cfg == 'G3': lidG, bG3 = lid, b
        sc = load(r + '/rt2-score.json'); hi = [m['e'] for m in sc['measurements'] if m.get('band') == 'high' and m.get('e') is not None]; err = float(np.mean(hi))
        prof[f'{st} {cfg}'] = dict(x=x, X=X, Y=Y, wse=wse, bed=b, lidar=lid, width=wid, T=T, ig=ig, off=off, hw=hw, Q=sc['levels'][0]['qGauge'], top=rt['hTop'], scored=sc['levels'][0]['z'], err=err)
        # terms: nothing below uses the measured stage except r
        fit = np.abs(x) <= 300; sl = max(1e-4, -np.polyfit(x[fit & np.isfinite(bG3)], bG3[fit & np.isfinite(bG3)], 1)[0]); gb = float(np.nanmedian(b[ig - 2:ig + 3])); depth = float(np.nanmedian(wse[ig - 1:ig + 2]) - gb); lbw = depth / sl
        dn = (x > 0) & (x <= lbw); line = gb - sl * x; ex = smooth(b) - line; kh = np.nanargmax(np.where(dn, ex, -9)); hump = max(0., float(ex[kh])); ws = smooth(wid); wg = float(np.median(wid[ig - 1:ig + 2])); km = np.nanargmin(np.where(dn, ws, 1e9)); wm = float(ws[km])
        lout = float(x[-1]); e = min(lbw, lout); m = (x >= 0) & (x <= e) & np.isfinite(b); sd = max(1e-4, -np.polyfit(x[m], b[m], 1)[0]); nc = []
        for q in cr:
            if 0 < q['x'] <= lbw and q['kind'] not in ('footway', 'path', 'cycleway', 'steps') and all(abs(q['x'] - v) > 25 for v in nc): nc.append(q['x'])
        rows.append(dict(site=site, state=st, variant=cfg, r=-err, depth_m=depth, slope=sl, l_bw=lbw, hump_m=hump, hump_at_m=float(x[kh]), sill_head=hump / depth, w_gauge=wg, w_min_down=wm, w_min_at_m=float(x[km]), constriction=math.log(wg / wm), n_cross_down=len(nc), l_out_m=lout, outlet_near=math.exp(-lout / lbw), s_down=sd, slope_break=math.log(sl / sd), l_bw_past_outlet=lbw > lout))
with open(os.path.join(HERE, 'terms.csv'), 'w', newline='') as f:
    wr = csv.DictWriter(f, rows[0]); wr.writeheader(); [wr.writerow({k: (round(v, 5) if isinstance(v, float) else v) for k, v in q.items()}) for q in rows]
import pickle; pickle.dump((prof, rows, info), open(os.path.join(os.environ['TEMP'], 'control.pkl'), 'wb'))
if __name__ == '__main__':
    for q in rows: print(' '.join(f'{k}={round(v, 4) if isinstance(v, float) else v}' for k, v in q.items() if k != 'site'))
    for k in ('MN', 'NH', 'NY'): print(k, [(c['x'], c['kind'], c['name'], c['bridge']) for c in info[k]['crossings']])
