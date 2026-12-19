# FloodSim/EXP-2026-150 (4a7f416). CPU, DEV. USGS field width / area / velocity against the model's gauge section.
# (a) SAME LEVEL: the model's width and area below the measured level, on the run's own 2 m ground.
# (b) SAME FLOW: the model's level at that flow (its steps, linear in ln q, no extrapolation) and its mean speed Q / area there.
# Only measurements inside the step range (2 % tolerance). Extra: the same readings on every creek section within 150 m.
#   python ana150.py <usgs dir> <grid dir> <osm dir> <out dir> <commit>
import sys, os, json, math
import numpy as np
from scipy.stats import spearmanr
U, GD, OSMD, OUT, COMMIT = sys.argv[1:6]; HERE = os.path.dirname(os.path.abspath(__file__)); C8 = os.path.dirname(HERE); os.makedirs(OUT, exist_ok=True)
keep = (OUT, COMMIT); s9 = open(os.path.join(C8, 'exp149', 'ana149.py'), encoding='utf-8').read()
argv = sys.argv; sys.argv = ['x', GD, OSMD, OUT, COMMIT]; _f = __file__; __file__ = os.path.join(C8, 'exp149', 'ana149.py')
exec(s9[:s9.index("res = {'experiment'")]); SITES9 = SITES                      # osm_read, chain, constants
body = s9[s9.index("for site, proj, run, files, names in SITES:"):s9.index("    x = S - sg; qtop")]       # creek sections per site
s7 = open(os.path.join(C8, 'exp147', 'ana147.py'), encoding='utf-8').read(); ns7 = {'np': np, 'os': os, 'json': json, 'math': math, 'C8': C8, 'PRJ': PRJ}
exec(s7[s7.index("SITES = ["):s7.index("NBI = ")] + s7[s7.index("def steps_of"):s7.index("def h_for")], ns7); __file__ = _f; OUT, COMMIT = keep
FT, CFS, FT2 = 0.3048, 0.3048 ** 3, 0.3048 ** 2; num = lambda v: float(v) if v not in ('', None) else None
def under(h, zs, w, c):
    """width, area of the wet strip joined to the creek low, at level h"""
    ok = np.isfinite(zs) & (zs < h)
    if not ok[c]: return 0.0, 0.0
    a = b = c
    while a > 0 and ok[a - 1]: a -= 1
    while b < len(zs) - 1 and ok[b + 1]: b += 1
    q = slice(a, b + 1); return float(np.sum(w[q])), float(np.sum(w[q] * (h - zs[q])))
