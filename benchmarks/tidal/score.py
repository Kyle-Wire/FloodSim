"""Score tidal fast-loop runs against FloodNet sensors (FASTLOOP.md amendment A1).
python benchmarks/tidal/score.py --events <events.csv> --sensors <sensors.csv> [--projects <dir>] [--tag X] [--out results.json]
For every project TIDE-<box>-<date>[-tag] with a finished run: the run's own water-level series gives the high water it
simulated; each sensor's reading is its highest FloodNet peak from 2 h before to 5 h after that high water (0 if it
recorded no flood and was installed); the model's depth is the run's value at the sensor (summary validation points).
Baselines on the same site-tides: B0 always dry; B1 lidar bathtub = gauge high water minus the model's own ground at the
sensor (no connection path, no dynamics); B2 sensor-fit still water (triage/onset.csv; a ceiling, not a model; only where the run's gauge is the fit's gauge).
The read for every verdict (A5, 11 Dec 2026): model level = median water surface of the open wet cells within 5 m; depth =
that level minus the ground at the sensor point, never below 0. The plain point read (A1) and the deepest open cell within
5 m (A2) are still printed beside it, not for a verdict. B0 and B1 are read at the point.
Rain screen (A5.2): a replay with more than 2.5 mm of rain from 12 h before to 6 h after its high water is refused. Guard: where more
than 2.5 mm fell earlier in the replay, the model's water about 6 h before high water (--before, from pathcheck/before.mjs) is
printed, and 0.5 in or more is flagged as possibly rain water: shown, not dropped.
Only DEV dates are scored: a date inside a TEST or SEALED episode is refused.
"""
import argparse, csv, json, os, glob, datetime as dt, statistics as st
import numpy as np
csv.field_size_limit(10**9)
ap = argparse.ArgumentParser(); ap.add_argument('--events', required=True); ap.add_argument('--sensors', required=True)
ap.add_argument('--projects', default=os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')))
ap.add_argument('--tag', default=''); ap.add_argument('--out', default=None); ap.add_argument('--before', default=None); A = ap.parse_args()
here = os.path.dirname(os.path.abspath(__file__))
SJ = json.load(open(os.path.join(here, 'sites.json'))); BJ = json.load(open(os.path.join(here, 'boxes.json')))
held = set()
for ep in SJ['episodes']:
    if ep['role'] != 'DEV':
        d0 = dt.date.fromisoformat(ep['start'])
        for i in range(-1, ep['days'] + 1): held.add(d0 + dt.timedelta(days=i))
for d in BJ.get('also_held', []): held.add(dt.date.fromisoformat(d))
T = lambda s: dt.datetime.strptime(s, '%m/%d/%Y %I:%M:%S %p')
S = {r['Sensor ID']: r for r in csv.DictReader(open(A.sensors, encoding='utf-8'))}
EV = {}
for r in csv.DictReader(open(A.events, encoding='utf-8')):
    a = T(r['Flood Start Datetime (GMT)'])
    if (a - dt.timedelta(hours=5)).date() in held: continue          # never read held-out days
    EV.setdefault(r['Sensor ID'], []).append((a, T(r['Flood End Datetime (GMT)']), float(r['Maximum Flood Depth (inches)'].replace(',', ''))))
ONSET = {r['sid']: r for r in csv.DictReader(open(os.path.join(here, 'triage', 'onset.csv')))}
GNAME = {'8531680': ('sandyhook',), '8518750': ('battery',), '8516945': ('kingspt',), 'sandyhook': ('sandyhook',), 'kingspt': ('kingspt',), 'battery': ('battery',)}

# Amendment A2 read rule: the model and B1 are also read at the deepest open (non-building) cell within 5 m of the point:
# the run's 1 m max-depth raster (grids/max_depth.f32) and the built model's 1 m ground and building mask, which
# benchmarks/tidal/pathcheck/dump.mjs writes to <project>/pathcheck (any project of the same box serves: same grid)
_TR = {}
def layers(pj, box, rd):
    hdr = dict(l.split() for l in open(os.path.join(pj, 'runs', rd, 'grids', 'max_depth.hdr')).read().splitlines() if l.strip())
    nx, ny = int(hdr['ncols']), int(hdr['nrows'])
    md = np.fromfile(os.path.join(pj, 'runs', rd, 'grids', 'max_depth.f32'), '<f4').reshape(ny, nx)
    z = bld = None
    for d in [os.path.join(pj, 'pathcheck')] + sorted(glob.glob(os.path.join(A.projects, f"TIDE-{box}-*", 'pathcheck'))):
        m = os.path.join(d, 'meta.json')
        if os.path.exists(m) and (lambda g: (g['nx'], g['ny'], g['x0'], g['y1']) == (nx, ny, float(hdr['xllcorner']), float(hdr['yllcorner']) + ny * float(hdr['cellsize'])))(json.load(open(m))['grid']):
            z = np.fromfile(os.path.join(d, 'z.f32'), '<f4').reshape(ny, nx); bld = np.fromfile(os.path.join(d, 'bld.u8'), np.uint8).reshape(ny, nx) > 0; break
    return dict(nx=nx, ny=ny, x0=float(hdr['xllcorner']), y1=float(hdr['yllcorner']) + ny * float(hdr['cellsize']), dx=float(hdr['cellsize']), md=md, z=z, bld=bld)
def read5(L, lon, lat, hw, R=5.0):
    from pyproj import Transformer
    if 'tr' not in _TR: _TR['tr'] = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True)
    x, y = _TR['tr'].transform(lon, lat); ci, cj = (x - L['x0']) / L['dx'], (L['y1'] - y) / L['dx']; r = int(np.ceil(R / L['dx'])) + 1
    j0, j1, i0, i1 = max(0, int(cj) - r), min(L['ny'], int(cj) + r + 1), max(0, int(ci) - r), min(L['nx'], int(ci) + r + 1)
    jj, ii = np.mgrid[j0:j1, i0:i1]; near = np.hypot(ii + .5 - ci, jj + .5 - cj) * L['dx'] <= R
    if L['bld'] is not None: near &= ~L['bld'][j0:j1, i0:i1]
    d = np.nan_to_num(L['md'][j0:j1, i0:i1], nan=0.0); d[d < 0] = 0
    m5 = float(d[near].max()) if near.any() else None
    g5 = float(L['z'][j0:j1, i0:i1][near].min()) if L['z'] is not None and near.any() else None
    return m5, g5, (None if g5 is None else max(0.0, hw - g5))
