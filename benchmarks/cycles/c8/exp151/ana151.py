# FloodSim/EXP-2026-151 (d07c8c81). CPU, DEV, saved grids only. Pennypack 01467048: what holds the model's water up below the gauge?
# Profiles along the mapped creek at the top step (max_wse) and the lowest step (final depth, the run's last step); flagged flat
# reaches and drops; a 1D standard-step model calibrated to reproduce each 2D profile, then re-run with each spot's head removed.
#   python ana151.py <grid dir> <osm dir> <out dir> <commit> [run id]
import sys, os, json, math
import numpy as np
from scipy.ndimage import median_filter, uniform_filter1d
GD, OSMD, OUT, COMMIT = sys.argv[1:5]; RID = sys.argv[5] if len(sys.argv) > 5 else None; HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE); keep = (OUT, COMMIT); os.makedirs(OUT, exist_ok=True)
s9 = open(os.path.join(C8, 'exp149', 'ana149.py'), encoding='utf-8').read(); _f = __file__; __file__ = os.path.join(C8, 'exp149', 'ana149.py'); sys.argv = ['x', GD, OSMD, OUT, COMMIT]
exec(s9[:s9.index("res = {'experiment'")]); __file__ = _f; OUT, COMMIT = keep; S9 = SITES[0]; site, proj, run, files, names = S9
body = s9[s9.index("for site, proj, run, files, names in SITES:"):s9.index("    x = S - sg; qtop")]
def swap(s, a, b): assert s.count(a) == 1, a; return s.replace(a, b)
body = swap(body, "min(L.length - 1, sg + 2080)" if "sg + 2080" in body else "min(L.length - 1, sg + 2900)", "L.length - 1"); SEC, DS = 160, 2.0; SITES = [S9]; exec(body)      # creek to its end, +-160 m
x = S - sg; n = np.fromfile(os.path.join(GD, f'grid-{tag}.n.bin'), '<f4').reshape(ny, nx); N = np.full(Z.shape, np.nan)
for k, s in enumerate(S):
    a, b = (np.array(L.interpolate(max(0, min(L.length, s + q))).coords[0]) for q in (-12, 12)); u = (b - a) / max(np.hypot(*(b - a)), 1e-9); p = XY[k] + np.outer(off, [-u[1], u[0]])
    i, j = ((p[:, 0] - f['x0']) / d).astype(int), ((f['y1'] - p[:, 1]) / d).astype(int); ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny); ok[ok] = m[j[ok], i[ok]]; N[k, ok] = n[j[ok], i[ok]]
good = np.isfinite(wt) & np.isfinite(wl) & (x >= -150); kend = int(np.nonzero(good)[0].max()); k0 = int(np.nonzero(good)[0].min()); R_ = slice(k0, kend + 1); X = x[R_]; ZZ, NN, TH = Z[R_], N[R_], thal[R_]; it_ = it[R_]
fillv = lambda v: np.interp(X, X[np.isfinite(v)], v[np.isfinite(v)]); bed = uniform_filter1d(median_filter(fillv(TH), 15, mode='nearest'), 5, mode='nearest')
steps = st['steps']; Qs = {'top': max(q for q, _ in steps), 'low': steps[-1][0]}; H = {k: median_filter(fillv(w[R_]), 9, mode='nearest') for k, w in (('top', wt), ('low', wl))}; kg = int(np.argmin(np.abs(X)))
def geom(k, h):
    """conveyance, area, width of the wet strip joined to the creek at station k"""
    zs = ZZ[k]; c = it_[k]
    if c < 0: return np.nan, np.nan, np.nan
    ok = np.isfinite(zs) & (zs < h)
    if not ok[c]: return 1e-6, 1e-6, 0.0
    a = b = c
    while a > 0 and ok[a - 1]: a -= 1
    while b < len(zs) - 1 and ok[b + 1]: b += 1
    q = slice(a, b + 1); dd = h - zs[q]; return float(np.sum(2 * dd ** (5 / 3) / NN[k, q])), float(np.sum(2 * dd)), 2.0 * (b - a + 1)
def touches(k, h):      # the wet strip ends at a cell outside the model (or a wall cell), not at dry ground
    zs = ZZ[k]; c = it_[k]; ok = np.isfinite(zs) & (zs < h)
    if c < 0 or not ok[c]: return False
    a = b = c
    while a > 0 and ok[a - 1]: a -= 1
    while b < len(zs) - 1 and ok[b + 1]: b += 1
    return bool((a > 0 and not np.isfinite(zs[a - 1])) or (b < len(zs) - 1 and not np.isfinite(zs[b + 1])))