res = {'experiment': 'FloodSim/EXP-2026-150', 'commit': COMMIT, 'run_id': os.environ.get('SPARC_RUN_ID'), 'bucket': 'DEV', 'sites': []}
for S9 in SITES9:
    SITES = [S9]; exec(body); x = S - sg; s = next(q for q in ns7['SITES'] if q['site'] == site); n = np.fromfile(os.path.join(GD, f'grid-{tag}.n.bin'), '<f4').reshape(ny, nx)
    ch, zs, nn, w = ns7['section'](g, z, n, m); c = int(np.argmin(np.where(np.abs(ch) < 1e9, zs, 9e9))); steps = sorted(ns7['steps_of'](s)); lq = [math.log(a) for a, _ in steps]; lev = [b for _, b in steps]
    rt = json.load(open(os.path.join(P, 'rt1.json'), encoding='utf-8')); datum = rt['datum']
    gh = {}
    for q in json.load(open(os.path.join(U, f'{site}-gh.json'), encoding='utf-8'))['features']:
        p = q['properties']
        if p.get('parameter_code') == '00065' and num(p.get('value')) is not None and (p.get('unit_of_measure') or 'ft') == 'ft': gh.setdefault(p['field_visit_id'], []).append((p['time'], float(p['value'])))
    near = np.nonzero((np.abs(x) <= 150) & (it >= 0) & np.isfinite(wt))[0]; k0 = near[np.argmin(np.abs(x[near]))]; M2 = (x >= 0) & (x <= min(2000, np.nanmax(x[np.isfinite(wt)]))) & np.isfinite(wt); slope = float(-np.polyfit(x[M2], wt[M2], 1)[0])
    rows, why, raw = [], {}, []; ML = (np.abs(x) <= 150); sl = lambda A: float(-np.polyfit(x[ML & np.isfinite(A)], A[ML & np.isfinite(A)], 1)[0])
    from datetime import datetime as DT
    tt = lambda v: DT.fromisoformat(v.replace('Z', '+00:00')).timestamp()
    for q in json.load(open(os.path.join(U, f'{site}.json'), encoding='utf-8'))['features']:
        p = q['properties']; Q, W_, A_, V_ = (num(p['channel_' + k]) for k in ('flow', 'width', 'area', 'velocity'))
        if Q is None: continue
        Q *= CFS
        if not steps[0][0] * 0.98 <= Q <= steps[-1][0] * 1.02: continue
        def skip(r): why[r] = why.get(r, 0) + 1
        if None in (W_, A_, V_): skip('no width, area or speed'); continue
        if 'check' in (p['channel_name'] or '').lower(): skip('check measurement'); continue
        if not gh.get(p['field_visit_id']): skip('no gauge height for the visit'); continue
        G_ = gh[p['field_visit_id']]; t0, v0 = min(G_, key=lambda a: abs(tt(a[0]) - tt(p['time'])))
        W_, A_, V_ = W_ * FT, A_ * FT2, V_ * FT; ho = v0 * FT + datum; hm = float(np.interp(math.log(Q), lq, lev)); wa, aa = under(ho, zs, w, c); wb, ab = under(hm, zs, w, c); ra, rv = [], []
        for k in near:
            o_ = wt[k] - wt[k0]; _, a1 = under(ho + o_, Z[k], np.full(len(off), 2.0), it[k]); _, a2 = under(hm + o_, Z[k], np.full(len(off), 2.0), it[k]); ra.append(a1 / A_)
            if a2 > 0: rv.append(Q / a2 / V_)
        R_ = A_ / W_; wc = np.isfinite(zs) & (zs < ho) & (np.abs(np.arange(len(zs)) - c) * float(np.median(w)) < 15); nr = float(np.median(nn[wc])) if wc.any() else float(nn[c])
        raw.append((wa / W_, aa / A_, Q / ab / V_)); sneed = (Q * nr / (aa * (aa / wa) ** (2 / 3))) ** 2 if aa > 0 else None
        rows.append(dict(time=p['time'][:16], q_m3s=round(Q, 2), type=p['measurement_type'], place=f"{p['channel_location_distance']} {p['channel_location_distance_unit']} {p['channel_location_direction']}".strip(), gh_minutes_apart=round(abs(tt(t0) - tt(p['time'])) / 60), gh_readings=len(G_),
            observed=dict(level_m=round(ho, 3), width_m=round(W_, 1), area_m2=round(A_, 1), speed_ms=round(V_, 2), q_over_area=round(Q / A_, 2)), model_same_level=dict(width_m=round(wa, 1), area_m2=round(aa, 1)), model_same_flow=dict(level_m=round(hm, 3), width_m=round(wb, 1), area_m2=round(ab, 1), speed_ms=round(Q / ab, 2)),
            e_m=round(hm - ho, 2), width_ratio=round(wa / W_, 2), area_ratio=round(aa / A_, 2), speed_ratio=round(Q / ab / V_, 2), missing_bed_m=round((A_ - aa) / W_, 2), area_ratio_150m=[round(float(v), 2) for v in np.percentile(ra, [10, 50, 90])], speed_ratio_150m=[round(float(v), 2) for v in np.percentile(rv, [10, 50, 90])], run_n_at_section=round(nr, 3), slope_model_section_needs=None if sneed is None else float(f'{sneed:.2e}'), implied_n_at_model_slope=round(R_ ** (2 / 3) * math.sqrt(slope) / V_, 3)))
    rows.sort(key=lambda r: r['q_m3s']); md = lambda k: None if not rows else round(float(np.median([r[k] for r in rows])), 2)
    o = dict(site=site, run=run, e_median_verified_m=s['e_med'], datum_m=datum, step_range_m3s=[steps[0][0], steps[-1][0]], n_used=len(rows), skipped=why, model_water_slope_2km=float(f'{slope:.2e}'), model_water_slope_150m={'top_step': float(f'{sl(wt):.2e}'), 'last_step': float(f'{sl(wl):.2e}')}, median_unrounded=dict(zip(('width_ratio', 'area_ratio', 'speed_ratio'), [round(float(v), 4) for v in np.median(raw, 0)])), median={k: md(k) for k in ('e_m', 'width_ratio', 'area_ratio', 'speed_ratio', 'missing_bed_m')},
             area_ratio_150m_median=None if not rows else round(float(np.median([r['area_ratio_150m'][1] for r in rows])), 2), speed_ratio_150m_median=None if not rows else round(float(np.median([r['speed_ratio_150m'][1] for r in rows])), 2), implied_n_median=None if not rows else round(float(np.median([r['implied_n_at_model_slope'] for r in rows])), 3), measurements=rows)
    res['sites'].append(o); print(json.dumps({k: v for k, v in o.items() if k != 'measurements'}), flush=True)
    fig, ax = plt.subplots(1, 4, figsize=(17, 4.6)); qq = np.geomspace(steps[0][0], steps[-1][0], 60); hh = np.interp(np.log(qq), lq, lev); wa_ = np.array([under(h, zs, w, c) for h in hh]); q_ = [r['q_m3s'] for r in rows]
    for a, yo, ym, t in ((ax[0], [r['observed']['level_m'] for r in rows], hh, 'level (m NAVD88)'), (ax[1], [r['observed']['width_m'] for r in rows], wa_[:, 0], 'width (m)'), (ax[2], [r['observed']['area_m2'] for r in rows], wa_[:, 1], 'area (m2)'), (ax[3], [r['observed']['speed_ms'] for r in rows], qq / wa_[:, 1], 'mean speed (m/s)')):
        a.plot(qq, ym, color='#1f77b4', lw=2, label='model at the same flow'); a.plot(q_, yo, 'ko', ms=6, label='observed (USGS field measurement)'); a.set(title=t, xlabel='flow (m3/s)', xscale='log')
    ax[1].plot(q_, [r['model_same_level']['width_m'] for r in rows], 'x', color='#d62728', ms=7, label='model ground at the observed level'); ax[2].plot(q_, [r['model_same_level']['area_m2'] for r in rows], 'x', color='#d62728', ms=7, label='model ground at the observed level')
    for a in ax: a.legend(fontsize=7); a.set_ylim(bottom=None if a is ax[0] else 0)
    fig.suptitle(f"{site} {names[0]} (DEV): observed vs model at the gauge section; run {run}; EXP-2026-150, commit {COMMIT}; n = {len(rows)}", fontsize=10); fig.tight_layout(); fig.savefig(os.path.join(OUT, f'exp150-{site}.png'), dpi=90); plt.close(fig)
T_ = [o for o in res['sites'] if o['n_used']]; e_ = [o['e_median_verified_m'] for o in T_]; hit = [o['site'] for o in T_ if o['median_unrounded']['area_ratio'] <= 0.7 or o['median_unrounded']['speed_ratio'] <= 0.8]
res['pass_line'] = dict(sites_meeting_a_ratio=hit, area_le_0p7=[o['site'] for o in T_ if o['median_unrounded']['area_ratio'] <= 0.7], speed_le_0p8=[o['site'] for o in T_ if o['median_unrounded']['speed_ratio'] <= 0.8], spearman_area_vs_e=round(float(spearmanr([o['median']['area_ratio'] for o in T_], e_)[0]), 2), spearman_speed_vs_e=round(float(spearmanr([o['median']['speed_ratio'] for o in T_], e_)[0]), 2))
json.dump(res, open(os.path.join(OUT, 'exp150.json'), 'w', encoding='utf-8'), indent=1); print(json.dumps(res['pass_line'])); print('ALL_DONE')
