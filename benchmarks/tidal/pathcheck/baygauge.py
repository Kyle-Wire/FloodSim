"""The tide input: Battery against gauges in Jamaica Bay, and the bathtub B1 re-scored with the bay level (no model run).
Gauges: NOAA CO-OPS 6-min levels (NAVD88) and USGS NWIS iv parameter 62620 (estuary elevation over NAVD88, ft). DEV dates
only. Local gauge of a box = the nearest USGS tidal gauge in the bay, fixed before scoring. Held-out days (score.py's
list) are left out of every series; for 24 Sep 2026 the 30 days end on 25 Sep, so 26 Sep on is never fetched.
Sensor readings are those already scored in results/ (nothing new is read). Downloads are kept outside the repo.
  python benchmarks/tidal/pathcheck/baygauge.py [--cache C:/Users/<me>/sparc-data/tidal_gauges]
"""
import argparse, datetime as dt, glob, json, math, os, statistics as st, time, urllib.error, urllib.request
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); ap = argparse.ArgumentParser()
ap.add_argument('--cache', default=os.path.join(os.path.expanduser('~'), 'sparc-data', 'tidal_gauges')); A = ap.parse_args(); os.makedirs(A.cache, exist_ok=True)
SJ = json.load(open(os.path.join(here, '..', 'sites.json'), encoding='utf-8')); BJ = json.load(open(os.path.join(here, '..', 'boxes.json'), encoding='utf-8'))
held = {dt.date.fromisoformat(d) for d in BJ.get('also_held', [])}
for e in SJ['episodes']:
    if e['role'] != 'DEV': held |= {dt.date.fromisoformat(e['start']) + dt.timedelta(days=i) for i in range(-1, e['days'] + 1)}
NOAA = {'8518750': ('The Battery', -74.0142, 40.7006), '8531680': ('Sandy Hook', -74.0094, 40.4669)}
USGS = {'01311850': ('Jamaica Bay at Inwood', -73.757639, 40.617472), '01311875': ('Rockaway Inlet near Floyd Bennett Field', -73.8855, 40.574194),
        '01311145': ('East Rockaway Inlet at Atlantic Beach', -73.737361, 40.592972), '01311143': ('Hog Island Channel at Island Park', -73.656172, 40.608653)}
D = dt.datetime; H = dt.timedelta(hours=1); U = dt.timezone.utc
def get(name, url):
    f = os.path.join(A.cache, name)
    if not os.path.exists(f):
        for k in range(6): # USGS sends old dates to nwis.waterservices.usgs.gov, which answers 503 when busy
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'FloodSim'}), timeout=120) as r: b = r.read()
                break
            except urllib.error.HTTPError as e:
                if e.code not in (429, 500, 502, 503, 504) or k == 5: raise
                time.sleep(15 * (k + 1))
        open(f, 'wb').write(b)
    return json.load(open(f, encoding='utf-8'))
def series(g, a, b):
    if g in NOAA:
        j = get(f'{g}_{a:%Y%m%d}_{b:%Y%m%d}.json', f'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_level&station={g}&begin_date={a:%Y%m%d}&end_date={b:%Y%m%d}&datum=NAVD&units=metric&time_zone=gmt&format=json&application=floodsim')
        if 'data' not in j: return [], str(j.get('error'))
        v = [(D.strptime(q['t'], '%Y-%m-%d %H:%M').replace(tzinfo=U), float(q['v'])) for q in j['data'] if q['v'] not in ('', None)]; p = 'CO-OPS water_level, NAVD88'
    else:
        e = b + dt.timedelta(days=1)
        j = get(f'{g}_{a:%Y%m%d}_{b:%Y%m%d}.json', f'https://waterservices.usgs.gov/nwis/iv/?format=json&sites={g}&parameterCd=62620&startDT={a:%Y-%m-%d}T00:00Z&endDT={b:%Y-%m-%d}T23:59Z')
        ts = j['value']['timeSeries']
        if not ts: return [], 'no 62620 values'
        v = sorted((D.fromisoformat(q['dateTime']).astimezone(U), float(q['value']) * 0.3048) for s in ts[0]['values'] for q in s['value'] if float(q['value']) > -900)
        p = f"{ts[0]['variable']['variableCode'][0]['value']}: {ts[0]['variable']['variableDescription']}"
    v = [(t, x) for t, x in v if (t - 5 * H).date() not in held]
    return v, p
