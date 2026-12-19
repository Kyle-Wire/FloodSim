# FloodSim/EXP-2026-148 (T1, CPU, DEV). Reuses exp147/ana147.py's functions unchanged (sliced from its source).
#  (A) NLCD class and n of each site's gauge-section channel cells (within W_bf/2 of the section low, W_bf from EXP-146
#      bankfull146.json), then the T1 Manning level at each step flow with those cells at n 0.035 and 0.045, floodplain
#      unchanged, slope set so the run's own n gives the model level (as EXP-147 (iii)). Drop vs e (verifier residuals).
#  (B) Red Clay's raised strip (EXP-147, ~1.2 km below the gauge): the model ground with the OSM ways (osm148.py) and the
#      EXP-147 channel path, the build's crossing list, one picture.
#   python ana148.py <grid dir> <osm json> <out dir> <commit>
import sys, os, json, math
import numpy as np
GD, OSMJ, OUT, COMMIT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE)
src = open(os.path.join(C8, 'exp147', 'ana147.py'), encoding='utf-8').read()
GD147, OUT147, COMMIT147 = GD, OUT, COMMIT
exec(src[:src.index("GD, OUT, COMMIT = sys.argv[1], sys.argv[2], sys.argv[3]")])          # imports
GD, OUT, COMMIT = GD147, OUT147, COMMIT147
exec(src[src.index("HERE = os.path.dirname"):src.index("res = {'experiment'")].replace("HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE); ", ""))
HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE)
NLCD = {11: 'open water', 21: 'developed, open space', 22: 'developed, low', 23: 'developed, medium', 24: 'developed, high', 31: 'barren', 41: 'deciduous forest', 42: 'evergreen forest',
        43: 'mixed forest', 52: 'shrub', 71: 'grassland', 81: 'pasture', 82: 'crops', 90: 'woody wetlands', 95: 'emergent herbaceous wetlands', 0: 'none'}
BF = {r['site']: r for r in json.load(open(os.path.join(C8, 'exp146', 'bankfull146.json'), encoding='utf-8'))['sites']}