def level5(L, lon, lat, R=5.0, wet=0.02):
    """A5: (water was read, median max water surface of the open wet cells within R, or None when they are all dry)"""
    if L['ws'] is None or L['bld'] is None: return False, None
    x, y = _TR['tr'].transform(lon, lat); ci, cj = (x - L['x0']) / L['dx'], (L['y1'] - y) / L['dx']; r = int(np.ceil(R / L['dx'])) + 1
    j0, j1, i0, i1 = max(0, int(cj) - r), min(L['ny'], int(cj) + r + 1), max(0, int(ci) - r), min(L['nx'], int(ci) + r + 1)
    jj, ii = np.mgrid[j0:j1, i0:i1]; w = L['ws'][j0:j1, i0:i1]; d = np.nan_to_num(L['md'][j0:j1, i0:i1], nan=0.0)
    k = (np.hypot(ii + .5 - ci, jj + .5 - cj) * L['dx'] <= R) & ~L['bld'][j0:j1, i0:i1] & (d > wet) & np.isfinite(w) & (w > -50)
    return True, (float(np.median(w[k])) if k.any() else None)
def rain_mm(st, thw):
    """(rain in mm from 12 h before to 6 h after high water, rain earlier in the replay, start). Blocks that straddle a limit count whole."""
    v = st.get('intensityMMHR'); total = st.get('totalMM', st.get('total'))
    if not v or not st.get('startUTC'): return total, 0.0, None
    t0 = dt.datetime.fromisoformat(st['startUTC'].replace('Z', '')).replace(tzinfo=None); b = dt.timedelta(minutes=st['blockMin']); near = early = 0.0
    for i, x in enumerate(v):
        a = t0 + i * b; mm = x * st['blockMin'] / 60
        if a + b > thw - dt.timedelta(hours=12) and a < thw + dt.timedelta(hours=6): near += mm
        elif a + b <= thw - dt.timedelta(hours=12): early += mm
    return near, early, t0
def before(name, t0, thw):
    """The checkpoint of this run nearest 6 h before high water (A5.2 guard), or None."""
    C = [json.load(open(f)) | {'f': f[:-5] + '.f32'} for f in glob.glob(os.path.join(A.before, name + '-*.eta.json'))] if A.before and t0 else []
    for c in C: c['h'] = (thw - t0).total_seconds() / 3600 - c['t'] / 3600
    C = [c for c in C if c['h'] >= 3]                              # nearer high water than 3 h it is the tide, not the rain
    if not C: return None
    c = min(C, key=lambda c: abs(c['h'] - 6)); c['eta'] = np.fromfile(c['f'], '<f4').reshape(c['ny'], c['nx']); return c
def before_in(c, L, lon, lat, ground, R=5.0):
    """Inches over the sensor's ground at that moment, read as A5 reads the peak."""
    if c is None or ground is None: return None
    x, y = _TR['tr'].transform(lon, lat); jj, ii = np.mgrid[0:c['ny'], 0:c['nx']]
    k = (np.hypot((ii + .5) * c['dx'] - (x - L['x0']), (jj + .5) * c['dx'] - (L['y1'] - y)) <= R) & np.isfinite(c['eta'])
    return round(max(0.0, float(np.median(c['eta'][k])) - ground) / IN, 2) if k.any() else 0.0