def peak(v, t0, t1):
    w = [(x, t) for t, x in v if t0 <= t <= t1]; return (max(w, key=lambda q: q[0])) if w else (None, None)
def highs(v): # high waters: the largest value within 4 h either side, with data on both sides
    t = np.array([q[0].timestamp() for q in v]); x = np.array([q[1] for q in v]); x = np.convolve(np.pad(x, 2, 'edge'), np.ones(5) / 5, 'valid') if len(x) else x; o = []
    for i in np.unique(np.r_[0, np.where((x[1:-1] >= x[:-2]) & (x[1:-1] > x[2:]))[0] + 1] if len(x) else []):
        a, b = np.searchsorted(t, [t[i] - 4 * 3600, t[i] + 4 * 3600]); w = x[a:b]
        if t[b - 1] - t[i] > 3.5 * 3600 and t[i] - t[a] > 3.5 * 3600 and x[i] >= w.max() and (not o or t[i] - o[-1][0] > 6 * 3600): o.append((t[i], v[i][1]))
    return o
def km(a, b): return 111.2 * math.hypot(a[1] - b[1], (a[0] - b[0]) * math.cos(math.radians(40.6)))
out = dict(gauges={}, dates={}, held_days_dropped=sorted(map(str, held)))
for date in BJ['dev_dates']:
    d = dt.date.fromisoformat(date); a, b = d - dt.timedelta(days=15), d + dt.timedelta(days=15)
    if d == dt.date(2026, 9, 24): a, b = dt.date(2026, 8, 26), dt.date(2026, 9, 25)
    S = {}; R = out['dates'][date] = dict(window=[str(a), str(b)], gauges={})
    for g in list(NOAA) + list(USGS):
        S[g], p = series(g, a, b); dtm = round(st.median((S[g][i + 1][0] - S[g][i][0]).total_seconds() / 60 for i in range(len(S[g]) - 1))) if len(S[g]) > 2 else None
        out['gauges'].setdefault(g, dict(name=(NOAA.get(g) or USGS[g])[0], parameter=p, step_min=dtm))
    # the same tide for every gauge: the Battery's highest water from the day before to the day after (as the app picks it)
    day0 = D.combine(d, dt.time(), U); x0, t0 = peak(S['8518750'], day0 - 24 * H, min(day0 + 48 * H, S['8518750'][-1][0] - 4 * H)); hb = highs(S['8518750']) # - 4 h: a series cut at a held-out day must not give its rising end as the peak
    top = [] # higher high water of each lunar day at the Battery
    for t, x in hb:
        k = int((t - hb[0][0] + 6 * 3600) // (24.84 * 3600))
        if top and top[-1][2] == k: top[-1] = max(top[-1], (t, x, k), key=lambda q: q[1])
        else: top.append((t, x, k))
    for g in S:
        x, t = peak(S[g], t0 - 3 * H, t0 + 3 * H); r = R['gauges'][g] = dict(name=(NOAA.get(g) or USGS[g])[0], peak_m=None if x is None else round(x, 3), peak_utc=None if t is None else t.strftime('%Y-%m-%d %H:%M'), readings=len(S[g]))
        if x is None: continue
        r['minus_battery_m'] = round(x - x0, 3); r['lag_min'] = round((t - t0).total_seconds() / 60)
        hg = highs(S[g]); dif = [(y - xb, (tt - tb) / 60) for tb, xb, _ in top for tt, y in hg if abs(tt - tb) < 3 * 3600]
        if dif: r['hhw_minus_battery_m'] = dict(n=len(dif), mean=round(st.mean(q[0] for q in dif), 3), sd=round(st.pstdev([q[0] for q in dif]), 3), min=round(min(q[0] for q in dif), 3), max=round(max(q[0] for q in dif), 3), median_lag_min=round(st.median(q[1] for q in dif)))
# ---- B1 with the bay level
BOX = {b['key']: ((b['bbox'][0] + b['bbox'][2]) / 2, (b['bbox'][1] + b['bbox'][3]) / 2) for b in BJ['boxes']}
bay = {k: USGS[k][1:] for k in ('01311850', '01311875', '01311145')}
out['box_gauges'] = {k: {g: round(km(BOX[k], bay[g]), 1) for g in bay} for k in ('hamilton', 'beach84')}
local = {k: min(v, key=v.get) for k, v in out['box_gauges'].items()}; out['local_gauge'] = local
def stats(v, key):
    m = [r[key] - r['obs_in'] for r in v]; w = [r[key] - r['obs_in'] for r in v if r['obs_in'] >= 2]
    return dict(n=len(v), n_wet=len(w), wet_median_abs_miss_in=round(st.median(map(abs, w)), 2), wet_missed_over_6in=sum(abs(q) > 6 for q in w), median_abs_miss_in=round(st.median(map(abs, m)), 2), bias_in=round(sum(m) / len(m), 2), wet_dry_right=f"{sum((r[key] >= 2) == (r['obs_in'] >= 2) for r in v)} of {len(v)}")
out['b1'] = {}
# Beach 84 St: the most still water can give at the sensor, and how long the tide stands over J91's rim and the sensor's ground
G, RIM = 1.023, 1.21; out['beach84_ceiling'] = {}
for date in ('2024-11-15', '2025-03-01'):
    d = dt.date.fromisoformat(date); out['beach84_ceiling'][date] = {}
    for g in ('8518750', '01311850', '01311875'):
        v, _ = series(g, d - dt.timedelta(days=15), d + dt.timedelta(days=15)); tp = D.strptime(out['dates'][date]['gauges'][g]['peak_utc'], '%Y-%m-%d %H:%M').replace(tzinfo=U); w = [x for t, x in v if abs(t - tp) < 6 * H]
        out['beach84_ceiling'][date][g] = dict(peak_m=round(max(w), 3), ceiling_in=round((max(w) - G) / 0.0254, 1), over_rim_m=round(max(w) - RIM, 3), hours_over_rim=round(sum(x > RIM for x in w) / 10, 1))
for nm, f in (('probe_13', '20261210T0600Z-A2reread.json'), ('tsh3_12', '20261210T2210Z-SH3.json')):
    rows = [r for r in json.load(open(os.path.join(here, '..', 'results', f), encoding='utf-8'))['rows'] if r['scored']]; V = []
    for r in rows:
        q = dict(box=r['box'], date=r['date'], name=r['name'], obs_in=r['obs_in'], ground_m=r['ground_m'], ground5_m=r['ground5_m'], battery_or_run_gauge=r['gauge'], hw_run_m=r['hw_m'])
        for tag, g in (('run', None), ('local', local.get(r['box'])), ('inlet', '01311875' if r['box'] in local else None)):
            hw = r['hw_m'] if g is None else out['dates'][r['date']]['gauges'][g]['peak_m']
            q[f'hw_{tag}_m'] = hw; q[f'pt_{tag}_in'] = round(max(0, hw - r['ground_m']) / 0.0254, 2); q[f'r5_{tag}_in'] = round(max(0, hw - r['ground5_m']) / 0.0254, 2)
        q['obs_level_m'] = round(r['ground_m'] + r['obs_in'] * 0.0254, 3) if r['obs_in'] > 0 else None
        V.append(q)
    out['b1'][nm] = dict(source=f, stats={k: stats(V, k) for k in ('pt_run_in', 'pt_local_in', 'pt_inlet_in', 'r5_run_in', 'r5_local_in', 'r5_inlet_in')}, rows=V)
json.dump(out, open(os.path.join(here, 'baygauge.json'), 'w', encoding='utf-8'), indent=1)
print(json.dumps(out['beach84_ceiling'])); [print(r['date'], r['name'], 'observed level', r['obs_level_m'], 'run gauge', r['hw_run_m'], 'local', r['hw_local_m']) for r in out['b1']['probe_13']['rows'] if r['obs_level_m']]; print(out['box_gauges'], local)
for d, R in out['dates'].items():
    print('\n' + d, R['window'])
    for g, r in R['gauges'].items(): print('  ', g, {k: v for k, v in r.items()})
for nm, B in out['b1'].items():
    print('\n' + nm); [print('  ', k, v) for k, v in B['stats'].items()]
    for r in B['rows']: print('    ', r['box'], r['date'], r['name'], 'obs', r['obs_in'], '| pt', r['pt_run_in'], r['pt_local_in'], r['pt_inlet_in'], '| 5m', r['r5_run_in'], r['r5_local_in'], r['r5_inlet_in'])
