# FloodSim/EXP-2026-149 as amended (A1, 9975211). CPU, DEV, a measurement on saved grids: no new model run, no gauge read.
# Per OSM bridge on the stem, 150 m above to 2 km below the gauge: ground hump, widths, wet area, head step, crossing-list
# entry, and a 1D estimate of the step a real opening would give. Plus the model ground across Red Clay's mapped weir.
#   python ana149.py <exp148 grid dir> <osm dir> <out dir> <commit>
import sys, os, json, math
import numpy as np, osmium
from shapely.geometry import LineString, Point
from pyproj import Transformer
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
GD, OSMD, OUT, COMMIT = sys.argv[1:5]; HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE)
PRJ = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); T = Transformer.from_crs(4326, 32618, always_xy=True)
SITES = [('01467048', 'RT-3 01467048 A area g100', '2026-12-18_201504', ['pennsylvania'], ['Pennypack Creek']),
         ('01480015', 'RT-3 01480015 A join tide area held', '2026-12-19_003752', ['delaware'], ['Red Clay Creek', 'White Clay Creek']),
         ('01408029', 'RT-3 01408029 A', '2026-12-17_192805', ['new-jersey'], ['Manasquan River']),
         ('01410784', 'RT-3 01410784 A peaks rising area', '2026-12-18_144048', ['new-jersey'], ['Great Egg Harbor River'])]
G = 9.81; CC, CE = 0.3, 0.5        # assumed contraction / expansion loss coefficients (typical bridge values)
PIER, YK = 0.10, 1.05              # assumed pier blockage of a real opening, Yarnell K (square-nosed)
SNAP, SEC, DS = 15, 80, 2.0        # thalweg search +-m, half section m, station step m
E148 = {a['site']: a for a in json.load(open(os.path.join(C8, 'exp148', 'out', 'exp148.json'), encoding='utf-8'))['A']}
r2 = lambda v, n=2: None if v is None or not np.isfinite(v) else round(float(v), n)

