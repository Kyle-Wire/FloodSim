# FloodSim/EXP-2026-147 items 3(i)-(iii) (T1, CPU, DEV only; nothing fresh-scored, no new USGS read).
#  (i)  Manning conveyance of each site's gauge section on the solver's own 2 m bed and n (grid147.mjs): the factor k on n that
#       moves the model's step level to the observed level at the same flow, k = K(h_obs) / K(h_model) (fixed Q and slope).
#       Observed at a step flow = local fit of observed level on ln q over the verifier residual rows (committed tables).
#  (ii) Water surface (max_wse, the run's envelope = its highest step) and bed along the main channel from the gauge to the
#       outlet: slopes in 200 m windows, flat reaches, and what sits there (FHWA NBI bridge, held outlet, bed step).
#  (iii) Input budget at each step by normal depth through the section, slope set so the run's n gives the model level:
#       n x (1 +- 0.20), ground +- 0.15 m, step flow +- 5 %.
#   python ana147.py <grid dir> <out dir> <commit>
import sys, os, json, csv, math, glob, io
import numpy as np, requests
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from pyproj import Transformer
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
GD, OUT, COMMIT = sys.argv[1], sys.argv[2], sys.argv[3]; os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE); PRJ = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
SITES = [
 dict(site='01467048', name='Pennypack Creek', project='RT-3 01467048 A area g100', run='2026-12-18_201504', run_id='FLOOD-PHL-20261218-0027', e_med=1.43,
      res='exp144/01467048/verify/residuals.csv', meta='exp144/01467048/verify/residuals.meta.json', qcol='q', ocol='observed_m', mcol='model_m'),
 dict(site='01480015', name='Red Clay Creek', project='RT-3 01480015 A join tide area held', run='2026-12-19_003752', run_id='FLOOD-PHL-20261219-0007', e_med=0.62,
      res='exp144/01480015/verify/residuals.csv', meta='exp144/01480015/verify/residuals.meta.json', qcol='q', ocol='observed_m', mcol='model_m'),
 dict(site='01408029', name='Manasquan River', project='RT-3 01408029 A', run='2026-12-17_192805', run_id='EXP-139 scored run', e_med=0.20,
      res='exp139/score/residuals-01408029.csv', meta='exp139/score/score-01408029.json', qcol='q_m3s', ocol='observed_m', mcol='model_m'),
 dict(site='01410784', name='Great Egg Harbor R. (Sicklerville)', project='RT-3 01410784 A peaks rising area', run='2026-12-18_144048', run_id='EXP-144 scored run', e_med=0.17,
      res='exp144/01410784/verify/residuals.csv', meta='exp144/01410784/verify/residuals.meta.json', qcol='q_m3s', ocol='observed_level_m_navd88', mcol='model_level_m_navd88')]
NBI = 'https://geo.dot.gov/server/rest/services/Hosted/National_Bridge_Inventory/FeatureServer/0/query'
DN, DG, DQ = 0.20, 0.15, 0.05

def steps_of(s):
    j = json.load(open(os.path.join(C8, s['meta']), encoding='utf-8'))
    if 'model_steps_gauge_flow_level' in j: return [tuple(x) for x in j['model_steps_gauge_flow_level']]
    if 'model_steps' in j: return [tuple(x) for x in j['model_steps']]
    return [(x['q_m3s'], x['z_m']) for x in j['steps']]
def obs_rows(s):
    out = []
    for r in csv.DictReader(open(os.path.join(C8, s['res']), encoding='utf-8')):
        try: q, o = float(r[s['qcol']]), float(r[s['ocol']])
        except (ValueError, KeyError): continue
        out.append((q, o))
    return out
