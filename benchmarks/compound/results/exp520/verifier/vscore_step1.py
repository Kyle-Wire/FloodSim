"""EXP-2026-520 verifier, step 1: modelled A5 series for CB and TB (written BEFORE reading EXP-513).
A5 (tidal's read): per watch record, median water surface over the wet cells (depth > 0) among the 19 single 2 m cells
within 5 m of the sensor, minus point lidar 1.212 m NAVD88, floored at 0, in inches. No wet cell -> 0.
Building cells are walls in the solver (src/terrain.js coarsen: mask 0 when > half the cell is building) and never wet,
so 'wet' already implies 'open'; buildings.json in both runs is [] and all 19 cells were wet at some time.
"""
import json, csv, datetime as dt, os
import numpy as np

BASE = 'C:/Users/kylew/sparc-scratch/compound-probe/exp520/projects/'
RUNS = {
    'CB': BASE + 'TIDE-edgemere-2025-10-30-CB520/runs/2026-12-16_030557_Compound-replay-Existing-condi/',
    'TB': BASE + 'TIDE-edgemere-2025-10-30-TB520/runs/2026-12-16_034126_Compound-replay-Existing-condi/',
}
OUT = 'C:/Users/kylew/sparc-scratch/compound-probe/exp520/verifier/'
LIDAR = 1.212
IN = 0.0254


def load(name):
    p = RUNS[name]
    s = json.load(open(p + 'summary.json', encoding='utf-8'))
    w = json.load(open(p + 'watch_points.json', encoding='utf-8'))
    return s, w


def utc(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))


res = {'step1': {}}
series = {}
for name in RUNS:
    s, w = load(name)
    t0 = utc(s['storm']['startUTC'])
    # check of the time base: tide.pts are seconds from t0; the tide peak must match the gauge record's peak time
    pk = max(s['tide']['pts'], key=lambda p: p[1])
    wl = s['storm']['waterLevel']
    iwl = int(np.argmax(wl['m']))
    tpk_gauge = utc(wl['tUTC'][iwl])
    tpk_model = t0 + dt.timedelta(seconds=pk[0])
    names = [p['name'] for p in w['points']]
    cells = [j for j, n in enumerate(names) if n.startswith('c')]
    assert len(cells) == 19, len(cells)
    D = np.array(w['depth'], dtype=float)[:, cells]
    W = np.array([[np.nan if v is None else v for v in r] for r in w['wse']], dtype=float)[:, cells]
    t = np.array(w['t'], dtype=float)
    a5 = np.zeros(len(t)); nwet = np.zeros(len(t), int)
    for i in range(len(t)):
        m = (D[i] > 0) & np.isfinite(W[i])
        nwet[i] = m.sum()
        if m.any():
            a5[i] = max(0.0, (np.median(W[i][m]) - LIDAR) / IN)
    tu = [t0 + dt.timedelta(seconds=float(x)) for x in t]
    on = np.where(a5 >= 2.0)[0]
    ip = int(np.argmax(a5))
    # per-minute bins (UTC minute floor), max of the records in the minute
    mins = {}
    for x, v in zip(tu, a5):
        k = x.replace(second=0, microsecond=0)
        mins[k] = max(mins.get(k, 0.0), v)
    series[name] = mins
    res['step1'][name] = {
        't0_utc': s['storm']['startUTC'], 'time_basis': 'watch_points t (s from run start) + summary.storm.startUTC',
        'check_tide_peak_model_utc': tpk_model.isoformat(), 'check_tide_peak_gauge_utc': tpk_gauge.isoformat(),
        'tide_peak_m': pk[1], 'n_records': len(t), 'record_dt_s_median': float(np.median(np.diff(t))),
        'record_gap_max_s': float(np.max(np.diff(t))),
        'onset_utc': tu[on[0]].isoformat() if len(on) else None, 'onset_t_s': float(t[on[0]]) if len(on) else None,
        'peak_in': float(a5[ip]), 'peak_utc': tu[ip].isoformat(), 'peak_t_s': float(t[ip]),
        'peak_wse_median_m': float(a5[ip] * IN + LIDAR), 'wet_cells_at_peak': int(nwet[ip]),
        'max_wet_cells': int(nwet.max()),
    }
    np.save(OUT + f'_a5_{name}.npy', np.vstack([t, a5, nwet]))

keys = sorted(set(series['CB']) | set(series['TB']))
with open(OUT + 'a5_series.csv', 'w', newline='', encoding='utf-8') as f:
    wr = csv.writer(f)
    wr.writerow(['t_utc', 'CB_in', 'TB_in'])
    for k in keys:
        wr.writerow([k.strftime('%Y-%m-%dT%H:%MZ'),
                     '' if k not in series['CB'] else f"{series['CB'][k]:.3f}",
                     '' if k not in series['TB'] else f"{series['TB'][k]:.3f}"])
res['step1']['csv_note'] = 'a5_series.csv: one row per UTC minute (floor), max A5 of the watch records in that minute; blank = no record in that minute'
res['step1']['written_utc'] = dt.datetime.now(dt.timezone.utc).isoformat()
json.dump(res, open(OUT + 'res.json', 'w', encoding='utf-8'), indent=1)
print(json.dumps(res, indent=1))
