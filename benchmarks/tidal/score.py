"""Score tidal fast-loop runs against FloodNet sensors (FASTLOOP.md amendment A1).
python benchmarks/tidal/score.py --events <events.csv> --sensors <sensors.csv> [--projects <dir>] [--tag X] [--out results.json]
For every project TIDE-<box>-<date>[-tag] with a finished run: the run's own water-level series gives the high water it
simulated; each sensor's reading is its highest FloodNet peak from 2 h before to 5 h after that high water (0 if it
recorded no flood and was installed); the model's depth is the run's value at the sensor (summary validation points).
Baselines on the same site-tides: B0 always dry; B1 lidar bathtub = gauge high water minus the model's own ground at the
sensor (no connection path, no dynamics); B2 sensor-fit still water (triage/onset.csv; a ceiling, not a model; only where the run's gauge is the fit's gauge).
Only DEV dates are scored: a date inside a TEST or SEALED episode is refused.
"""
import argparse, csv, json, os, glob, datetime as dt, statistics as st
csv.field_size_limit(10**9)
ap = argparse.ArgumentParser(); ap.add_argument('--events', required=True); ap.add_argument('--sensors', required=True)
ap.add_argument('--projects', default=os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')))
ap.add_argument('--tag', default=''); ap.add_argument('--out', default=None); A = ap.parse_args()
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
        rain = (sm.get('storm') or {}).get('totalMM', (sm.get('storm') or {}).get('total')); edge = (sm.get('storm') or {}).get('label', '')
        if rain is not None and rain > 2.5: notes.append(f"{os.path.basename(pj)}: {rain:.1f} mm of rain in the replay: not a sunny-day tide, not scored"); continue
        pts = ((sm.get('validation') or {}).get('hwm') or {}).get('points') or []
        # summary.json's points carry no ground or model depth (the app writes those only to the run's calibration.csv): join them by name
        cal = os.path.join(pj, 'runs', rd, 'calibration.csv')
        if os.path.exists(cal):
            CAL = {c['name']: c for c in csv.DictReader(open(cal, encoding='utf-8'))}
            pts = [{**p, 'ground': p.get('ground') if p.get('ground') is not None else (float(CAL[p['name']]['ground_m']) if CAL.get(p['name'], {}).get('ground_m') else None),
                    'modelDepth': p.get('modelDepth') if p.get('modelDepth') is not None else (float(CAL[p['name']]['model_depth_m']) if CAL.get(p['name'], {}).get('model_depth_m') else None)} for p in pts]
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
            rows.append(dict(project=os.path.basename(pj), run=rd, box=b['key'], date=str(date), sensor=sid, name=r['Sensor Name'], scored=r['Sensor Name'] in b['scored_names'],
                             gauge=wl.get('station'), hw_m=round(hw, 3), hw_utc=str(thw), ground_m=p.get('ground'), obs_in=obs, model_in=round((p.get('modelDepth') or 0) / IN, 2),
                             b1_in=round(max(0.0, hw - p['ground']) / IN, 2) if p.get('ground') is not None else None,
                             b2_in=round(max(0.0, hw - z0) / IN, 2) if z0 is not None and o['gauge'] in GNAME.get(str(wl.get('station')), ()) else None, onset_fit_m=z0, onset_gauge=o['gauge'] if o else None, edge=edge[-90:]))
def stats(key):
    v = [r for r in rows if r['scored'] and r.get(key) is not None]
    if not v: return None
    miss = [abs(r[key] - r['obs_in']) for r in v]; wetmiss = [abs(r[key] - r['obs_in']) for r in v if r['obs_in'] >= 2]
    return dict(n=len(v), median_abs_miss_in=round(st.median(miss), 2), median_abs_miss_wet_in=round(st.median(wetmiss), 2) if wetmiss else None, n_wet=len(wetmiss),
                bias_in=round(sum(r[key] - r['obs_in'] for r in v) / len(v), 2), wet_dry_right=round(sum((r[key] >= 2) == (r['obs_in'] >= 2) for r in v) / len(v), 3))
for r in rows: r['b0_in'] = 0.0
out = dict(scored=dt.datetime.now(dt.timezone.utc).isoformat(), tag=A.tag, model=stats('model_in'), B0_always_dry=stats('b0_in'), B1_lidar_bathtub=stats('b1_in'), B2_sensor_fit=stats('b2_in'), notes=notes, rows=rows)
print(f"{'site-tide':44s} {'gauge HW m':>10s} {'ground':>7s} {'obs in':>7s} {'model':>7s} {'B1':>6s} {'B2':>6s}")
for r in rows: print(f"{(r['box'] + ' ' + r['date'] + ' ' + r['name'])[:44]:44s} {r['hw_m']:10.2f} {r['ground_m'] if r['ground_m'] is None else round(r['ground_m'], 2)!s:>7s} {r['obs_in']:7.1f} {r['model_in']:7.1f} {r['b1_in']!s:>6s} {r['b2_in']!s:>6s}{'' if r['scored'] else '  (info)'}")
for k in ('model', 'B0_always_dry', 'B1_lidar_bathtub', 'B2_sensor_fit'): print(k, out[k])
for n in notes: print('NOTE', n)
if A.out: json.dump(out, open(A.out, 'w'), indent=1)