IN = 0.0254; rows = []; notes = []
for b in BJ['boxes']:
    for pj in sorted(glob.glob(os.path.join(A.projects, f"TIDE-{b['key']}-????-??-??" + (f"-{A.tag}" if A.tag else '')))):
        date = dt.date.fromisoformat(os.path.basename(pj)[len(f"TIDE-{b['key']}-"):][:10])
        if date in held: notes.append(f"{os.path.basename(pj)}: held-out date, not scored"); continue
        sm = None
        for d in sorted(glob.glob(os.path.join(pj, 'runs', '*')), reverse=True):
            f = os.path.join(d, 'summary.json')
            if os.path.basename(d).startswith('_') or not os.path.exists(f): continue
            j = json.load(open(f, encoding='utf-8'))
            if j.get('finished'): sm = j; rd = os.path.basename(d); break
        if not sm: notes.append(f"{os.path.basename(pj)}: no finished run"); continue
        wl = (sm.get('storm') or {}).get('waterLevel')
        if not wl: notes.append(f"{os.path.basename(pj)}: run has NO water level on its edges (tide not applied): not scored"); continue
        k = max(range(len(wl['m'])), key=lambda i: wl['m'][i]); hw = wl['m'][k]; thw = dt.datetime.fromisoformat(wl['tUTC'][k].replace('Z', '')).replace(tzinfo=None)
        if (thw - dt.timedelta(hours=5)).date() in held: notes.append(f"{os.path.basename(pj)}: its high water falls on a held-out day, not scored"); continue
        edge = (sm.get('storm') or {}).get('label', ''); rain, early, t0 = rain_mm(sm.get('storm') or {}, thw)
        if rain is not None and rain > 2.5: notes.append(f"{os.path.basename(pj)}: {rain:.1f} mm of rain from 12 h before to 6 h after high water: not a sunny-day tide, not scored"); continue
        bef = before(os.path.basename(pj), t0, thw) if early > 2.5 else None
        if early > 2.5: notes.append(f"{os.path.basename(pj)}: {early:.1f} mm of rain fell earlier in the replay; " + (f"water before the tide read {bef['h']:.1f} h before high water" if bef else 'NO reading of the water before the tide (--before)'))
        pts = ((sm.get('validation') or {}).get('hwm') or {}).get('points') or []
        # summary.json's points carry no ground or model depth (the app writes those only to the run's calibration.csv): join them by name
        cal = os.path.join(pj, 'runs', rd, 'calibration.csv')
        if os.path.exists(cal):
            CAL = {c['name']: c for c in csv.DictReader(open(cal, encoding='utf-8'))}
            pts = [{**p, 'ground': p.get('ground') if p.get('ground') is not None else (float(CAL[p['name']]['ground_m']) if CAL.get(p['name'], {}).get('ground_m') else None),
                    'modelDepth': p.get('modelDepth') if p.get('modelDepth') is not None else (float(CAL[p['name']]['model_depth_m']) if CAL.get(p['name'], {}).get('model_depth_m') else None)} for p in pts]
        L5 = layers(pj, b['key'], rd)
        if L5['z'] is None: notes.append(f"{os.path.basename(pj)}: no pathcheck layers for this box (run benchmarks/tidal/pathcheck/dump.mjs): B1 within 5 m not read")
        wsf = os.path.join(pj, 'runs', rd, 'grids', 'max_wse.f32'); L5['ws'] = np.fromfile(wsf, '<f4').reshape(L5['ny'], L5['nx']) if os.path.exists(wsf) else None
        if L5['ws'] is None: notes.append(f"{os.path.basename(pj)}: no max_wse grid: the A5 read is missing")
        for p in pts:
            sid = p['name']; r = S.get(sid)
            if not r: continue
            inst = dt.datetime.strptime(r['Date Installed'], '%m/%d/%Y') if r['Date Installed'] else None
            if not inst or inst > thw: continue                       # not installed yet: no reading
            if r['Date Removed'] and dt.datetime.strptime(r['Date Removed'], '%m/%d/%Y') <= thw: continue
            obs = max([pk for a, e, pk in EV.get(sid, []) if a <= thw + dt.timedelta(hours=5) and e >= thw - dt.timedelta(hours=2)], default=0.0)
            o = ONSET.get(sid); z0 = float(o['z0']) if o else None
            # FloodNet publishes floods, not uptime: a zero on a tide 0.15 m or more over the sensor's own fitted onset is taken as an outage and left out
            if obs == 0 and z0 is not None and o['gauge'] in GNAME.get(str(wl.get('station')), ()) and hw - z0 >= 0.15: notes.append(f"{os.path.basename(pj)} {r['Sensor Name']}: no reading on a tide {hw - z0:.2f} m over its onset: outage assumed, left out"); continue
            m5, g5, b15 = read5(L5, p['lon'], p['lat'], hw); ok5, lev = level5(L5, p['lon'], p['lat'])
            rows.append(dict(project=os.path.basename(pj), run=rd, box=b['key'], date=str(date), sensor=sid, name=r['Sensor Name'], scored=r['Sensor Name'] in b['scored_names'],
                             gauge=wl.get('station'), hw_m=round(hw, 3), hw_utc=str(thw), ground_m=p.get('ground'), obs_in=obs, before_in=before_in(bef, L5, p['lon'], p['lat'], p.get('ground')), before_h=round(bef['h'], 1) if bef else None, model_level_m=round(lev, 3) if lev is not None else None,
                             model_a5_in=None if not ok5 or p.get('ground') is None else round(max(0.0, lev - p['ground']) / IN, 2) if lev is not None else 0.0, model_in=round((p.get('modelDepth') or 0) / IN, 2),
                             b1_in=round(max(0.0, hw - p['ground']) / IN, 2) if p.get('ground') is not None else None,
                             model5_in=round(m5 / IN, 2) if m5 is not None else None, ground5_m=round(g5, 3) if g5 is not None else None, b1_5_in=round(b15 / IN, 2) if b15 is not None else None,
                             b2_in=round(max(0.0, hw - z0) / IN, 2) if z0 is not None and o['gauge'] in GNAME.get(str(wl.get('station')), ()) else None, onset_fit_m=z0, onset_gauge=o['gauge'] if o else None, edge=edge[-90:]))