HG = np.arange(0.1, 9.01, 0.1); st10 = np.arange(0, len(X), 5); st10 = st10[it_[st10] >= 0]; st10 = np.unique(np.append(st10, kg)); xs = X[st10]      # 10 m stations
TAB = np.array([[geom(k, bed[k] + dh) for dh in HG] for k in st10]); Kf = lambda a, h, c=0, T=None: float(np.interp(h - bed[st10[a]], HG, (TAB if T is None else T)[a, :, c]))
CR = np.abs(off[None, :] - off[np.maximum(it_, 0)][:, None]) <= 12; CR &= ZZ < TH[:, None] + 1.5      # creek cells: within 12 m of the low, < 1.5 m above it
N0 = NN; NN = np.where(CR, np.minimum(NN, 0.045), NN); TABC = np.array([[geom(k, bed[k] + dh) for dh in HG] for k in st10]); NN = N0
def slopes(key):      # friction slope of the 2D profile between stations; the 1D conveyance is scaled to it
    h = H[key][st10]; q = Qs[key]; E = h + np.array([(q / Kf(a, h[a], 1)) ** 2 / (2 * G) for a in range(len(h))]); return h, E, np.maximum((h[:-1] - h[1:]) / np.diff(xs), 2e-5)
def march(key, Sx, scale=1.0, T=None):
    """standard step upstream from the 2D level at the end; Sx: calibrated slope per interval at the 2D level; slope scales as 1/K(h)^2"""
    h2 = H[key][st10]; h = h2.copy()
    for a in range(len(xs) - 2, -1, -1):
        dx = xs[a + 1] - xs[a]; K2 = 0.5 * (Kf(a, h2[a]) + Kf(a + 1, h2[a + 1])); lo, hi = h[a + 1], h[a + 1] + 5
        for _ in range(40):
            mid = (lo + hi) / 2; K1 = 0.5 * (Kf(a, mid, 0, T) + Kf(a + 1, h[a + 1], 0, T))
            if mid - h[a + 1] < dx * Sx[a] * scale * (K2 / max(K1, 1e-6)) ** 2: lo = mid
            else: hi = mid
        h[a] = (lo + hi) / 2
    return h
# ---- flags (proposal 3): water slope < 25 % of bed slope over >= 200 m; drops >= 0.2 m within 50 m
def merge(M):
    out, a = [], None
    for k, v in enumerate(np.append(M, False)):
        if v and a is None: a = k
        if not v and a is not None: out.append((a, k - 1)); a = None
    return out
fit = lambda v, a, b: -np.polyfit(X[a:b], v[a:b], 1)[0]; w200, w50 = 100, 25; flags = []
for key in H:
    M = np.zeros(len(X), bool)
    for a in range(kg, len(X) - w200, 5):
        sb, sw = fit(bed, a, a + w200 + 1), fit(H[key], a, a + w200 + 1)
        if sb > 0 and sw < 0.25 * sb: M[a:a + w200 + 1] = True
    flags += [dict(kind='flat', step=key, x0=float(X[a]), x1=float(X[b]), water_slope=float(f'{fit(H[key], a, b + 1):.2e}'), bed_slope=float(f'{fit(bed, a, b + 1):.2e}')) for a, b in merge(M)]
    D = H[key][kg:-w50] - H[key][kg + w50:]
    for a, b in merge(D >= 0.2):
        c = a + int(np.argmax(D[a:b + 1])); flags.append(dict(kind='drop', step=key, x0=float(X[kg + a]), x1=float(X[kg + b + w50]), steepest_50m_at=float(X[kg + c]), drop_50m=r2(D[c]), drop_whole=r2(H[key][kg + a] - H[key][kg + b + w50])))
spots = []          # drops of either step that overlap (or sit within 40 m) = one spot
for a, b in sorted((q['x0'], q['x1']) for q in flags if q['kind'] == 'drop'):
    if spots and a <= spots[-1][1] + 40: spots[-1][1] = max(b, spots[-1][1])
    else: spots.append([a, b])
osmx = []
for wid, (l, t) in W.items():
    kind = 'bridge ' + (t.get('name') or t.get('highway') or t.get('railway') or '') if t.get('bridge') not in (None, 'no') and not t.get('waterway') else t.get('waterway') if t.get('waterway') in ('weir', 'dam', 'waterfall', 'rapids', 'lock_gate') else 'culvert' if t.get('tunnel') == 'culvert' else None
    if kind and l.distance(L) < 5: I = l.intersection(L); c = L.project((I if not I.is_empty else l).centroid) - sg; osmx.append((round(c), kind.strip(), wid))
