"""Probe TD (FASTLOOP A6.1): the verdict, written before any run finished. Pools the score.py files of the three tags and reads the minute
series (watch_points.json) of each run. Refuses to run unless all five runs are finished.
  python benchmarks/tidal/pathcheck/tdcompare.py <events.csv> <O2.json> <I2.json> <D2.json> <rim15 output (json lines)> <out.json>
Verdict (A6.1): TID kept against TI if, pooled over the beach84 and edgemere scored readings, the wet median |miss| falls at least 1 in, wet/dry
right does not fall by more than one, SWMM continuity is within 1 % and no node is over its rim in the first 15 min.
"""
import csv, datetime as dt, glob, json, os, statistics as st, sys
csv.field_size_limit(10**9); EVF, O, I, D, RIM, OUT = sys.argv[1:7]; IN = .0254; P = os.environ.get('FLOODSIM_PROJECTS', os.path.expanduser('~/Documents/FloodSim Projects')); day = '2026-04-18'
RUNS = {f'{b}-{t}': None for b, t in (('beach84', 'I2'), ('beach84', 'D2'), ('edgemere', 'I2'), ('edgemere', 'D2'), ('hamilton', 'I2'), ('hamilton', 'O2'))}
for k in RUNS:
    b, t = k.split('-'); r = sorted(glob.glob(f'{P}/TIDE-{b}-{day}-{t}/runs/2*/summary.json')); s = json.load(open(r[-1], encoding='utf-8')) if r else {}
    if not s.get('finished'): sys.exit(f'{k}: not finished, so nothing is read')
    wp = os.path.join(os.path.dirname(r[-1]), 'watch_points.json'); wl = s['storm']['waterLevel']; m = max(range(len(wl['m'])), key=lambda i: wl['m'][i])
    RUNS[k] = dict(dir=os.path.dirname(r[-1]), start=dt.datetime.fromisoformat(s['storm']['startUTC'][:19]), peak=wl['m'][m], at=dt.datetime.fromisoformat(wl['tUTC'][m][:19]), station=wl['station'], commit=s.get('commit'), net=s['results'].get('network') or {}, watch=json.load(open(wp)) if os.path.exists(wp) else None)
pairs = {}
for a, b in (('beach84-I2', 'beach84-D2'), ('edgemere-I2', 'edgemere-D2'), ('hamilton-O2', 'hamilton-I2')):
    h = abs((RUNS[a]['at'] - RUNS[b]['at']).total_seconds()) / 3600; pairs[f'{a} / {b}'] = dict(peaks_m=[RUNS[a]['peak'], RUNS[b]['peak']], at_utc=[str(RUNS[a]['at']), str(RUNS[b]['at'])], apart_h=round(h, 2), same_tide=h < 3)
    print(a, b, pairs[f'{a} / {b}'])
if not all(v['same_tide'] for v in pairs.values()): sys.exit('a pair peaks on different tides: not compared')
S = {t: {(r['box'], r['sensor']): r for r in json.load(open(f))['rows'] if r['date'] == day} for t, f in (('O2', O), ('I2', I), ('D2', D))}
T = lambda s: dt.datetime.strptime(s, '%m/%d/%Y %I:%M:%S %p'); EV = {}; want = {k[1] for t in S for k in S[t]}; hw = RUNS['beach84-I2']['at']
for r in csv.DictReader(open(EVF, encoding='utf-8')):     # only this tide's floods at the scored runs' sensors are kept
    if r['Sensor ID'] in want:
        a, e = T(r['Flood Start Datetime (GMT)']), T(r['Flood End Datetime (GMT)'])
        if a <= hw + dt.timedelta(hours=5) and e >= hw - dt.timedelta(hours=2): EV.setdefault(r['Sensor ID'], []).append((a, e))
def series(k, r):
    """Model at the sensor minute by minute: first time 1 in over the sensor's ground within 8 h of high water, time of the highest level, and the level."""
    R = RUNS[k]; w = R['watch']
    if not w or r['ground_m'] is None: return None
    i = next((i for i, p in enumerate(w['points']) if p['name'] == r['sensor']), None)
    if i is None: return None
    t = [(R['start'] + dt.timedelta(seconds=s) - R['at']).total_seconds() / 3600 for s in w['t']]; v = [x[i] for x in w['wse']]; q = [(a, b) for a, b in zip(t, v) if b is not None and -8 <= a <= 6]
    up = [(a, b) for a, b in q if b - r['ground_m'] >= IN]; top = max(q, key=lambda x: x[1]) if q else None
    return dict(onset_h=round(up[0][0], 2) if up else None, peak_h=round(top[0], 2) if up else None, wet_h=round(len(up) * w['everyS'] / 3600, 2), hours=[round(a, 3) for a, _ in q], level_m=[b for _, b in q])