def osm_read(files, box):
    w, s, e, n = box; out = {}
    for nm in files:
        for o in osmium.FileProcessor(os.path.join(OSMD, nm + '-latest.osm.pbf')).with_locations().with_filter(osmium.filter.KeyFilter('waterway', 'bridge')):
            if not o.is_way(): continue
            p = [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
            if len(p) > 1 and any(w <= a <= e and s <= b <= n for a, b in p): out[o.id] = (LineString([T.transform(*q) for q in p]), dict(o.tags))
    return out
def chain(lines, pt=None):
    """join ways end to start (OSM waterways point downstream); the longest chain, or the one nearest pt"""
    L = [list(l.coords) for l in lines]; go = True
    while go:
        go = False
        for i in range(len(L)):
            for j in range(len(L)):
                if i != j and math.dist(L[i][-1], L[j][0]) < 1: L[i] += L[j][1:]; L.pop(j); go = True; break
            if go: break
    L = [LineString(l) for l in L]; return min(L, key=lambda l: l.distance(pt)) if pt is not None else max(L, key=lambda l: l.length)

res = {'experiment': 'FloodSim/EXP-2026-149', 'amendment': 'A1', 'commit': COMMIT, 'run_id': os.environ.get('SPARC_RUN_ID'), 'blind': False, 'bucket': 'DEV',
       'assumed': {'contraction': CC, 'expansion': CE, 'pier_blockage': PIER, 'yarnell_K': YK, 'deck_half_width_m': {'road/rail': 6, 'path': 2.5}}, 'sites': []}
for site, proj, run, files, names in SITES:
    tag = ''.join(c if c.isalnum() or c == '_' else '_' for c in proj); P = os.path.join(PRJ, proj); R = os.path.join(P, 'runs', run)
    g = json.load(open(os.path.join(GD, f'grid-{tag}.json'), encoding='utf-8')); nx, ny, d, f = g['nx'], g['ny'], g['cellM'], g['fine']
    z = np.fromfile(os.path.join(GD, f'grid-{tag}.z.bin'), '<f4').reshape(ny, nx); m = np.fromfile(os.path.join(GD, f'grid-{tag}.mask.bin'), 'u1').reshape(ny, nx) > 0
    def g1(n):
        h = dict(l.split() for l in open(os.path.join(R, 'grids', n + '.hdr')) if l.strip()); a = np.fromfile(os.path.join(R, 'grids', n + '.f32'), '<f4').reshape(int(h['nrows']), int(h['ncols']))
        a = a[np.ix_(np.arange(ny) * d + d // 2, np.arange(nx) * d + d // 2)]; return np.where((a > -999) & m, a, np.nan)
    dep, wse, spd, fin = g1('max_depth'), g1('max_wse'), g1('max_speed'), g1('final_depth'); wfin = np.where(fin > 0.05, z + fin, np.nan)
    pj = json.load(open(os.path.join(P, 'project.json'), encoding='utf-8')); st = json.loads(pj['inputs']['steadyTest']); gx, gy = json.load(open(os.path.join(P, 'rt1.json'), encoding='utf-8'))['gaugeXY']
    ex = json.load(open(os.path.join(GD, f'extra-{tag}.json'), encoding='utf-8')); W = osm_read(files, pj['area'])
    def stem(nm):   # Sicklerville's creek has no name in OSM: take the chain nearest the gauge
        q = [l for l, t in W.values() if t.get('waterway') in ('river', 'stream') and t.get('name') == nm]
        return chain(q) if q else chain([l for l, t in W.values() if t.get('waterway') in ('river', 'stream')], Point(gx, gy))
    L = stem(names[0])
    if len(names) > 1:
        L2 = stem(names[1]); s2 = L2.project(Point(L.coords[-1])); L = LineString(list(L.coords) + [c for c in L2.coords if L2.project(Point(c)) > s2 + 1])
    sg = L.project(Point(gx, gy)); S = np.arange(max(0, sg - 260), min(L.length - 1, sg + 2900), DS)
    off = np.arange(-SEC, SEC + 1, 2.0); n0 = len(S); Z = np.full((n0, len(off)), np.nan); WS, WF, DP, SP = (Z.copy() for _ in range(4))
    XY = np.array([L.interpolate(s).coords[0] for s in S])
    for k, s in enumerate(S):
        a, b = (np.array(L.interpolate(max(0, min(L.length, s + q))).coords[0]) for q in (-12, 12)); u = (b - a) / max(np.hypot(*(b - a)), 1e-9); p = XY[k] + np.outer(off, [-u[1], u[0]])
        i, j = ((p[:, 0] - f['x0']) / d).astype(int), ((f['y1'] - p[:, 1]) / d).astype(int); ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny); ok[ok] = m[j[ok], i[ok]]
        for A, B in ((Z, z), (WS, wse), (WF, wfin), (DP, dep), (SP, spd)): A[k, ok] = B[j[ok], i[ok]]
    core = np.abs(off) <= SNAP; inside = np.isfinite(Z[:, core]).any(1); cst = lambda A, q=None: np.array([np.nanmedian(v) if np.isfinite(v).any() else np.nan for v in A])
    thal = np.array([np.nanmin(v) if np.isfinite(v).any() else np.nan for v in Z[:, core]]); it = np.array([int(np.nanargmin(np.where(core, v, np.nan))) if np.isfinite(v[core]).any() else -1 for v in Z])
    def at(A, k):   # median over +-4 m of the thalweg
        if it[k] < 0: return np.nan
        v = A[k, max(0, it[k] - 2):it[k] + 3]; return np.nanmedian(v) if np.isfinite(v).any() else np.nan
    wt, wl = np.array([at(WS, k) for k in range(n0)]), np.array([at(WF, k) for k in range(n0)])
    def run_of(mask, c):
        if c < 0 or not mask[c]: return slice(0, 0)
        a = b = c
        while a > 0 and mask[a - 1]: a -= 1
        while b < len(mask) - 1 and mask[b + 1]: b += 1
        return slice(a, b + 1)
    wet = [run_of(np.nan_to_num(DP[k]) > 0.05, it[k]) for k in range(n0)]; top = np.array([2.0 * (q.stop - q.start) for q in wet]); area = np.array([2 * np.nansum(DP[k, q]) for k, q in enumerate(wet)])
    qsum = np.array([2 * np.nansum(DP[k, q] * np.nan_to_num(SP[k, q])) for k, q in enumerate(wet)]); chw = np.array([2.0 * (lambda q: q.stop - q.start)(run_of(np.nan_to_num(Z[k], nan=1e9) < thal[k] + 1, it[k])) for k in range(n0)])
    x = S - sg; qtop = max(q for q, _ in st['steps']); qlast = st['steps'][-1][0]; BR = []
    for wid, (l, t) in W.items():
        if t.get('bridge') in (None, 'no') or t.get('waterway') or not l.intersects(L): continue
        I = l.intersection(L); c = L.project(I if I.geom_type == 'Point' else I.centroid) - sg
        if not -150 <= c <= 2000: continue
        path = t.get('highway') in ('footway', 'path', 'cycleway', 'pedestrian', 'steps', 'track'); BR.append([c, t.get('name') or t.get('highway') or t.get('railway') or 'bridge', wid, l, 2.5 if path else 6.0])
    BR.sort(key=lambda b: b[0]); grp = []     # parallel ways (carriageways, footways beside a road) within 15 m = one crossing
    for b in BR:
        if grp and b[0] - grp[-1][-1][0] < 15: grp[-1].append(b)
        else: grp.append([b])
    dk = [np.array([any(b[3].distance(Point(p)) <= b[4] for b in G_) for p in XY]) for G_ in grp]; anyd = np.any(dk, 0) if dk else np.zeros(n0, bool); rows = []
    for G_, D in zip(grp, dk):
        c = float(np.mean([b[0] for b in G_])); D = D & (np.abs(x - c) < 40) & np.isfinite(thal)
        lab = ' / '.join(dict.fromkeys(b[1] for b in G_)); r = {'crossing': lab, 'osm_ways': [b[2] for b in G_], 'm_below_gauge': round(c)}
        if D.sum() < 2: r['note'] = 'outside the modelled area'; rows.append(r); continue
        x0, x1 = x[D].min(), x[D].max(); up = (x <= x0 - 30) & (x >= x0 - 60) & ~anyd; dn = (x >= x1 + 30) & (x <= x1 + 60) & ~anyd; nb = (up | dn) & np.isfinite(thal)
        med = lambda A, M: float(np.nanmedian(A[M])) if np.isfinite(A[M]).any() else np.nan; near = lambda A, v: float(np.nanmedian(A[np.abs(x - v) <= 3])) if np.isfinite(A[np.abs(x - v) <= 3]).any() else np.nan
        def step(A):
            h = near(A, x0 - 30) - near(A, x1 + 30); su, sd = [(-np.polyfit(x[M & np.isfinite(A)], A[M & np.isfinite(A)], 1)[0] if (M & np.isfinite(A)).sum() > 5 else np.nan) for M in (up, dn)]
            fr = np.nanmean([max(0, su), max(0, sd)]) * (x1 - x0 + 60) if np.isfinite([su, sd]).any() else np.nan; return h, fr
        h, fr = step(wt); hl, frl = step(wl); kb = np.nonzero(D)[0]; Ab, An = float(np.min(area[kb])), med(area, nb); Wb = float(np.min(chw[kb])); y = An / max(med(top, nb), 1)
        Qb = med(qsum, D); V0, Vb = Qb / An, Qb / Ab; pinch = max(0.0, (CC + CE) * (Vb ** 2 - V0 ** 2) / (2 * G)); Fr2 = V0 ** 2 / (G * y); om = V0 ** 2 / (2 * G) / y
        real = y * 2 * YK * (YK + 10 * om - 0.6) * (PIER + 15 * PIER ** 4) * Fr2; exs = h - fr
        cx = [(kd, round(math.hypot(ex['fine']['x0'] + c_['i'] + .5 - XY[kb].mean(0)[0], ex['fine']['y1'] - c_['j'] - .5 - XY[kb].mean(0)[1]))) for kd in ('closed', 'rises', 'culverts') for c_ in (ex['crossings'].get(kd) or [])]
        r.update(deck_m=[round(x0), round(x1)], hump_m=r2(med(thal, D) - med(thal, nb)), hump_max_m=r2(np.nanmax(thal[D]) - med(thal, nb)), channel_width_low_plus_1m={'under_min': r2(Wb, 0), 'neighbours': r2(med(chw, nb), 0)},
                 wet_top_width_top_step_m={'under_min': r2(top[kb].min(), 0), 'neighbours': r2(med(top, nb), 0), 'cap': 2 * SEC}, wet_area_m2={'under_min': r2(Ab, 0), 'neighbours': r2(An, 0), 'loss_pct': r2(100 * (1 - Ab / An), 0)},
                 section_flow_from_grid_m3s=r2(Qb, 0), head_step_top_m=r2(h), friction_part_m=r2(fr), excess_step_top_m=r2(exs), head_step_last_step_m=r2(hl), excess_step_last_m=r2(hl - frl),
                 est_1d_model_pinch_m=r2(pinch), est_1d_real_opening_m=r2(real), false_step_top_m=r2(exs - real), crossing_list_within_30m=[q for q in cx if q[1] <= 30])
        M_ = (x >= 0) & (x <= 2000) & np.isfinite(wt); slp = -np.polyfit(x[M_], wt[M_], 1)[0]; alt = h - slp * (x1 - x0 + 60)   # same step with the reach-average slope as friction
        r['false_step_3_ways_m'] = {'local_slope': r2(exs - real), 'reach_slope': r2(alt - real), 'energy_1d': r2(pinch - real)}
        rows.append(r)
    e = E148[site]['steps']; o = {'site': site, 'project': proj, 'run': run, 'top_q_m3s': qtop, 'last_q_m3s': qlast, 'e_by_step': [(s_['q_m3s'], s_['e_step_m']) for s_ in e], 'openDecks': st.get('openDecks'), 'channelN': st.get('channelN'),
         'build_channel_edits': {k: ex['channels'].get(k) for k in ('breaches', 'bridges', 'fills')}, 'crossings': rows}
    if site == '01480015':
        wl_ = [(l, i) for i, (l, t) in W.items() if t.get('waterway') in ('weir', 'dam')]; o['weir'] = []
        for l, i in wl_:
            if l.distance(L) > 30: continue
            c = L.project(l.centroid) - sg; b = lambda a, q: (x >= c + a) & (x <= c + q)
            o['weir'].append({'osm_way': i, 'm_below_gauge': round(c), 'ground_30_to_10m_above': r2(np.nanmedian(thal[b(-30, -10)]), 3), 'ground_at_line_max': r2(np.nanmax(thal[b(-6, 6)]), 3), 'ground_10_to_30m_below': r2(np.nanmedian(thal[b(10, 30)]), 3),
                              'wse_30m_above': r2(np.nanmedian(wt[b(-33, -27)]), 3), 'wse_30m_below': r2(np.nanmedian(wt[b(27, 33)]), 3)})
    res['sites'].append(o); print(json.dumps(o), flush=True)
    fig, ax = plt.subplots(2, 1, figsize=(13, 7.5), sharex=True, height_ratios=[3, 1.3]); ax[0].plot(x, thal, color='#8a6d3b', lw=1.2, label='creek bed (model 2 m ground, lowest cell)'); ax[0].plot(x, wt, color='#1f77b4', lw=1.6, label=f'water, {qtop:.0f} m3/s step (model, highest)')
    ax[0].plot(x, wl, color='#17a2b8', lw=1.1, ls='--', label=f'water, {qlast:.0f} m3/s step (model, last saved)'); ax[0].axvline(0, color='k', lw=0.8); ax[0].text(5, np.nanmin(thal), 'gauge', fontsize=8); ax[1].plot(x, chw, color='#555', lw=1)
    for r in rows:
        if 'deck_m' not in r: continue
        for a in ax: a.axvspan(r['deck_m'][0] - 1, r['deck_m'][1] + 1, color='orange', alpha=0.45)
        ax[0].text(r['m_below_gauge'], np.nanmax(wt) + 0.15, r['crossing'][:34], rotation=55, fontsize=7, va='bottom')
    for q in o.get('weir', []): ax[0].axvline(q['m_below_gauge'], color='red', ls=':'); ax[0].text(q['m_below_gauge'], np.nanmax(wt) + 0.15, 'mapped weir', rotation=55, fontsize=7, color='red')
    ax[0].set_ylim(np.nanmin(thal) - 0.3, np.nanmax(wt) + 2.6); ax[0].set_ylabel('m NAVD88'); ax[0].legend(fontsize=8, loc='lower left'); ax[1].set(ylabel='width (m), bed + 1 m', xlabel='distance below the gauge along the mapped creek (m)', ylim=(0, 80)); ax[0].set_xlim(-200, min(2050 if site != "01480015" else 2900, x[inside].max()))
    ax[0].set_title(f'{site} {names[0]} (DEV): MODEL ground and water; orange = bridge decks (OSM, ODbL)\nrun {run}, EXP-2026-149, commit {COMMIT}. Nothing here is observed.', fontsize=9); fig.tight_layout(); fig.savefig(os.path.join(OUT, f'exp149-{site}.png'), dpi=100); plt.close(fig)
json.dump(res, open(os.path.join(OUT, 'exp149.json'), 'w', encoding='utf-8'), indent=1); print('ALL_DONE')
