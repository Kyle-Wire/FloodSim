"""Michael 2018, step 1 of STORM2-PLAN.md (EXP-2026-407): the CPU data check on the TEST half. Read once.
Same formulas as Sandy (baseline.py, sensor_check.py s4x): for each scorable TEST mark,
  gauge edge  = peak at the nearest COMPLETE CO-OPS gauge within 60 km  minus the mark (m, NAVD88);
  sensor edge = peak at the nearest unflagged USGS sensor at least 0.5 km from the mark (within 60 km) minus the mark.
Scorable: TEST bucket, datum NAVD88, elevation present, outdoors, quality Fair or better, both edges defined.
Sensor peaks kept: datum NAVD88; flagged "peak suspect" by flag-sensors.py's rule (more than 60 min before every timed
sensor within 15 km AND more than 0.3 m below their median) are skipped. Wave-flagged (open coast) marks are scored
apart and never count toward the line. PASS LINE (STORM2-PLAN.md, written 10 Dec): sensor edge "holds" if its median
|miss| over non-wave marks beats the gauge edge by 2 in (0.0508 m) or more. Groups for the residual table = the
split cell. Writes results/michael-step1.json, residuals/michael-step1.csv + .meta.json (bucket TEST).
  python benchmarks/surge/data-check-michael.py
"""
import csv, datetime as dt, json, math, os, statistics as S
HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n); FT = 0.3048
km = lambda a, b, c, d: 6371 * math.hypot((d - b) * math.pi / 180 * math.cos((a + c) * math.pi / 360), (c - a) * math.pi / 180)
LOC = {m['id']: m for m in json.load(open(D('michael-marks-loc.json'), encoding='utf-8'))['marks']}
EL = json.load(open(D('michael-test-marks.json'), encoding='utf-8'))['marks']
G = {k: g for k, g in json.load(open(D('michael-coops-peaks.json'))).items() if g.get('navd') and g.get('complete')}
SP = json.load(open(D('michael-sensor-peaks.json'), encoding='utf-8'))
for p in SP['peaks']:                             # STN sends stages as text
    if p['peak_stage_ft'] is not None: p['peak_stage_ft'] = float(p['peak_stage_ft'])
P = [p for p in SP['peaks'] if p['peak_stage_ft'] is not None and 'NAVD' in str(p['datum']).upper()]


TZ = {'UTC': 0, 'GMT': 0, 'EST': -5, 'EDT': -4, 'CST': -6, 'CDT': -5}
def when(p):                                     # peak time in UTC; a time with an unknown zone is not timed
    try: t = dt.datetime.fromisoformat(str(p['peak_date']).replace('Z', '')[:19])
    except ValueError: return None
    z = str(p.get('time_zone') or 'UTC').upper()
    return t - dt.timedelta(hours=TZ[z]) if z in TZ else None


for p in P:
    t = when(p); nb = [q for q in P if q is not p and when(q) and km(p['lat'], p['lon'], q['lat'], q['lon']) <= 15]
    p['suspect'] = bool(t and nb and all((when(q) - t).total_seconds() > 3600 for q in nb) and p['peak_stage_ft'] * FT < S.median(q['peak_stage_ft'] * FT for q in nb) - 0.3)
U = [p for p in P if not p['suspect']]
for p in SP['peaks']: p.setdefault('suspect', None)          # as flag-sensors.py: the field is added, nothing else changes
json.dump(SP, open(D('michael-sensor-peaks.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
rows, dropped = [], {}
def drop(k): dropped[k] = dropped.get(k, 0) + 1
for e in EL:
    m = LOC[e['id']]
    if m['bucket'] != 'TEST': raise SystemExit('non-TEST mark in the TEST file')
    if e['elev_ft'] is None: drop('no elevation'); continue
    if 'NAVD' not in str(e['datum']).upper().replace(' ', ''): drop('datum not NAVD88'); continue
    if m['indoors'] or not m['quality'].startswith(('Good', 'Excellent', 'Fair')): drop('indoors or quality below Fair'); continue
    wse = e['elev_ft'] * FT
    g = min(((km(m['lat'], m['lon'], x['lat'], x['lon']), k) for k, x in G.items()), default=(1e9, None))
    s = min(((km(m['lat'], m['lon'], p['lat'], p['lon']), i) for i, p in enumerate(U) if km(m['lat'], m['lon'], p['lat'], p['lon']) >= 0.5), default=(1e9, None))
    if g[0] > 60: drop('no complete gauge within 60 km'); continue
    if s[0] > 60: drop('no sensor 0.5-60 km'); continue
    rows.append(dict(id=e['id'], cell=f"{m['cell'][0]}_{m['cell'][1]}", lat=m['lat'], lon=m['lon'], water=m['water'], wave=m['wave_flag'], wse=round(wse, 3),
                     gauge=g[1], gauge_km=round(g[0], 1), err_gauge=round(G[g[1]]['peak'] - wse, 3),
                     sensor=U[s[1]]['site'], sensor_km=round(s[0], 2), err_sensor=round(U[s[1]]['peak_stage_ft'] * FT - wse, 3)))
med = lambda v: round(S.median(map(abs, v)), 3) if v else None
lean = lambda v: round(S.median(v), 3) if v else None
def stat(r): return dict(n=len(r), cells=len({x['cell'] for x in r}), gauge_median_abs=med([x['err_gauge'] for x in r]), gauge_lean=lean([x['err_gauge'] for x in r]),
                         sensor_median_abs=med([x['err_sensor'] for x in r]), sensor_lean=lean([x['err_sensor'] for x in r]))
core = [r for r in rows if not r['wave']]
c = stat(core); gain = None if not core else round(c['gauge_median_abs'] - c['sensor_median_abs'], 3)
out = dict(rule='sensor edge holds if median |miss| over non-wave TEST marks beats the gauge by >= 0.0508 m', dropped=dropped,
           sensors=dict(navd88=len(P), suspect=sum(p['suspect'] for p in P)), gauges_complete=sorted(G),
           non_wave=c, wave_flagged=stat([r for r in rows if r['wave']]),
           by_water={w: stat([r for r in rows if r['water'] == w]) for w in sorted({r['water'] for r in rows})},
           gain_m=gain, verdict=None if gain is None else ('HOLDS' if gain >= 0.0508 else 'DOES NOT HOLD'))
os.makedirs(os.path.join(HERE, 'results'), exist_ok=True)
json.dump(out, open(os.path.join(HERE, 'results', 'michael-step1.json'), 'w'), indent=1)
with open(os.path.join(HERE, 'residuals', 'michael-step1.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]) if rows else ['id']); w.writeheader(); w.writerows(rows)
json.dump({'schema': 'physlib-residual-table/1', 'engine': 'FloodSim (no model: edge levels only)', 'bucket': 'TEST', 'y': 'err_gauge, err_sensor',
           'y_def': 'edge level minus observed mark (positive = edge too high)', 'unit': 'm', 'groups': 'cell', 'coords': ['lon', 'lat'],
           'inputs': {'err_sensor': {'uses_obs': False, 'meaning': 'USGS sensor peak (a measurement, but not of the mark)'}, 'err_gauge': {'uses_obs': False}}},
          open(os.path.join(HERE, 'residuals', 'michael-step1.meta.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
