"""Score the compound baseline probe (FASTLOOP.md A4/A5) against FloodNet sensors.
python benchmarks/compound/probe_score.py --events <events.csv> --sensors <sensors.csv> --date 2023-09-29 [--projects <dir>] [--out f.json]
For every project TIDE-<box>-<date>-<R|T|C> with a finished run: the model's depth at each sensor is the run's own point
value (calibration.csv model_depth_m), and also the deepest cell within 5 m in the run's 1 m max-depth raster. The
reading is the sensor's highest FloodNet peak among floods starting on the local date (04:00Z that day to 10:00Z the
next), 0 if it was installed and recorded none. Only a DEV date is accepted. Inputs of each run are stored with every
row (rain total, tide peak, edge cells, drains) so the compressor can read the residuals later.
"""
import argparse, csv, json, os, glob, datetime as dt, statistics as st
csv.field_size_limit(10**9)
ap = argparse.ArgumentParser(); ap.add_argument('--events', required=True); ap.add_argument('--sensors', required=True); ap.add_argument('--date', required=True)
ap.add_argument('--projects', default=os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')))
ap.add_argument('--out', default=None); ap.add_argument('--tags', default='R,T,C', help='variant tags to score, e.g. R,T,C,CS,TS'); A = ap.parse_args()
TAGS = A.tags.split(',')
here = os.path.dirname(os.path.abspath(__file__))
SJ = json.load(open(os.path.join(here, 'sites.json')))
if A.date not in {'2023-09-29', '2026-07-05', '2026-07-06', '2026-08-27'}: raise SystemExit(f'{A.date} is not a compound DEV date: refused')
BJ = json.load(open(os.path.join(here, '..', 'tidal', 'boxes.json')))
T = lambda s: dt.datetime.strptime(s, '%m/%d/%Y %I:%M:%S %p')
d0 = dt.datetime.fromisoformat(A.date) + dt.timedelta(hours=4); d1 = d0 + dt.timedelta(hours=30)
S = {r['Sensor ID']: r for r in csv.DictReader(open(A.sensors, encoding='utf-8'))}
EV = {}
for r in csv.DictReader(open(A.events, encoding='utf-8')):
    a = T(r['Flood Start Datetime (GMT)'])
    if d0 <= a < d1: EV[r['Sensor ID']] = max(EV.get(r['Sensor ID'], 0.0), float(r['Maximum Flood Depth (inches)'].replace(',', '') or 0))   # only this DEV day is read
IN = 0.0254

def read5(pj, rd, lon, lat, R=5.0):
    try:
        import numpy as np
        from pyproj import Transformer
        hdr = dict(l.split() for l in open(os.path.join(pj, 'runs', rd, 'grids', 'max_depth.hdr')).read().splitlines() if l.strip())
        nx, ny, dx = int(hdr['ncols']), int(hdr['nrows']), float(hdr['cellsize']); x0 = float(hdr['xllcorner']); y1 = float(hdr['yllcorner']) + ny * dx
        md = np.nan_to_num(np.fromfile(os.path.join(pj, 'runs', rd, 'grids', 'max_depth.f32'), '<f4').reshape(ny, nx), nan=0.0)
        x, y = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True).transform(lon, lat); ci, cj = (x - x0) / dx, (y1 - y) / dx; r = int(R / dx) + 2
        j0, j1, i0, i1 = max(0, int(cj) - r), min(ny, int(cj) + r + 1), max(0, int(ci) - r), min(nx, int(ci) + r + 1)
        jj, ii = np.mgrid[j0:j1, i0:i1]; near = np.hypot(ii + .5 - ci, jj + .5 - cj) * dx <= R
        return float(max(0.0, md[j0:j1, i0:i1][near].max())) if near.any() else None
    except Exception as e:
        return None

