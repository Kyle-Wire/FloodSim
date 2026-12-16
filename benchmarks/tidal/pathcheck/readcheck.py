"""Sensor read check (CPU only, no run): is a miss at the six scored Jamaica Bay sensors a water-level miss or a ground miss?
Inputs: the FloodNet sensor table; raw 3DEP patches (readcheck_dem.mjs); the model's own 1 m ground, building and road masks
(dump.mjs); the finished TO and TI runs' max_wse / max_depth grids; DEV depths already in the results files; onset.csv (made
without TEST, SEALED or 26-27 Sep 2026 days); baygauge.json. For the outage question only: the DATES of Russell St 1 floods
near 1 Mar 2025, held-out days and 2023-09-29 dropped, depths not read. -> readcheck.json, readcheck.png
"""
import csv, datetime as dt, json, os, statistics as st
import numpy as np
from pyproj import Transformer
here = os.path.dirname(os.path.abspath(__file__)); up = os.path.join(here, '..')
ROOT = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'))
J = lambda *p: json.load(open(os.path.join(*p), encoding='utf-8'))
DEM = J(here, 'readcheck_dem.json'); BG = J(here, 'baygauge.json')['dates']; IN = 0.0254; tr = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True)
SEN = {r['Sensor Name']: r for r in csv.DictReader(open(os.path.join(up, 'data', 'floodnet-sensors.csv'), encoding='utf-8'))}
ON = {r['name']: r for r in csv.DictReader(open(os.path.join(up, 'triage', 'onset.csv'), encoding='utf-8'))}
RES = {'TO': J(up, 'results', '20261210T0600Z-A2reread.json')['rows'], 'TI': J(up, 'results', '20261211T1016Z-I.json')['rows']}
f = lambda v: None if v is None or not np.isfinite(v) else round(float(v), 3)
mmm = lambda a: dict(n=int(a.size), min=f(a.min()), median=f(np.median(a)), max=f(a.max())) if a.size else None
def ras(p, n, g): return np.fromfile(os.path.join(p, n), np.uint8 if n.endswith('u8') else '<f4').reshape(g['ny'], g['nx'])
LAY = {}
for b in ('hamilton', 'beach84'):
    p = os.path.join(ROOT, f'TIDE-{b}-2024-11-15', 'pathcheck'); g = J(p, 'meta.json')['grid']; LAY[b] = dict(g=g, **{k: ras(p, n, g) for k, n in (('z', 'z.f32'), ('bld', 'bld.u8'), ('road', 'road.u8'), ('nlcd', 'nlcd.u8'))})
