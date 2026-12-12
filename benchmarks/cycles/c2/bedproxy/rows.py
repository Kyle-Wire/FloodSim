# P10 step 0: one row per DEV gauge -> rows.csv, coverage.json, and the coverage chart rows.png.
# Order: geo.py (lidar, survey, stem, land cover, bridges, lidar metadata), nwm.py mean, nwm.py day, then this.
import json, os, csv, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(HERE, '.cache'); P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
G = json.load(open(os.path.join(C, 'geo.json'))); M = json.load(open(os.path.join(C, 'nwm-mean.json'))); D = json.load(open(os.path.join(C, 'nwm-day.json')))
SITES = json.load(open(os.path.join(HERE, '..', '..', '..', 'rating', 'bed3', 'dev.json')))['sites']; CFS = 0.3048 ** 3
COLS = ['site', 'state', 'surveyed_deficit_m', 'n_survey', 'survey_how', 'lidar_flat_width_m', 'flat_reach_len_m', 'lidar_ws_slope', 'lidar_date', 'q_flight_nwm', 'q_flight_over_nwm_mean', 'q_flight_over_q2',
        'drainage_km2', 'reach_slope', 'bank_landcover', 'bridge_within_200m', 'lidar_year', 'lidar_pts_per_m2', 'bucket',
        # context, after the asked-for columns
        'lidar_date_how', 'q_flight_how', 'nwm_mean_m3s', 'q2_m3s', 'lidar_ql', 'lidar_source', 'flat_at_gauge', 'bank_landcover_share', 'bridge_how', 'comid', 'error_rt3a_m']
rows = []
for s in SITES:
    sid = s['id']; g = G.get(sid, {}); rt1 = json.load(open(os.path.join(P, f'RT-3 {sid} A', 'rt1.json'), encoding='utf-8')); q2 = rt1['q2Cfs'] * CFS
    m = (M.get(sid) or {}).get('qMeanNWM'); d = D.get(sid) or {}; qf = d.get('q')
    exact = g.get('lidar_date'); r = {'site': sid, 'state': s['state'], 'bucket': 'DEV', 'comid': rt1['comid'], 'error_rt3a_m': s['error'], 'q2_m3s': round(q2, 3), 'drainage_km2': round(rt1['areaKm2'], 1), 'reach_slope': round(rt1['slope'], 5)}
    r.update({k: g.get(k) for k in ('surveyed_deficit_m', 'n_survey', 'survey_how', 'lidar_flat_width_m', 'flat_reach_len_m', 'lidar_ws_slope', 'bank_landcover', 'bridge_within_200m', 'lidar_year', 'lidar_pts_per_m2', 'lidar_ql', 'flat_at_gauge', 'bank_landcover_share')})
    if g.get('surveyed_deficit_m') is None: r['n_survey'] = g.get('n_survey', 0)
    r['lidar_date'] = exact or g.get('lidar_window'); r['lidar_date_how'] = 'flight day from the lidar points\' GPS times (EPT)' if exact else ('collection window (WESM / catalog)' if g.get('lidar_window') else None)
    if exact: r['lidar_year'] = int(exact[:4])  # the flight's own year where the day is known (WESM gives the window end)
    r['lidar_source'] = g.get('lidar_workunit') or g.get('lidar_project'); r['nwm_mean_m3s'] = round(m, 3) if m else None
    r['q_flight_nwm'] = round(qf, 3) if qf is not None else None; r['q_flight_how'] = d.get('how') or d.get('why')
    r['q_flight_over_nwm_mean'] = round(qf / m, 4) if qf is not None and m else None; r['q_flight_over_q2'] = round(qf / q2, 4) if qf is not None else None
    r['bridge_how'] = '; '.join(filter(None, [('NBI at ' + ', '.join(f'{x} m' for x in g['bridge_nbi_m'])) if g.get('bridge_nbi_m') else '', ('OSM ' + ', '.join(g['bridge_osm'])) if g.get('bridge_osm') else '']))
    rows.append(r)
with open(os.path.join(HERE, 'rows.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, COLS); w.writeheader(); [w.writerow({k: ('' if r.get(k) is None else r.get(k)) for k in COLS}) for r in rows]
ASK = COLS[2:19]; cov = {k: sum(1 for r in rows if r.get(k) not in (None, '')) for k in ASK}
json.dump({'n': len(rows), 'coverage': cov, 'exact_flight_day': sum(1 for r in rows if (r['lidar_date_how'] or '').startswith('flight')), 'flat_at_gauge_nonzero': sum(1 for r in rows if (r['lidar_flat_width_m'] or 0) > 0)}, open(os.path.join(HERE, 'coverage.json'), 'w'), indent=1)
print(cov)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(figsize=(14, 7.5)); k = ASK; grid = np.array([[0 if r.get(c) in (None, '') else 1 for c in k] for r in rows])
ax.imshow(grid, cmap=plt.matplotlib.colors.ListedColormap(['#fecaca', '#bbf7d0']), aspect='auto'); ax.set_xticks(range(len(k)), k, rotation=40, ha='right', fontsize=9); ax.set_yticks(range(len(rows)), [f"{r['state']} {r['site']}" for r in rows], fontsize=8)
for i, r in enumerate(rows):
    for j, c in enumerate(k):
        v = r.get(c); t = '' if v in (None, '') else (f'{v:.3g}' if isinstance(v, float) else str(v)[:10])
        ax.text(j, i, t, ha='center', va='center', fontsize=6)
ax.set_title(f'P10 step 0: what was found at the 23 DEV gauges (green = found, red = blank; reasons in FINDINGS.md)', loc='left'); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'rows.png'), dpi=80)
