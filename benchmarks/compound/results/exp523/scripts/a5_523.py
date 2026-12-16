# A5 at Beach 35 St for TB523 (method as EXP-522 verifier vscore522.py / EXP-520): median wse over the wet cells among
# the 19 single-cell watch points named c*, minus point lidar 1.212 m NAVD88, floored at 0, inches. Compared to TB522.
import json, sys, datetime as dt, numpy as np
U = lambda x: dt.datetime.fromisoformat(x.replace('Z', '+00:00'))
def a5(run):
    s = json.load(open(run + '/summary.json', encoding='utf-8')); w = json.load(open(run + '/watch_points.json', encoding='utf-8'))
    c = [j for j, x in enumerate(w['points']) if x['name'].startswith('c')]; assert len(c) == 19
    D = np.array(w['depth'], float)[:, c]; W = np.array([[np.nan if v is None else v for v in r] for r in w['wse']], float)[:, c]
    t = np.array(w['t'], float); a = np.zeros(len(t))
    for i in range(len(t)):
        m = (D[i] > 0) & np.isfinite(W[i])
        if m.any(): a[i] = max(0.0, (np.median(W[i][m]) - 1.212) / 0.0254)
    t0 = U(s['storm']['startUTC']); ip = int(np.argmax(a)); on = np.where(a >= 2)[0]
    return t, a, {'peak_in': round(float(a[ip]), 3), 'peak_utc': (t0 + dt.timedelta(seconds=float(t[ip]))).isoformat(),
                  'onset_utc': (t0 + dt.timedelta(seconds=float(t[on[0]]))).isoformat() if len(on) else None}
t3, a3, r3 = a5(sys.argv[1]); t2, a2, r2 = a5(sys.argv[2])
com, i3, i2 = np.intersect1d(t3, t2, return_indices=True)
out = {'TB523': r3, 'TB522': r2, 'peak_diff_in': round(r3['peak_in'] - r2['peak_in'], 3), 'series_max_abs_diff_in': round(float(np.max(np.abs(a3[i3] - a2[i2]))), 4), 'n_common': int(len(com))}
print(json.dumps(out, indent=1))
