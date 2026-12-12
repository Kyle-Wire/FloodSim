# Review check A (11 Dec 2026): how far below the inflow line does the water surface settle? CPU only, finished G3 runs,
# top step (max_wse / max_depth / max_speed; the run fills at the top flow and then only steps down).
# Definitions, fixed before computing:
#   channel    the model's own channel line from ../control/control.py, every 10 m; chainage 0 = the inflow point
#   slope S(x) least-squares slope of the median-filtered water surface over a window of max(50 m, 3 x bankfull W)
#   S_reach    straight-line slope from the inflow to min(1500 m, 100 m short of the outlet)
#   L_su       first window centre where S is within 10 % of S_reach (coordinator's rule)
#   L_stay     the point after which S stays within 10 % all the way to the gauge (strict reading; none = never)
#   far10      share of windows beyond max(up, 500 m) that are within 10 %: if a settled reach rarely meets the test,
#              the test is reading the bed, not the inlet
#   L_mom      physics check: water entering with no momentum on a uniform bed speeds up as
#              u2/u2n = 1 - exp(-x / Lm), Lm = h^(4/3) / (2 g n^2); 95 % at 3 Lm (n 0.035, reach-median mean depth)
#   Fr, humps  Froude number (Q/A over the section), and depth in the first 50 m against the reach median
#   py -3 -W ignore spinup.py
import json, os, pickle, numpy as np
from scipy.ndimage import median_filter
HERE = os.path.dirname(os.path.abspath(__file__)); CT = os.path.join(HERE, '..', 'control', 'control.py')
src = open(CT, encoding='utf-8').read(); src = src[:src.index("with open(os.path.join(HERE, 'terms.csv')")].replace("['G3', 'G36-K1'] if s in", "['G3'] if s in")
ns = {'__file__': CT, '__name__': 'ctl'}; exec(compile(src, CT, 'exec'), ns); prof = ns['prof']; G, N = 9.81, .035; out = []
for site, st in ns['SITES']:
    p = prof[st + ' G3']; d, r = ns['newest'](site, 'G3'); rt = ns['load'](d + '/rt1.json'); X, Y = p['X'], p['Y']; ig = p['ig']; W = rt['bankfull']['W']
    q = ns['Transformer'].from_crs(4326, 32600 + rt['zone'], always_xy=True).transform(*rt['inflowAt']); i0 = int(np.argmin((X - q[0]) ** 2 + (Y - q[1]) ** 2)); off_in = float(np.hypot(X - q[0], Y - q[1]).min())
    x = p['x'] - p['x'][i0]; up = float(x[ig]); ok = np.isfinite(p['wse']); z = np.interp(x, x[ok], p['wse'][ok]); z = median_filter(z, 3, mode='nearest')
    win = max(50., 3 * W); h = win / 2; end = min(1500., float(x[-1]) - 100)
    m = (x >= 0) & (x <= end); Sr = -np.polyfit(x[m], z[m], 1)[0]; c = x[(x >= h) & (x <= end - h)]; S = np.array([-np.polyfit(x[k], z[k], 1)[0] for k in (np.abs(x - v) <= h + .1 for v in c)]); good = np.abs(S / Sr - 1) <= .1
    Lsu = float(c[good][0]) if good.any() else None; g = c <= up; stay = None
    if g.any() and good[g][-1]: b = np.nonzero(~good[g])[0]; stay = float(c[g][b[-1] + 1]) if len(b) else float(c[0])
    far = c > max(up, 500); T = p['T']; D = np.clip(p['wse'][:, None] - T, 0, None); A = np.nansum(D, 1); wd = np.isfinite(T).sum(1); mean = np.where(wd > 0, A / np.maximum(wd, 1), np.nan)
    sp, x0, y1, dx = ns['grid'](r, 'max_speed'); ny, nx = sp.shape; off = p['off']; tx, ty = np.gradient(X), np.gradient(Y); l = np.hypot(tx, ty); J = np.clip((y1 - (Y[:, None] + (tx / l)[:, None] * off)).astype(int), 0, ny - 1); I = np.clip((X[:, None] - (ty / l)[:, None] * off - x0).astype(int), 0, nx - 1)
    cs = slice(len(off) // 2 - p['hw'], len(off) // 2 + p['hw'] + 1); vmax = np.nanmax(sp[J, I][:, cs], 1); thal = p['wse'] - p['bed']; V = p['Q'] / np.where(A > 1, A, np.nan); Fr = V / np.sqrt(G * mean)
    rr = (x >= 0) & (x <= end); Hm = float(np.nanmedian(mean[rr])); Ht = float(np.nanmedian(thal[rr])); Lm = Ht ** (4 / 3) / (2 * G * N * N); near = (x >= 0) & (x <= 50)
    # extra head needed to bring the entering water up to speed: u^2/2g of the reach-median speed
    out.append(dict(site=site, state=st, errG3=round(p['err'], 3), up=round(up), up_plan=rt['upM'], inflow_off_line=round(off_in, 1), window=round(win), S_reach=round(float(Sr), 5), L_su=Lsu, up_over_Lsu=round(up / Lsu, 2) if Lsu else None, L_stay=stay, far10=round(float(good[far].mean()), 2) if far.any() else None,
        up10=round(float(good[g].mean()), 2) if g.any() else None, h_mean=round(Hm, 2), h_thalweg=round(Ht, 2), L_mom95=round(3 * Lm), up_over_Lmom95=round(up / (3 * Lm), 1), Fr_med=round(float(np.nanmedian(Fr[rr])), 2), Fr_gauge=round(float(np.nanmedian(Fr[ig - 2:ig + 3])), 2), depth_first50_over_reach=round(float(np.nanmedian(thal[near]) / Ht), 2),
        vmax_first50_over_reach=round(float(np.nanmedian(vmax[near]) / np.nanmedian(vmax[rr])), 2), vmax_gauge_over_reach=round(float(np.nanmedian(vmax[max(0, ig - 2):ig + 3]) / np.nanmedian(vmax[rr])), 2), velocity_head=round(float(np.nanmedian(V[rr])) ** 2 / 19.62, 3),
        prof=dict(x=x.round(1).tolist(), wse=z.round(3).tolist(), bed=[None if not np.isfinite(v) else round(float(v), 3) for v in p['bed']], vmax=[None if not np.isfinite(v) else round(float(v), 2) for v in vmax], c=c.round(1).tolist(), S=(S / Sr).round(3).tolist())))
    print({k: v for k, v in out[-1].items() if k != 'prof'}, flush=True)
json.dump(out, open(os.path.join(os.environ['TEMP'], 'reviewA.json'), 'w'))