osmx.sort(); out = {'experiment': 'FloodSim/EXP-2026-151', 'commit': COMMIT, 'run_id': os.environ.get('SPARC_RUN_ID') or RID, 'bucket': 'DEV', 'site': site, 'run': run, 'q': Qs, 'creek_m_below_gauge_modelled': round(float(X[-1])), 'openDecks': st.get('openDecks'),
     'outlet_setup': {k: v for k, v in st.items() if k != 'steps'}, 'build_log': [q for q in (ex.get('log') or []) if any(w_ in str(q).lower() for w_ in ('bridge', 'fill', 'breach', 'channel', 'weir', 'dam', 'culvert', 'outlet', 'edge'))][:30], 'osm_on_creek': osmx, 'flags': flags, 'spots': []}
base, rem = {}, {}
for key in H:
    h2, E, Sx = slopes(key); b = march(key, Sx); base[key] = dict(h2=h2, Sx=Sx, h=b); raw = np.array([(Qs[key] / Kf(a, h2[a])) ** 2 for a in range(len(xs))]); below = (xs >= 0) & (xs <= 2500)
    out.setdefault('check', {})[key] = dict(gauge_2d=r2(h2[xs == X[kg]][0], 3), gauge_1d=r2(b[xs == X[kg]][0], 3), slope_2km_2d=float(f'{np.polyfit(xs[below], h2[below], 1)[0] * -1:.2e}'), slope_from_run_n_median=float(f'{np.median(raw[below]):.2e}'),
        froude_gauge=r2(Qs[key] / Kf(int(np.argmin(np.abs(xs))), h2[int(np.argmin(np.abs(xs)))], 1) / math.sqrt(G * Kf(int(np.argmin(np.abs(xs))), h2[int(np.argmin(np.abs(xs)))], 1) / max(1, Kf(int(np.argmin(np.abs(xs))), h2[int(np.argmin(np.abs(xs)))], 2)))))
ig = int(np.argmin(np.abs(xs)))
def removed(key, sp):
    B = base[key]; S2 = B['Sx'].copy(); mid = 0.5 * (xs[1:] + xs[:-1]); I = np.zeros(len(mid), bool)
    for a, b in sp: I |= (mid >= a) & (mid <= b)
    for a, b in sp:
        J = (mid >= a) & (mid <= b); nb = ((mid >= a - 150) & (mid < a) | (mid > b) & (mid <= b + 150)) & ~I; S2[J] = np.minimum(S2[J], np.median(S2[nb]) if nb.any() else 2e-5)
    return B['h'][ig] - march(key, S2)[ig], march(key, np.where(I, 2e-5, B['Sx']))[ig]
for a, b in spots:
    J = (X >= a) & (X <= b); nb = ((X >= a - 150) & (X < a - 10)) | ((X > b + 10) & (X <= b + 150)); r = dict(m_below_gauge=[round(a), round(b)])
    for key in H:
        g_ = np.array([geom(k, H[key][k]) for k in np.nonzero(J)[0][::3]]); gn = np.array([geom(k, H[key][k]) for k in np.nonzero(nb)[0][::3]]); V = Qs[key] / g_[:, 1]; Fr = V / np.sqrt(G * g_[:, 1] / np.maximum(g_[:, 2], 2)); l1, l2 = removed(key, [(a, b)])
        r[key] = dict(level_above=r2(H[key][J][0]), level_below=r2(H[key][J][-1]), head=r2(H[key][J][0] - H[key][J][-1]), width_min=r2(np.nanmin(g_[:, 2]), 0), width_neighbours=r2(np.nanmedian(gn[:, 2]), 0), area_min=r2(np.nanmin(g_[:, 1]), 0), area_neighbours=r2(np.nanmedian(gn[:, 1]), 0), speed_max=r2(np.nanmax(V)), froude_max=r2(np.nanmax(Fr)),
                      gauge_lower_if_like_neighbours=r2(l1), gauge_lower_if_all_head_gone=r2(base[key]['h'][ig] - l2))
    tr = np.interp(X, [a - 100, b + 100], [np.median(bed[(X >= a - 150) & (X < a - 50)]), np.median(bed[(X > b + 50) & (X <= b + 150)])]) if (X > b + 50).any() else bed
    ch = np.nanmedian(np.where(np.isfinite(ZZ[J]) & (ZZ[J] < TH[J][:, None] + 1), NN[J], np.nan)); fp = np.nanmedian(np.where((ZZ[J] >= TH[J][:, None] + 1) & (ZZ[J] < H['top'][J][:, None]), NN[J], np.nan)); edge = [k for k in np.nonzero(J)[0] if touches(k, H['top'][k])]
    r.update(bed_rise_above_trend_max=r2(np.max((bed - tr)[J])), bed_step_down=r2(np.median(bed[(X >= a - 60) & (X <= a)]) - np.median(bed[(X >= b) & (X <= b + 60)])), n_channel=r2(ch, 3), n_floodplain=r2(fp, 3), osm_within_30m=[q for q in osmx if a - 30 <= q[0] <= b + 30], sections_with_water_against_model_edge_or_wall=f'{len(edge)}/{int(J.sum())}'); out['spots'].append(r)