rows, notes, runs = [], [], {}
for b in BJ['boxes']:
    for tag in TAGS:
        pj = os.path.join(A.projects, f"TIDE-{b['key']}-{A.date}-{tag}")
        if not os.path.isdir(pj): continue
        sm = rd = None
        for d in sorted(glob.glob(os.path.join(pj, 'runs', '*')), reverse=True):
            f = os.path.join(d, 'summary.json')
            if os.path.basename(d).startswith('_') or not os.path.exists(f): continue
            j = json.load(open(f, encoding='utf-8'))
            if j.get('finished'): sm = j; rd = os.path.basename(d); break
        if not sm: notes.append(f"{os.path.basename(pj)}: no finished run"); continue
        stm = sm.get('storm') or {}; wl = stm.get('waterLevel'); bd = sm.get('boundary') or {}; cp = sm.get('coupling') or {}
        inp = dict(rain_mm=stm.get('totalMM', stm.get('total')), tide_peak_m=round(max(wl['m']), 3) if wl else None, tide_station=wl.get('station') if wl else None,
                   edge_kind=bd.get('kind'), edge_cells=bd.get('cells'), edge_open=bd.get('open'), outfall_cells=cp.get('outfallCells'), tailwater=cp.get('tailwater'), offsite=cp.get('offsite'), buried=cp.get('buriedOutfalls'), log_land_cover_ok=None)
        runs[(b['key'], tag)] = dict(project=os.path.basename(pj), run=rd, **inp)
        cal = os.path.join(pj, 'runs', rd, 'calibration.csv')
        if not os.path.exists(cal): notes.append(f"{os.path.basename(pj)}: no calibration.csv"); continue
        for c in csv.DictReader(open(cal, encoding='utf-8')):
            r = S.get(c['name'])
            if not r: continue
            inst = dt.datetime.strptime(r['Date Installed'], '%m/%d/%Y') if r['Date Installed'] else None
            if not inst or inst > d0: continue
            if r['Date Removed'] and dt.datetime.strptime(r['Date Removed'], '%m/%d/%Y') <= d1: continue
            m = float(c['model_depth_m'] or 0); m5 = read5(pj, rd, float(r['Longitude']), float(r['Latitude']))
            rows.append(dict(box=b['key'], tag=tag, sensor=c['name'], name=r['Sensor Name'], tide_driven=r['Sensor Name'] in b['scored_names'], obs_in=EV.get(c['name'], 0.0),
                             model_in=round(m / IN, 2), model5_in=round(m5 / IN, 2) if m5 is not None else None, ground_m=float(c['ground_m']) if c.get('ground_m') else None, **inp))

def stats(tag, key):
    v = [r for r in rows if r['tag'] == tag and r.get(key) is not None]
    if not v: return None
    miss = [abs(r[key] - r['obs_in']) for r in v]; wet = [abs(r[key] - r['obs_in']) for r in v if r['obs_in'] >= 2]
    return dict(n=len(v), median_abs_miss_in=round(st.median(miss), 2), n_wet=len(wet), median_abs_miss_wet_in=round(st.median(wet), 2) if wet else None,
                bias_in=round(sum(r[key] - r['obs_in'] for r in v) / len(v), 2), wet_dry_right=round(sum((r[key] >= 2) == (r['obs_in'] >= 2) for r in v) / len(v), 3))
out = dict(scored=dt.datetime.now(dt.timezone.utc).isoformat(), date=A.date, read_rule='point = at the sensor (calibration.csv); 5m = deepest cell within 5 m of it',
           point={t: stats(t, 'model_in') for t in TAGS}, within_5m={t: stats(t, 'model5_in') for t in TAGS}, runs={f"{k[0]}-{k[1]}": v for k, v in runs.items()}, rows=rows, notes=notes)
by = {}
for r in rows: by.setdefault((r['box'], r['name'], r['obs_in']), {})[r['tag']] = r
print(f"{'sensor':46s} {'obs in':>7s} " + ' '.join(f"{t:>6s}" for t in TAGS) + ' | within 5 m ' + ' '.join(f"{t:>6s}" for t in TAGS))
g = lambda r, k: f"{r[k]:6.1f}" if r and r.get(k) is not None else '     -'
for (box, name, obs), t in sorted(by.items()): print(f"{(box + ' ' + name)[:46]:46s} {obs:7.1f} " + ' '.join(g(t.get(x), 'model_in') for x in TAGS) + ' |            ' + ' '.join(g(t.get(x), 'model5_in') for x in TAGS))
for k in ('point', 'within_5m'):
    for t in TAGS: print(k, t, out[k][t])
for n in notes: print('NOTE', n)
if A.out: json.dump(out, open(A.out, 'w'), indent=1)