def stats(key):
    v = [r for r in rows if r['scored'] and r.get(key) is not None]
    if not v: return None
    miss = [abs(r[key] - r['obs_in']) for r in v]; wetmiss = [abs(r[key] - r['obs_in']) for r in v if r['obs_in'] >= 2]
    return dict(n=len(v), median_abs_miss_in=round(st.median(miss), 2), median_abs_miss_wet_in=round(st.median(wetmiss), 2) if wetmiss else None, n_wet=len(wetmiss), n_wet_missed_over_6in=sum(m > 6 for m in wetmiss),
                bias_in=round(sum(r[key] - r['obs_in'] for r in v) / len(v), 2), wet_dry_right=round(sum((r[key] >= 2) == (r['obs_in'] >= 2) for r in v) / len(v), 3))
for r in rows: r['b0_in'] = 0.0
out = dict(scored=dt.datetime.now(dt.timezone.utc).isoformat(), tag=A.tag, read_rule='VERDICT: model_a5 = median water surface of open wet cells within 5 m minus the ground at the sensor point (A5). Not for a verdict: model = at the sensor point (A1); 5m = deepest open cell within 5 m (A2)', model_a5=stats('model_a5_in'), model=stats('model_in'), model_5m=stats('model5_in'), B0_always_dry=stats('b0_in'), B1_lidar_bathtub=stats('b1_in'), B1_lidar_bathtub_5m=stats('b1_5_in'), B2_sensor_fit=stats('b2_in'), notes=notes, rows=rows)
f = lambda v, w=6: f"{v:{w}.1f}" if isinstance(v, (int, float)) else f"{str(v):>{w}s}"
print(f"{'site-tide':44s} {'HW m':>5s} {'ground':>6s} {'gr5m':>6s} {'obs in':>6s} {'A5':>6s} | {'model':>6s} {'mod5m':>6s} {'B1':>6s} {'B1_5m':>6s} {'B2':>6s}")
for r in rows: print(f"{(r['box'] + ' ' + r['date'] + ' ' + r['name'])[:44]:44s} {r['hw_m']:5.2f} {f(r['ground_m'] and round(r['ground_m'], 2))} {f(r.get('ground5_m'))} {f(r['obs_in'])} {f(r['model_a5_in'])} | {f(r['model_in'])} {f(r.get('model5_in'))} {f(r['b1_in'])} {f(r.get('b1_5_in'))} {f(r['b2_in'])}{'' if r['scored'] else '  (info)'}" + (f"  before the tide {r['before_in']:.1f} in" + ('  POSSIBLY RAIN WATER' if r['before_in'] >= 0.5 else '') if r['before_in'] is not None else ''))
for k in ('model_a5', 'B0_always_dry', 'B1_lidar_bathtub', 'B2_sensor_fit'): print(k, out[k])
for k in ('model', 'model_5m', 'B1_lidar_bathtub_5m'): print('(old read, not for a verdict)', k, out[k])
for n in notes: print('NOTE', n)
if A.out: json.dump(out, open(A.out, 'w'), indent=1)