def dist(g, x, y): jj, ii = np.mgrid[0:g['ny'], 0:g['nx']]; return np.hypot(g['x0'] + (ii + .5) * g['dx'] - x, g['y1'] - (jj + .5) * g['dx'] - y)
# Sandy Hook's onset level moved to the Inwood scale with the mean of the 30-day higher-high differences (baygauge.json)
SHIFT = st.mean(d['gauges']['01311850']['hhw_minus_battery_m']['mean'] - d['gauges']['8531680']['hhw_minus_battery_m']['mean'] for d in BG.values())
out = dict(inwood_minus_sandyhook_m=round(SHIFT, 3), sensors={}, rows=[])
for name, D in DEM.items():
    r = SEN[name]; b = 'beach84' if 'Beach 84' in name else 'hamilton'; L = LAY[b]; x, y = tr.transform(D['lon'], D['lat']); d = dist(L['g'], x, y); c = np.unravel_index(d.argmin(), d.shape); open_ = L['bld'] == 0
    rz = np.array(D['z']).reshape(D['grid']['ny'], D['grid']['nx']); rd = dist(D['grid'], x, y); rc = np.unravel_index(rd.argmin(), rd.shape)
    win = d < 60; dr = float(d[win & (L['road'] > 0)].min()) if (win & (L['road'] > 0)).any() else None; db = float(d[win & (L['bld'] > 0)].min()) if (win & (L['bld'] > 0)).any() else None
    g = float(L['z'][c]); low = float(r['Sensor Ground Height Above Local Low Point (inches)']) * IN; z0 = float(ON[name]['z0'])
    s = dict(box=b, lon=D['lon'], lat=D['lat'], street=r['Street Name'], installed=r['Date Installed'], removed=r['Date Removed'] or None, coord_decimals=5 if abs(D['lon'] * 1e5 - round(D['lon'] * 1e5)) < 1e-6 and abs(D['lat'] * 1e5 - round(D['lat'] * 1e5)) < 1e-6 else 6,
             height_above_local_low_m=round(low, 3), ground_model_m=f(g), ground_raw_lidar_m=f(rz[rc]),
             cell='building' if L['bld'][c] else 'street' if L['road'][c] else 'off street, open', m_to_street=f(dr), m_to_building=f(db), nlcd=int(L['nlcd'][c]),
             model={f'{R}m': mmm(L['z'][(d <= R) & open_]) for R in (2, 5, 10)}, raw={f'{R}m': mmm(rz[rd <= R]) for R in (2, 5, 10)}, street_10m=mmm(L['z'][(d <= 10) & open_ & (L['road'] > 0)]),
             point_above_low_m={f'{R}m': f(g - L['z'][(d <= R) & open_].min()) for R in (5, 10, 20)}, onset_sandyhook_m=z0, onset_inwood_scale_m=round(z0 + SHIFT, 3), onset_minus_ground_m=round(z0 + SHIFT - g, 3), onset_csi=round(float(ON[name]['csi']), 2))
    out['sensors'][name] = s
    for date in ('2024-11-15', '2025-03-01'):
        q = dict(name=name, date=date, inwood_m=BG[date]['gauges']['01311850']['peak_m'], rockaway_inlet_m=BG[date]['gauges']['01311875']['peak_m'], ground_point=s['ground_model_m'], ground_5m_low=s['model']['5m']['min'], ground_2m_median=s['model']['2m']['median'])
        for v in ('TO', 'TI'):
            o = next(t for t in RES[v] if t['name'] == name and t['date'] == date); q['obs_in'] = o['obs_in']
            rp = os.path.join(ROOT, o['project'], 'runs', o['run'], 'grids'); md = np.nan_to_num(ras(rp, 'max_depth.f32', L['g']), nan=0); ws = ras(rp, 'max_wse.f32', L['g']); md[md < 0] = 0
            n5 = (d <= 5) & open_; wet = n5 & (md > 0.02) & (ws > -50); lev = float(np.median(ws[wet])) if wet.any() else None; n2 = (d <= 2) & open_
            q[v] = dict(wse_point=f(ws[c]) if md[c] > 0.005 else None, wse_5m_median=f(lev) if lev is not None else None, wse_5m_range=[f(ws[wet].min()), f(ws[wet].max())] if wet.any() else None, wet_share_5m=round(float(wet.sum() / n5.sum()), 2),
                        point=round(float(md[c]) / IN, 2), low5=round(float(md[n5].max()) / IN, 2), med2=round(float(np.median(md[n2])) / IN, 2), level5=round(max(0.0, lev - g) / IN, 2) if lev is not None else 0.0)
        if q['obs_in'] > 0: q.update(level_point=round(g + q['obs_in'] * IN, 3), level_5m_low=round(s['model']['5m']['min'] + q['obs_in'] * IN, 3))
        out['rows'].append(q)
def stats(v, k):
    R = out['rows']; w = [abs(q[v][k] - q['obs_in']) for q in R if q['obs_in'] >= 2]
    return dict(wet_median_abs_miss_in=round(st.median(w), 2), over_6in=sum(m > 6 for m in w), bias_in=round(sum(q[v][k] - q['obs_in'] for q in R) / len(R), 2), wet_dry_right=sum((q[v][k] >= 2) == (q['obs_in'] >= 2) for q in R))
out['reads'] = {k: {v: stats(v, k) for v in ('TO', 'TI')} for k in ('point', 'low5', 'med2', 'level5')}
# Russell St 1 around 1 Mar 2025: dates only
held = {dt.date(2023, 9, 29)}; S = J(up, 'sites.json')
for ep in S['episodes']:
    if ep['role'] != 'DEV': held |= {dt.date.fromisoformat(ep['start']) + dt.timedelta(days=i) for i in range(-1, ep['days'] + 1)}
for h in J(up, 'boxes.json')['also_held']: held.add(dt.date.fromisoformat(h))
E_ = []
for r in csv.DictReader(open(os.path.join(up, 'data', 'floodnet-events-slim.csv'), encoding='utf-8')):
    a = dt.datetime.strptime(r['Flood Start Datetime (GMT)'], '%m/%d/%Y %I:%M:%S %p')
    if (a - dt.timedelta(hours=5)).date() not in held: E_.append((r['Sensor ID'], a))
