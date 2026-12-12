"""EXP-2026-408: Michael TEST half, CORA-shaped gauge edge (Sandy's S3 formula, cora_check.py), against the gauge alone.
Scorable marks and gauges exactly as data-check-michael.py (EXP-2026-407). TEST only.
  python benchmarks/surge/cora-michael.py <daily_max_201810.nc>   -> results/michael-cora.json, residuals/michael-cora.csv
"""
import csv, json, math, os, statistics as S, sys
import numpy as np, xarray as xr
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n); FT = 0.3048
R7 = list(csv.DictReader(open(os.path.join(HERE, 'residuals', 'michael-step1.csv'))))   # EXP-407's scorable set
G = json.load(open(D('michael-coops-peaks.json')))
d = xr.open_dataset(sys.argv[1])
z = d['daily_max_zeta'].sel(time=slice('2018-10-09', '2018-10-11')).max('time').values
lat, lon = d['lat'].values.astype(float), d['lon'].values.astype(float)
box = (lat > 28) & (lat < 31.5) & (lon > -88) & (lon < -82) & np.isfinite(z)
lat, lon, z = lat[box], lon[box], z[box]
c = math.cos(math.radians(29.8)); tree = cKDTree(np.column_stack([lon * c * 111.2, lat * 111.2]))
def cora(la, lo, k=4, rmax=3.0):
    dist, i = tree.query([lo * c * 111.2, la * 111.2], k=k); ok = dist <= rmax
    return (float(np.max(z[i[ok]])), float(dist[0])) if ok.any() else (None, float(dist[0]))
gz = {k: cora(g['lat'], g['lon'])[0] for k, g in G.items() if g.get('complete')}
rows, dropped = [], 0
for r in R7:
    zs, dk = cora(float(r['lat']), float(r['lon'])); g = r['gauge']
    if zs is None or gz.get(g) is None: dropped += 1; continue
    wse = float(r['wse']); lift = zs - gz[g]
    rows.append(dict(id=r['id'], cell=r['cell'], lat=r['lat'], lon=r['lon'], water=r['water'], wave=r['wave'] == 'True', wse=wse, gauge=g,
                     err_gauge=float(r['err_gauge']), err_cora=round(G[g]['peak'] + lift - wse, 3), lift=round(lift, 3), cora_km=round(dk, 2)))
med = lambda v: round(S.median(map(abs, v)), 3) if v else None
def stat(rr): return dict(n=len(rr), cells=len({x['cell'] for x in rr}), gauge_median_abs=med([x['err_gauge'] for x in rr]), gauge_lean=round(S.median(x['err_gauge'] for x in rr), 3) if rr else None,
                          cora_median_abs=med([x['err_cora'] for x in rr]), cora_lean=round(S.median(x['err_cora'] for x in rr), 3) if rr else None)
core = [x for x in rows if not x['wave']]; a = stat(core)
gain = None if not core else round(a['gauge_median_abs'] - a['cora_median_abs'], 3)
out = dict(rule='CORA shape holds if median |miss| over non-wave TEST marks beats the gauge by >= 0.0254 m', dropped_no_cora_node=dropped,
           cora_at_gauges={k: {'cora_msl': v, 'obs_navd': G[k]['peak']} for k, v in gz.items()}, non_wave=a, wave_flagged=stat([x for x in rows if x['wave']]),
           all=stat(rows), gain_m=gain, verdict=None if gain is None else ('HOLDS' if gain >= 0.0254 else 'DOES NOT HOLD'))
json.dump(out, open(os.path.join(HERE, 'results', 'michael-cora.json'), 'w'), indent=1)
with open(os.path.join(HERE, 'residuals', 'michael-cora.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(json.dumps(out, indent=1))