al = {k: removed(k, spots) for k in H}; out['all_spots_removed_like_neighbours'] = {k: r2(v[0]) for k, v in al.items()}; out['context_not_registered'] = {'whole creek, n x 0.8 (EXP-150 implied n 0.036 / 0.045), gauge lower by': {k: r2(base[k]['h'][ig] - march(k, base[k]['Sx'], 0.64)[ig]) for k in H}, 'n x 0.5': {k: r2(base[k]['h'][ig] - march(k, base[k]['Sx'], 0.25)[ig]) for k in H}}
out['context_not_registered']['creek cells capped at n 0.045'] = {k: r2(base[k]['h'][ig] - march(k, base[k]['Sx'], 1.0, TABC)[ig]) for k in H}
out['by_250m'] = []
for a in range(0, int(X[-1]), 250):
    J = (X >= a) & (X < a + 250); cr = N0[J][CR[J]]; tc = [touches(k, H['top'][k]) for k in np.nonzero(J)[0]]
    out['by_250m'].append(dict(m=a, creek_n_median=r2(np.nanmedian(cr), 3), creek_cells_n_over_0p07_pct=r2(100 * np.mean(cr[np.isfinite(cr)] > 0.07), 0), water_slope_top=float(f"{-np.polyfit(X[J], H['top'][J], 1)[0]:.2e}"), water_slope_low=float(f"{-np.polyfit(X[J], H['low'][J], 1)[0]:.2e}"), bed_slope=float(f'{-np.polyfit(X[J], bed[J], 1)[0]:.2e}'), water_against_edge_or_wall_pct=r2(100 * np.mean(tc), 0)))
out['pass_line'] = {'need': 'one spot: >= 0.7 m top AND >= 0.5 m low', 'spots_passing': [r['m_below_gauge'] for r in out['spots'] if r['top']['gauge_lower_if_like_neighbours'] >= 0.7 and r['low']['gauge_lower_if_like_neighbours'] >= 0.5], 'spots_passing_if_all_head_gone': [r['m_below_gauge'] for r in out['spots'] if r['top']['gauge_lower_if_all_head_gone'] >= 0.7 and r['low']['gauge_lower_if_all_head_gone'] >= 0.5]}
json.dump(out, open(os.path.join(OUT, 'exp151.json'), 'w', encoding='utf-8'), indent=1)
fig, ax = plt.subplots(3, 1, figsize=(14, 9.5), sharex=True, height_ratios=[3.2, 1.1, 1.1]); ax[0].plot(X, fillv(TH), color='#8a6d3b', lw=0.8, label='creek bed (model ground, lowest cell)'); GW = {k: np.array([geom(a, H[k][a]) for a in st10]) for k in H}
for key, c in (('top', '#1f77b4'), ('low', '#17a2b8')):
    ax[0].plot(X, H[key], color=c, lw=1.7, label=f'water at {Qs[key]:.0f} m3/s (model)'); ax[0].plot(xs, march(key, np.where(np.any([(0.5 * (xs[1:] + xs[:-1]) >= a) & (0.5 * (xs[1:] + xs[:-1]) <= b) for a, b in spots], 0) if spots else np.zeros(len(xs) - 1, bool), 2e-5, base[key]['Sx'])), color=c, lw=1, ls='--', label='same, with every flagged drop removed (1D estimate)')
    ax[1].plot(xs, GW[key][:, 2], color=c, lw=1); ax[2].plot(xs, Qs[key] / GW[key][:, 1], color=c, lw=1)
for a, b in spots:
    for q in ax: q.axvspan(a, b, color='#d62728', alpha=0.18)
for c, kd, _ in osmx:
    if X[0] <= c <= X[-1]: ax[0].axvline(c, color='orange', lw=1); ax[0].text(c, H['top'].max() + 0.2, kd[:30], rotation=55, fontsize=7)
ax[0].axvline(0, color='k', lw=0.8); ax[0].set_ylim(bed.min() - 0.4, H['top'].max() + 3); ax[0].set_ylabel('m NAVD88'); ax[0].legend(fontsize=8, loc='lower left'); ax[1].set(ylabel='wet width (m)', ylim=(0, 330)); ax[2].set(ylabel='mean speed (m/s)', ylim=(0, 3), xlabel='distance below the gauge along the mapped creek (m); red = flagged drop, orange = mapped bridge or weir')
ax[0].set_title(f'{site} Pennypack Creek (DEV), all MODEL, nothing observed. Run {run}, EXP-2026-151, commit {COMMIT}', fontsize=10); fig.tight_layout(); fig.savefig(os.path.join(OUT, 'exp151-01467048.png'), dpi=95); print('ALL_DONE')