sid = SEN['Q - Russell St 1']['Sensor ID']; t0 = dt.datetime(2025, 3, 1, 13, 48); ev = sorted(a for i, a in E_ if i == sid)
out['russell_outage'] = dict(last_before=str(max(a for a in ev if a < t0)), first_after=str(min(a for a in ev if a > t0)), floods_per_month={m: sum(a.strftime('%Y-%m') == m for a in ev) for m in ('2024-11', '2024-12', '2025-01', '2025-02', '2025-03', '2025-04', '2025-05')},
                             inwood_minus_ground_m=round(1.292 - out['sensors']['Q - Russell St 1']['ground_model_m'], 3), inwood_minus_onset_m=round(1.292 - out['sensors']['Q - Russell St 1']['onset_inwood_scale_m'], 3), sandyhook_peak_m=BG['2025-03-01']['gauges']['8531680']['peak_m'])
json.dump(out, open(os.path.join(here, 'readcheck.json'), 'w', encoding='utf-8', newline='\n'), indent=1, default=float)
for n, s in out['sensors'].items(): print('\n' + n); [print('  ', k, v) for k, v in s.items()]
print(); [print(json.dumps(q, default=float)) for q in out['rows'] if q['obs_in'] or any(q[v]['low5'] for v in ('TO', 'TI'))]
[print(k, v, s) for k, w in out['reads'].items() for v, s in w.items()]; print(out['russell_outage'], SHIFT)

# chart: water levels on 15 Nov 2024
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
INK, MUTE, GRID, TO, TI = '#0b0b0b', '#52514e', '#e4e3df', '#2a78d6', '#eb6834'
plt.rcParams.update({'font.family': 'Segoe UI', 'font.size': 10, 'text.color': INK, 'axes.labelcolor': MUTE, 'xtick.color': MUTE, 'ytick.color': INK})
R = [q for q in out['rows'] if q['date'] == '2024-11-15']; fig, a = plt.subplots(figsize=(10.5, 5.6), facecolor='#fcfcfb'); a.set_facecolor('#fcfcfb')
for x, lab, al in ((1.463, 'Battery peak', 'right'), (1.561, 'Inwood peak', 'left')): a.axvline(x, color=MUTE, lw=1, ls=(0, (4, 3)), zorder=0); a.text(x + (0.006 if al == 'left' else -0.006), len(R) - 0.42, f'{lab} {x:.2f}', ha=al, color=MUTE, fontsize=9)
for i, q in enumerate(R):
    y = len(R) - 1 - i; a.plot([q['ground_point']] * 2, [y - .3, y + .3], color='#b5b3ac', lw=5, zorder=1); a.plot([q['level_point']] * 2, [y - .34, y + .34], color=INK, lw=2.6, zorder=3)
    a.scatter(q['level_5m_low'], y, s=60, marker='D', facecolor='#fcfcfb', edgecolor=INK, lw=1.4, zorder=3)
    for v, c, o in (('TO', TO, .17), ('TI', TI, -.17)):
        if q[v]['wse_5m_median'] is not None: a.scatter(q[v]['wse_5m_median'], y + o, s=58, color=c, edgecolor='#fcfcfb', lw=1.5, zorder=4)
    if q['TI']['wse_5m_median'] is None: a.text(q['ground_point'] + .015, y - .02, 'model dry in both runs', color=MUTE, fontsize=9, va='center')
a.set_yticks(range(len(R))); a.set_yticklabels([q['name'].replace('Q - ', '') for q in R][::-1]); a.set_ylim(-.6, len(R) - .2); a.set_xlabel('Level, m NAVD88'); a.grid(axis='x', color=GRID, lw=.8); a.set_axisbelow(True); a.tick_params(length=0)
for k in ('top', 'right', 'left'): a.spines[k].set_visible(False)
a.spines['bottom'].set_color(GRID)
h = [plt.Line2D([], [], color='#b5b3ac', marker='|', ls='', ms=13, mew=5), plt.Line2D([], [], color=INK, marker='|', ls='', ms=13, mew=2.6), plt.Line2D([], [], color=INK, marker='D', mfc='#fcfcfb', ls='', ms=7), plt.Line2D([], [], color=TO, marker='o', ls='', ms=7), plt.Line2D([], [], color=TI, marker='o', ls='', ms=7)]
fig.suptitle('15 Nov 2024: with the Inwood tide, the model water level is within 0.04 m of the observed one at three of six sensors', x=.012, ha='left', fontsize=12.5, fontweight='semibold')
fig.legend(h, ['Ground at the sensor', 'Observed level (sensor ground)', 'Same reading on the lowest ground within 5 m', 'Model, Battery (TO)', 'Model, Inwood (TI)'], loc='upper left', bbox_to_anchor=(.005, .94), ncol=5, frameon=False, fontsize=9, handletextpad=.3, columnspacing=1.2)
fig.tight_layout(rect=(0, 0, 1, .89)); fig.savefig(os.path.join(here, 'readcheck.png'), dpi=160)