def obs_at(rows, q):
    """local linear fit of observed level on ln q over the rows within x1.6 of q (at least 4 rows, else the nearest 6)"""
    lq = math.log(q); near = [(math.log(a), b) for a, b in rows if q / 1.6 <= a <= q * 1.6]
    if len(near) < 4: near = sorted(((math.log(a), b) for a, b in rows), key=lambda t: abs(t[0] - lq))[:6]
    X = np.array([t[0] for t in near]); Y = np.array([t[1] for t in near])
    if np.ptp(X) < 1e-6: return float(Y.mean()), len(near), None
    b, a = np.polyfit(X, Y, 1); res = Y - (a + b * X); return float(a + b * lq), len(near), float(np.sqrt((res ** 2).sum() / max(len(near) - 2, 1)))

def section(g, z, n, m):
    nx, ny, d, f = g['nx'], g['ny'], g['cellM'], g['fine']; L = next(k for k, x in enumerate(g['lines']['defs']) if 'gauge' in x['name'].lower()); pts = []
    for q in g['lines']['faces']:
        if q['line'] != L: continue
        a = (q['i'] - 1, q['j']) if q['axis'] == 0 else (q['i'], q['j'] - 1); cs = []
        for i, j in (a, (q['i'], q['j'])):
            if 0 <= i < nx and 0 <= j < ny and m[j, i]: cs.append((float(z[j, i]), float(n[j, i])))
        if not cs: continue
        zz, nn = min(cs); x = f['x0'] + (q['i'] if q['axis'] == 0 else q['i'] + 0.5) * d; y = f['y1'] - (q['j'] + 0.5 if q['axis'] == 0 else q['j']) * d; pts.append((x, y, zz, nn))
    XY = np.array([(p[0], p[1]) for p in pts]); c0 = XY.mean(0); _, V = np.linalg.eigh(np.cov((XY - c0).T)); u = V[:, -1]
    ch = (XY - c0) @ u; o = np.argsort(ch); ch = ch[o]; zs = np.array([p[2] for p in pts])[o]; ns = np.array([p[3] for p in pts])[o]
    w = np.gradient(ch); w = np.clip(w, 0, 2 * d); return ch, zs, ns, w
def K(h, zs, ns, w, kn=1.0):
    dd = np.maximum(0.0, h - zs); return float(np.sum(w * dd ** (5 / 3) / (ns * kn)))
def h_for(Kt, zs, ns, w, kn=1.0):
    lo, hi = float(zs.min()) + 1e-4, float(zs.min()) + 30
    for _ in range(80):
        mid = (lo + hi) / 2
        if K(mid, zs, ns, w, kn) < Kt: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def grid1m(run, name):
    hd = dict(l.split() for l in open(os.path.join(run, 'grids', name + '.hdr')) if l.strip())
    a = np.fromfile(os.path.join(run, 'grids', name + '.f32'), '<f4').reshape(int(hd['nrows']), int(hd['ncols'])); a = np.where(a == -9999, np.nan, a); return a, hd
def nbi(zone, xs, ys):
    tr = Transformer.from_crs(32600 + zone, 4326, always_xy=True); lon, lat = tr.transform([min(xs) - 100, max(xs) + 100], [min(ys) - 100, max(ys) + 100])
    try:
        j = requests.get(NBI, params={'where': '1=1', 'geometry': f'{lon[0]},{lat[0]},{lon[1]},{lat[1]}', 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326, 'outSR': 32600 + zone,
                                     'spatialRel': 'esriSpatialRelIntersects', 'outFields': '*', 'returnGeometry': 'true', 'f': 'json'}, timeout=120, headers={'User-Agent': 'floodsim-bench'}).json()
        out = []
        for ft in j.get('features', []):
            a = ft['attributes']; su = a.get('service_un', a.get('service_under_042b', a.get('SERVICE_UND')))
            try: su = int(su)
            except Exception: su = None
            if su is not None and 5 <= su <= 9: out.append((ft['geometry']['x'], ft['geometry']['y'], a.get('features_d') or a.get('features_desc_006a') or a.get('FEATURES_DESC') or ''))
        return out, None
    except Exception as e: return [], repr(e)[:200]