rows = []
for t, B in (('I2', ('beach84', 'edgemere', 'hamilton')), ('D2', ('beach84', 'edgemere')), ('O2', ('hamilton',))):
    for (b, s), r in S[t].items():
        if b in B: e = EV.get(s, []); rows.append(dict(tag=t, **{k: r[k] for k in ('box', 'sensor', 'name', 'scored', 'ground_m', 'obs_in', 'model_a5_in', 'model_in', 'b1_in', 'hw_m', 'before_in')}, seen_onset_h=round((min(a for a, _ in e) - RUNS['beach84-I2']['at']).total_seconds() / 3600, 2) if e else None, series=series(f'{b}-{t}', r)))
def stat(t, B, key='model_a5_in', only=None):
    v = [r for r in rows if r['tag'] == t and r['box'] in B and r['scored'] and r[key] is not None and (only is None or r['sensor'] in only)]; w = [abs(r[key] - r['obs_in']) for r in v if r['obs_in'] >= 2]
    return dict(n=len(v), n_wet=len(w), wet_median_miss_in=round(st.median(w), 2) if w else None, wet_dry_right=sum((r[key] >= 2) == (r['obs_in'] >= 2) for r in v), wet_missed_over_6in=sum(x > 6 for x in w))
R2 = ('beach84', 'edgemere'); common = {r['sensor'] for r in rows if r['tag'] == 'O2'} & {r['sensor'] for r in rows if r['tag'] == 'I2'}
ti, td = stat('I2', R2), stat('D2', R2); ho, hi = stat('O2', ('hamilton',), only=common), stat('I2', ('hamilton',), only=common)
rim = {j['project']: j for j in map(json.loads, open(RIM))}; cont = {k: float(RUNS[k]['net'].get('errorPct', 'nan')) for k in RUNS}
c = dict(miss_falls_1in=ti['wet_median_miss_in'] is not None and ti['wet_median_miss_in'] - td['wet_median_miss_in'] >= 1, wet_dry_holds=ti['wet_dry_right'] - td['wet_dry_right'] <= 1, continuity_within_1pct=all(abs(cont[f'{b}-D2']) <= 1 for b in R2),
         rim_clear_first_15min=all(rim.get(f'TIDE-{b}-{day}-D2', {}).get('over') == 0 for b in R2))  # a maximum up to the copy: 0 over then = 0 over in the first 15 min
F = {}
for nm, lim in (('Q - Beach 84 St', 6), ('Q - Beach 84 St (2)', 6), ('Q - Beach 35 St/Beach Channel Dr', 6), ('Q - Beach Channel Dr/Beach 38th St', 4)):
    a, b = (next((r for r in rows if r['tag'] == t and r['name'] == nm), None) for t in ('I2', 'D2')); F[nm] = 'no reading' if not a or not b else dict(drains_open_wets_it=b['model_a5_in'] >= 2, within_limit=abs(b['model_a5_in'] - b['obs_in']) <= lim, limit_in=lim, shut_stays_dry=a['model_a5_in'] < 2)
F['hamilton: bay gauge beats The Battery by 1 in'] = ho['wet_median_miss_in'] is not None and ho['wet_median_miss_in'] - hi['wet_median_miss_in'] >= 1
out = dict(made=dt.datetime.now(dt.timezone.utc).isoformat(), tide='19 Apr 2026, 01:54 UTC', pairs=pairs, commits={k: v['commit'] for k, v in RUNS.items()}, rockaway=dict(TI=ti, TID=td), hamilton=dict(TO=ho, TI=hi), swmm_continuity_pct=cont, rim_first_15min=rim, checks=c, TID_kept=all(c.values()), forecast=F, rows=rows)
json.dump(out, open(OUT, 'w'), indent=1, default=str); print(json.dumps({k: v for k, v in out.items() if k != 'rows'}, indent=1, default=str))
for r in rows: q = r['series'] or {}; print(f"{r['tag']} {r['name'][:38]:38s} {'scored' if r['scored'] else 'info':6s} seen {r['obs_in']:5.1f} model {r['model_a5_in']:5.1f}  onset seen {r['seen_onset_h']} model {q.get('onset_h')}  model peak {q.get('peak_h')} h")