def section_cells(g, z, n, m, cls, cnx):
    """as ana147 section(), plus the 1 m NLCD class at the chosen cell's centre"""
    nx, ny, d, f = g['nx'], g['ny'], g['cellM'], g['fine']; L = next(k for k, x in enumerate(g['lines']['defs']) if 'gauge' in x['name'].lower()); pts = []
    for q in g['lines']['faces']:
        if q['line'] != L: continue
        a = (q['i'] - 1, q['j']) if q['axis'] == 0 else (q['i'], q['j'] - 1); cs = []
        for i, j in (a, (q['i'], q['j'])):
            if 0 <= i < nx and 0 <= j < ny and m[j, i]: cs.append((float(z[j, i]), float(n[j, i]), i, j))
        if not cs: continue
        zz, nn, ci, cj = min(cs); x = f['x0'] + (q['i'] if q['axis'] == 0 else q['i'] + 0.5) * d; y = f['y1'] - (q['j'] + 0.5 if q['axis'] == 0 else q['j']) * d
        k1 = (cj * d + d // 2) * cnx + (ci * d + d // 2); pts.append((x, y, zz, nn, int(cls[k1]) if 0 <= k1 < len(cls) else -1))
    XY = np.array([(p[0], p[1]) for p in pts]); c0 = XY.mean(0); _, V = np.linalg.eigh(np.cov((XY - c0).T)); u = V[:, -1]
    ch = (XY - c0) @ u; o = np.argsort(ch); ch = ch[o]; zs = np.array([p[2] for p in pts])[o]; ns = np.array([p[3] for p in pts])[o]; cl = np.array([p[4] for p in pts])[o]
    w = np.clip(np.gradient(ch), 0, 2 * d); return ch, zs, ns, w, cl

res = {'experiment': 'FloodSim/EXP-2026-148', 'commit': COMMIT, 'run_id': os.environ.get('SPARC_RUN_ID'), 'bucket': 'DEV', 'A': [], 'B': {}}
for s in SITES:
    tag = ''.join(c if c.isalnum() or c == '_' else '_' for c in s['project'])
    g = json.load(open(os.path.join(GD, f'grid-{tag}.json'), encoding='utf-8')); nx, ny = g['nx'], g['ny']; ex = json.load(open(os.path.join(GD, f'extra-{tag}.json'), encoding='utf-8'))
    z = np.fromfile(os.path.join(GD, f'grid-{tag}.z.bin'), '<f4').reshape(ny, nx); n = np.fromfile(os.path.join(GD, f'grid-{tag}.n.bin'), '<f4').reshape(ny, nx); m = np.fromfile(os.path.join(GD, f'grid-{tag}.mask.bin'), 'u1').reshape(ny, nx)
    cls = np.fromfile(os.path.join(GD, f'cls-{tag}.bin'), 'u1')
    ch, zs, ns, w, cl = section_cells(g, z, n, m, cls, ex['clsNx']); Wbf = BF[s['site']]['W_bf_m']; k0 = int(np.argmin(zs)); chan = np.abs(ch - ch[k0]) <= Wbf / 2
    cc = {}
    for c_, n_ in zip(cl[chan], ns[chan]): cc.setdefault(int(c_), set()).add(round(float(n_), 4))
    o = {'site': s['site'], 'name': s['name'], 'run': s['run'], 'W_bf_m': Wbf, 'channel_faces': int(chan.sum()),
         'channel_cells_class_n': {f'{k} {NLCD.get(k, "?")}': sorted(v) for k, v in sorted(cc.items())}, 'channel_n_median': round(float(np.median(ns[chan])), 4), 'steps': []}
    rows = obs_rows(s)
    for q, hm in steps_of(s):
        ho = obs_at(rows, q)[0]; Km = K(hm, zs, ns, w); S = (q / Km) ** 2; r = {'q_m3s': round(q, 3), 'model_level_m': round(hm, 3), 'observed_level_m': round(ho, 3), 'e_step_m': round(hm - ho, 3)}
        for nc in (0.035, 0.045):
            n2 = ns.copy(); n2[chan] = nc; h2 = h_for(q / math.sqrt(S), zs, n2, w)
            r[f'n{nc}'] = {'level_m': round(h2, 3), 'drop_m': round(hm - h2, 3), 'drop_over_e': None if abs(hm - ho) < 1e-3 else round((hm - h2) / (hm - ho), 2), 'new_e_m': round(h2 - ho, 3)}
        o['steps'].append(r)
    o['crossings_closed'] = [{k: c_.get(k) for k in ('name', 'kind', 'i', 'j', 'foot', 'crest', 'pond', 'length', 'road')} for c_ in ((ex.get('crossings') or {}).get('closed') or [])]
    o['channels'] = {k: v for k, v in (ex.get('channels') or {}).items() if k != 'list'}; o['crossing_log'] = ex.get('log', [])
    res['A'].append(o); print(s['site'], o['channel_cells_class_n'], [(x['q_m3s'], x['e_step_m'], x['n0.035']['drop_m'], x['n0.045']['drop_m']) for x in o['steps']], 'closed', len(o['crossings_closed']), flush=True)
    if s['site'] != '01480015': continue
    # (B) the strip
    run = os.path.join(PRJ, s['project'], 'runs', s['run']); dep, _ = grid1m(run, 'max_depth'); wse, _ = grid1m(run, 'max_wse'); d = g['cellM']; f = g['fine']
    I2 = (np.arange(nx) * d + d // 2); J2 = (np.arange(ny) * d + d // 2); D2 = dep[np.ix_(J2, I2)]; W2 = wse[np.ix_(J2, I2)]
    rt1 = json.load(open(os.path.join(PRJ, s['project'], 'rt1.json'), encoding='utf-8')); gx, gy = rt1['gaugeXY']; P = channel_path(g, z, m, D2, gx, gy); sL, px, py, pj, pi = P
    X0, Y0 = 444729.0, 4395523.0; osm = json.load(open(OSMJ, encoding='utf-8'))
    R_ = 400; i0, i1 = int((X0 - R_ - f['x0']) / d), int((X0 + R_ - f['x0']) / d); j0, j1 = int((f['y1'] - Y0 - R_) / d), int((f['y1'] - Y0 + R_) / d)
    sub = z[j0:j1, i0:i1]; ext = [f['x0'] + i0 * d, f['x0'] + i1 * d, f['y1'] - j1 * d, f['y1'] - j0 * d]
    cx = ex.get('crossings') or {}; fx = ex['fine']   # crossing i, j are on the 1 m fine grid
    near = []
    for kind in ('closed', 'rises', 'culverts'):
        for c_ in cx.get(kind) or []:
            xx, yy = fx['x0'] + (c_['i'] + 0.5) * fx['dx'], fx['y1'] - (c_['j'] + 0.5) * fx['dx']
            if math.hypot(xx - X0, yy - Y0) < R_: near.append(dict(list_=kind, dist_m=round(math.hypot(xx - X0, yy - Y0), 1), x=round(xx, 1), y=round(yy, 1), **{k: c_.get(k) for k in ('name', 'kind', 'foot', 'crest', 'pond', 'length', 'road', 'culvert')}))
    near.sort(key=lambda c_: c_['dist_m'])
    kh = int(np.argmin(np.hypot(px - X0, py - Y0))); prof = [(round(float(sL[k]), 1), round(float(z[pj[k], pi[k]]), 2), round(float(W2[pj[k], pi[k]]), 2), round(float(D2[pj[k], pi[k]]), 2)) for k in range(max(0, kh - 60), min(len(sL), kh + 60), 4)]
    river = [w_ for w_ in osm['ways'] if w_['tags'].get('waterway') in ('river', 'stream')]
    dr = min((min(math.hypot(x - X0, y - Y0) for x, y in w_['xy']) for w_ in river if w_['tags'].get('name') == 'Red Clay Creek'), default=None)
    res['B'] = {'strip_utm18n': [X0, Y0], 'osm_ways_within_400m': [{'id': w_['id'], 'min_dist_m': w_['min_dist_m'], 'tags': w_['tags']} for w_ in osm['ways']],
                'osm_red_clay_creek_line_distance_m': dr, 'build_crossing_list_within_400m': near, 'build_crossing_list_counts': {k: (len(cx.get(k)) if isinstance(cx.get(k), list) else cx.get(k)) for k in ('closed', 'rises', 'culverts', 'uphill', 'checked')}, 'build_crossings_red_clay_creek': [dict(list_=k, **{q: c_.get(q) for q in ('name', 'kind', 'i', 'j', 'foot', 'crest', 'pond', 'road')}) for k in ('closed', 'rises', 'culverts') for c_ in cx.get(k) or [] if 'Red Clay' in str(c_.get('name'))], 
                'path_profile_near_strip (s, bed, max_wse, max_depth)': prof, 'lidar_points': 'not cached on THE-COW for this spot (EXP-146 EPT cache holds only the 25 m around each gauge); not fetched',
                'osm_licence': osm['licence']}
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(9, 8)); im = ax.imshow(np.where(m[j0:j1, i0:i1] > 0, sub, np.nan), extent=ext, cmap='terrain', vmin=np.nanpercentile(sub, 2), vmax=np.nanpercentile(sub, 98)); fig.colorbar(im, ax=ax, label='model 2 m ground, m NAVD88')
    sty = {'waterway': ('#1f4fff', 1.6), 'railway': ('k', 2.0), 'highway': ('#d62728', 1.2)}
    for w_ in osm['ways']:
        key = next((k for k in sty if k in w_['tags']), None)
        if key is None: continue
        xy = np.array(w_['xy']); c_, lw = sty[key]; ax.plot(xy[:, 0], xy[:, 1], color=c_, lw=lw * (1.8 if w_['tags'].get('bridge') == 'yes' else 1), ls='--' if w_['tags'].get('bridge') == 'yes' else '-')
    inb = (px > ext[0]) & (px < ext[1]) & (py > ext[2]) & (py < ext[3]); ax.plot(px[inb], py[inb], color='cyan', lw=1, label='EXP-147 channel path (model)')
    ax.plot([X0], [Y0], 'o', mfc='none', mec='magenta', ms=18, mew=2, label='raised strip (EXP-147)')
    for c_ in near: ax.plot(c_['x'], c_['y'], 'x', color='orange', ms=10, mew=2); ax.annotate(f"{c_['list_']}: {c_['name']}", (c_['x'], c_['y']), fontsize=7, color='orange')
    ax.plot([], [], color='#1f4fff', label='OSM waterway'); ax.plot([], [], color='k', label='OSM railway'); ax.plot([], [], color='#d62728', label='OSM highway'); ax.plot([], [], ls='--', color='grey', label='OSM bridge=yes')
    if near: ax.plot([], [], 'x', color='orange', label='build crossing list (closed / rise / culvert)')
    ax.legend(fontsize=7, loc='lower left'); ax.set(xlabel='UTM 18N x (m)', ylabel='UTM 18N y (m)', xlim=ext[:2], ylim=ext[2:])
    ax.set_title(f"Red Clay 01480015 (DEV): model ground and OSM at the raised strip\nrun {s['run']}, FloodSim {COMMIT}; OSM (c) OpenStreetMap contributors, ODbL; modelled ground, not surveyed", fontsize=9)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, 'exp148-redclay-strip.png'), dpi=120); plt.close(fig)
json.dump(res, open(os.path.join(OUT, 'exp148.json'), 'w', encoding='utf-8'), indent=1, default=float)
print('ALL_DONE')