def targets(g):
    """the run's outlet stage cells; where the warm-up solver has none (stage edge cells instead), the outlet-section line's cells"""
    if g.get('outlet') and g['outlet'].get('cells'): return list(g['outlet']['cells'])
    nx = g['nx']; L = next((k for k, x in enumerate(g['lines']['defs']) if 'outlet' in x['name'].lower()), None)
    return [q['j'] * nx + q['i'] for q in g['lines']['faces'] if q['line'] == L] if L is not None else []
def channel_path(g, z, m, dep, gx, gy):
    nx, ny, d, f = g['nx'], g['ny'], g['cellM'], g['fine']; wet = m.astype(bool) & np.isfinite(dep) & (dep > 0.05)
    J, I = np.nonzero(wet); ids = -np.ones((ny, nx), int); ids[J, I] = np.arange(len(J)); cst = 1.0 / (np.nan_to_num(dep) + 0.2); R, Cc, V = [], [], []
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a, b = J + dj, I + di; q = (a < ny) & (b < nx) & (b >= 0); q[q] &= wet[a[q], b[q]]; R.append(ids[J[q], I[q]]); Cc.append(ids[a[q], b[q]]); V.append((cst[J[q], I[q]] + cst[a[q], b[q]]) / 2 * math.hypot(dj, di) * d)
    Gm = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(Cc))), shape=(len(J),) * 2).tocsr()
    gi, gj = (gx - f['x0']) / d - 0.5, (f['y1'] - gy) / d - 0.5; r2 = (I - gi) ** 2 + (J - gj) ** 2; cand = np.nonzero(r2 <= (50 / d) ** 2)[0]
    s0 = int(cand[np.argmax(dep[J[cand], I[cand]])]) if len(cand) else int(np.argmin(r2))
    oc = [k for k in targets(g) if ids[k // nx, k % nx] >= 0]
    dist, pr = dijkstra(Gm, directed=False, indices=s0, return_predecessors=True); t = min((ids[k // nx, k % nx] for k in oc), key=lambda v: dist[v]) if oc else None
    if t is None or not np.isfinite(dist[t]): return None
    path = [t]
    while path[-1] != s0: path.append(pr[path[-1]])
    path = path[::-1]; pj, pi = J[path], I[path]; x = f['x0'] + (pi + 0.5) * d; y = f['y1'] - (pj + 0.5) * d; s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    return s, x, y, pj, pi

res = {'experiment': 'FloodSim/EXP-2026-147', 'items': '3(i)-(iii)', 'commit': COMMIT, 'run_id': os.environ.get('SPARC_RUN_ID'), 'bucket': 'DEV (all four, coordinator 2b0c632)',
       'uncertainty': {'n': f'x(1 +- {DN}) (assumed: the proposal states no n uncertainty)', 'ground': f'+- {DG} m (lidar)', 'flow': f'+- {DQ * 100:.0f} %'},
       'observed_from': 'verifier residual tables already committed (no new USGS read)', 'sites': []}
for s in SITES:
    tag = s['project'].replace(' ', '_').replace('-', '_'); tag = ''.join(c if c.isalnum() or c == '_' else '_' for c in s['project'])
    if not os.path.exists(os.path.join(GD, f'grid-{tag}.json')): print(s['site'], 'no grid', flush=True); res['sites'].append({'site': s['site'], 'error': 'no grid read'}); continue
    g = json.load(open(os.path.join(GD, f'grid-{tag}.json'), encoding='utf-8')); nx, ny = g['nx'], g['ny']
    z = np.fromfile(os.path.join(GD, f'grid-{tag}.z.bin'), '<f4').reshape(ny, nx); n = np.fromfile(os.path.join(GD, f'grid-{tag}.n.bin'), '<f4').reshape(ny, nx); m = np.fromfile(os.path.join(GD, f'grid-{tag}.mask.bin'), 'u1').reshape(ny, nx)
    rt1 = json.load(open(os.path.join(PRJ, s['project'], 'rt1.json'), encoding='utf-8')); gx, gy = rt1['gaugeXY']; zone = int(g['fine']['zone'])
    o = {k: s[k] for k in ('site', 'name', 'project', 'run', 'run_id')}; o['e_median_m'] = s['e_med']
    # (i)
    ch, zs, ns, w = section(g, z, n, m); rows = obs_rows(s); st = steps_of(s); ks = []
    for q, hm in st:
        ho, nobs, rse = obs_at(rows, q); Km, Ko = K(hm, zs, ns, w), K(ho, zs, ns, w); k = Ko / Km if Km > 0 else None
        wet = (hm - zs) > 0; nw = float(np.sum(w[wet] * (hm - zs[wet]) ** (5 / 3) * ns[wet]) / np.sum(w[wet] * (hm - zs[wet]) ** (5 / 3)))
        S = (q / Km) ** 2 if Km > 0 else None
        # (iii) budget by normal depth through the section with that S
        Kq = lambda qq: qq / math.sqrt(S)
        dn = [h_for(Kq(q), zs, ns, w, 1 + DN) - hm, h_for(Kq(q), zs, ns, w, 1 - DN) - hm]; dq = [h_for(Kq(q * (1 + DQ)), zs, ns, w) - hm, h_for(Kq(q * (1 - DQ)), zs, ns, w) - hm]
        dh = {'n': max(abs(x) for x in dn), 'ground': DG, 'flow': max(abs(x) for x in dq)}; tot = sum(v * v for v in dh.values())
        ks.append(dict(q_m3s=round(q, 3), model_level_m=round(hm, 3), observed_level_m=round(ho, 3), observed_fit_rows=nobs, observed_fit_rse_m=None if rse is None else round(rse, 3),
                       e_step_m=round(hm - ho, 3), observed_extrapolated=bool(q < min(a for a, _ in rows) / 1.05 or q > max(a for a, _ in rows) * 1.05), observed_depth_over_section_low_m=round(ho - float(zs.min()), 3), k_on_n=None if k is None else round(k, 3), n_conveyance_weighted=round(nw, 4), n_needed=None if k is None else round(nw * k, 4),
                       wet_width_m=round(float(np.sum(w[wet])), 1), slope_for_model_level=None if S is None else float(f'{S:.3e}'),
                       budget_dh_m={'n_plus20': round(dn[0], 3), 'n_minus20': round(dn[1], 3), 'flow_plus5': round(dq[0], 3), 'flow_minus5': round(dq[1], 3), 'ground': DG},
                       budget_var_share={k_: round(v * v / tot, 2) for k_, v in dh.items()}, n_minus20_over_e=None if abs(hm - ho) < 1e-3 else round(-dn[1] / (hm - ho), 2)))
    k0 = int(np.argmin(zs)); chn = np.abs(ch - ch[k0]) <= 15
    o['section'] = {'faces': int(len(zs)), 'low_m': round(float(zs.min()), 3), 'n_at_low': round(float(ns[k0]), 4), 'n_median_within_15m_of_low': round(float(np.median(ns[chn])), 4),
                    'n_share_of_wet_width_by_value_at_top_step': {str(round(float(v), 4)): round(float(np.sum(w[(ns == v) & (zs < max(x_[1] for x_ in st))]) / np.sum(w[zs < max(x_[1] for x_ in st)])), 3) for v in np.unique(ns[zs < max(x_[1] for x_ in st)])}, 'n_values_on_section': sorted({round(float(v), 4) for v in ns})[:12], 'width_m': round(float(ch[-1] - ch[0]), 1)}
    o['steps'] = ks; kk = [x['k_on_n'] for x in ks if x['k_on_n']]; o['k_median'] = round(float(np.median(kk)), 3) if kk else None
    # (ii)
    run = os.path.join(PRJ, s['project'], 'runs', s['run']); wse, hd = grid1m(run, 'max_wse'); dep, _ = grid1m(run, 'max_depth')
    d = g['cellM']; f = g['fine']; r0 = int(round((float(hd['yllcorner']) + int(hd['nrows']) - f['y1']) / -1)) if False else 0
    # sample the 1 m grids at each 2 m cell centre (grids share the solver origin)
    I2 = (np.arange(nx) * d + d / 2).astype(int); J2 = (np.arange(ny) * d + d / 2).astype(int); W2 = wse[np.ix_(J2, I2)]; D2 = dep[np.ix_(J2, I2)]
    P = channel_path(g, z, m, D2, gx, gy)
    if P is None: o['profile'] = {'error': 'no wet path from the gauge to the outlet cells'}
    else:
        sL, x, y, pj, pi = P; zb = z[pj, pi].astype(float); ws = W2[pj, pi].astype(float); win = 200.0; sl = []
        for a0 in np.arange(0, max(sL[-1] - win, 0) + 1, 100.0):
            q_ = (sL >= a0) & (sL <= a0 + win)
            if q_.sum() < 20: continue
            sw = -np.polyfit(sL[q_], ws[q_], 1)[0]; sb = -np.polyfit(sL[q_], zb[q_], 1)[0]; sl.append((a0, sw, sb))
        tot_ws = -np.polyfit(sL, ws, 1)[0]; tot_b = -np.polyfit(sL, zb, 1)[0]
        bridges, berr = nbi(zone, x, y); oc = np.array([((f['x0'] + (k % nx + 0.5) * d), (f['y1'] - (k // nx + 0.5) * d)) for k in targets(g)]) if targets(g) else np.zeros((0, 2))
        flats = []
        for a0, sw, sb in sl:
            if sw < max(1e-4, 0.3 * tot_ws):
                q_ = (sL >= a0) & (sL <= a0 + win); xm, ym = x[q_].mean(), y[q_].mean()
                what = [f'NBI bridge {round(math.hypot(bx - xm, by - ym))} m ({str(nm)[:40]})' for bx, by, nm in bridges if min(np.hypot(x[q_] - bx, y[q_] - by)) <= 60]
                if len(oc) and np.min(np.hypot(oc[:, 0] - xm, oc[:, 1] - ym)) <= 300: what.append('held outlet level / outlet section within 300 m')
                zq = zb[q_]; step = float(np.max(zq[:-10] - zq[10:])) if len(zq) > 12 else 0
                if step > 0.5: what.append(f'bed drop {step:.2f} m over ~20 m (weir/riffle/step)')
                what = [w_ for w_ in what if w_]
                flats.append(dict(from_m=round(a0), to_m=round(a0 + win), ws_slope=float(f'{sw:.2e}'), bed_slope=float(f'{sb:.2e}'), what=what or ['nothing found nearby']))
                if len(flats[-1]['what']) > 1: flats[-1]['what'] = [w_ for w_ in flats[-1]['what'] if w_ != 'nothing found nearby']
        merged = []
        for fl in flats:
            if merged and fl['from_m'] <= merged[-1]['to_m']: merged[-1]['to_m'] = fl['to_m']; merged[-1]['what'] = sorted(set(merged[-1]['what'] + fl['what']) - ({'nothing found nearby'} if len(set(merged[-1]['what'] + fl['what'])) > 1 else set()))
            else: merged.append(dict(fl))
        for fl in merged:  # a raised bed (embankment, deck or crossing in the ground) within 400 m below the flat reach
            q_ = (sL >= fl['from_m']) & (sL <= fl['to_m']); dn_ = (sL > fl['to_m']) & (sL <= fl['to_m'] + 400)
            if dn_.sum() > 5:
                base = float(np.median(zb[q_])); kmax = int(np.argmax(np.where(dn_, zb, -1e9))); hump = float(zb[kmax]) - base
                if hump > 1.0:
                    near = [f'NBI bridge {round(math.hypot(bx - x[kmax], by - y[kmax]))} m ({str(nm)[:40]})' for bx, by, nm in bridges if math.hypot(bx - x[kmax], by - y[kmax]) <= 100]
                    fl['bed_hump_below'] = dict(at_m=round(float(sL[kmax])), rise_m=round(hump, 2), top_m=round(float(zb[kmax]), 2), utm=[round(float(x[kmax]), 1), round(float(y[kmax]), 1)], wse_there_m=round(float(ws[kmax]), 2), near=near or ['no NBI bridge within 100 m'])
                    fl['what'] = sorted(set(fl['what'] + [f'raised bed +{hump:.1f} m at {round(float(sL[kmax]))} m (crossing/embankment in the ground?)']))
        rise = []
        for fl in merged:
            if fl['from_m'] > 2000: continue
            q_ = (sL >= fl['from_m']) & (sL <= fl['to_m']); sw = -np.polyfit(sL[q_], ws[q_], 1)[0] if q_.sum() > 5 else 0
            rise.append(round(max(0.0, (tot_ws - sw) * (fl['to_m'] - fl['from_m'])), 3))
        o['profile'] = dict(path_len_m=round(float(sL[-1]), 1), ws_slope_overall=float(f'{tot_ws:.2e}'), bed_slope_overall=float(f'{tot_b:.2e}'), wse_source='max_wse: the run envelope (its highest step)',
                            flat_reaches=merged, flat_within_2km_rough_backwater_m=rise, nbi_error=berr, n_bridges_in_box=len(bridges),
                            flat_rule='200 m window with water-surface slope < max(1e-4, 0.3 x the overall water-surface slope); rough backwater = (overall slope - reach slope) x reach length, for reaches starting within 2 km')
        # chart
        fig, ax = plt.subplots(1, 3, figsize=(16, 4.6))
        ax[0].plot(sL, zb, color='#8a6d3b', lw=0.8, label='bed (model 2 m ground)'); ax[0].plot(sL, ws, color='#1f77b4', lw=1.2, label='water surface (model max_wse, highest step)')
        for fl in merged:
            ax[0].axvspan(fl['from_m'], fl['to_m'], color='orange', alpha=0.25)
            if fl.get('bed_hump_below'): ax[0].annotate('raised bed', (fl['bed_hump_below']['at_m'], fl['bed_hump_below']['top_m']), fontsize=7, color='red')
        ax[0].set(xlabel='distance from gauge along channel (m)', ylabel='m NAVD88', title='(ii) gauge to outlet; orange = flat water surface'); ax[0].legend(fontsize=7)
        hmax = max(x_['model_level_m'] for x_ in ks); sel = zs < hmax + 1.5
        ax[1].fill_between(ch, zs, zs.min() - 0.5, color='#d9c9a3'); ax[1].plot(ch, zs, color='#8a6d3b', lw=0.8)
        for x_ in ks:
            ax[1].axhline(x_['model_level_m'], color='#1f77b4', lw=1); ax[1].axhline(x_['observed_level_m'], color='k', lw=1, ls='--')
        ax[1].set_ylim(zs.min() - 0.5, hmax + 1.5); lo_ = ch[np.argmin(zs)]; ax[1].set_xlim(lo_ - 150, lo_ + 150)
        ax[1].set(xlabel='across gauge section (m)', ylabel='m NAVD88', title='(i) gauge section: blue = model, dashed = observed (fit)')
        ax[2].bar([f"{x_['q_m3s']:.0f}" for x_ in ks], [x_['k_on_n'] or 0 for x_ in ks], color='#2ca02c'); ax[2].axhline(1, color='k', lw=0.8)
        ax[2].set(xlabel='step flow (m3/s)', ylabel='k on n to match observed', title='(i) factor on the run\'s n')
        fig.suptitle(f"{s['name']} {s['site']} (DEV): model vs observed; run {s['run']} ({s['run_id']}); FloodSim {COMMIT}; observed = verifier residual tables", fontsize=9)
        fig.tight_layout(); fig.savefig(os.path.join(OUT, f"exp147-{s['site']}.png"), dpi=110); plt.close(fig)
    res['sites'].append(o); print(s['site'], 'k', [x['k_on_n'] for x in ks], 'n', [x['n_conveyance_weighted'] for x in ks], '| flats', [(fl['from_m'], fl['to_m'], fl['what']) for fl in o.get('profile', {}).get('flat_reaches', [])][:6], flush=True)
json.dump(res, open(os.path.join(OUT, 'exp147.json'), 'w', encoding='utf-8'), indent=1, default=float)
print('ALL_DONE')
