"""Why do Snake Rd 1 and Church Rd flood later than the map (or the modelled drain) says? CPU, no solver, no score. DEV only: every date in or
beside a TEST or SEALED episode (sites.json, boxes.json also_held) is dropped from the floods and from the gauge record before use.
  1. every DEV flood against the Inwood gauge (USGS 01311850, 62620, NAVD88): tide when it starts and ends, street peak below tide peak, lag;
     street peak = model ground at the sensor + FloodNet's depth; "tide-timed" = 2 in or more, peak 45 min before to 150 min after a tide over 1.0 m;
  2. land paths in both lidar surveys (cached by inputs.py), buildings left out: Church Rd's marsh, its way to the bay and to the street.
  python benchmarks/tidal/pathcheck/streets.py <inputs.py cache> <folder of gauge records 01311850_*.json>
"""
import csv, datetime as dt, glob, heapq, json, os, sys
import numpy as np
from pyproj import Transformer
from scipy.ndimage import label
csv.field_size_limit(10**9); C, GA = sys.argv[1:3]; here = os.path.dirname(os.path.abspath(__file__)); T0 = os.path.join(here, '..'); IN = .0254
src = open(os.path.join(here, 'pathcheck.py'), encoding='utf-8').read(); exec(src[src.index('def spill'):src.index('rows, report')])
SJ, BJ = (json.load(open(os.path.join(T0, f))) for f in ('sites.json', 'boxes.json')); SEN = {r['Sensor Name']: r for r in csv.DictReader(open(os.path.join(T0, 'data/floodnet-sensors.csv'), encoding='utf-8'))}; INP = {r['sensor']: r for r in json.load(open(os.path.join(here, 'inputs.json')))['rows']}
held = {dt.date.fromisoformat(d) for d in BJ.get('also_held', [])} | {dt.date.fromisoformat(e['start']) + dt.timedelta(days=i) for e in SJ['episodes'] if e['role'] != 'DEV' for i in range(-1, e['days'] + 1)}
g = {}
for f in glob.glob(os.path.join(GA, '01311850_*.json')):
    S = json.load(open(f))['value']['timeSeries']
    for x in (S[0]['values'][0]['value'] if S else []):
        d = dt.datetime.fromisoformat(x['dateTime'])
        if float(x['value']) > -900 and d.date() not in held: g[d.timestamp()] = float(x['value']) * .3048
gt = np.array(sorted(g)); gv = np.array([g[k] for k in gt]); T = lambda s: dt.datetime.strptime(s, '%m/%d/%Y %I:%M:%S %p').replace(tzinfo=dt.timezone.utc); out = dict(floods={}, land={})
NM = {'Q - Brookville Blvd/ Snake Rd 1': 'Snake Rd 1', 'Q - Brookville Blvd/ Snake Rd 3': 'Snake Rd 3, 640 m north', 'Q - Church Rd/E 6th Rd': 'Church Rd'}; pts = {}
for n in NM:
    z = INP[n]['g_model']; R = []
    for r in csv.DictReader(open(os.path.join(T0, 'data/floodnet-events-slim.csv'), encoding='utf-8')):
        if r['Sensor Name'] != n: continue
        a = T(r['Flood Start Datetime (GMT)']); s = a.timestamp()
        if (a - dt.timedelta(hours=5)).date() in held or not (abs(gt - s) < 600).any(): continue
        L = float(r['Maximum Flood Depth (inches)']); pk = s + 60 * float(r['Time to Maximum Flood Depth (minutes)']); e = T(r['Flood End Datetime (GMT)']).timestamp(); k = np.argmax(np.where(abs(gt - pk) < 3 * 3600, gv, -9))
        R.append((np.interp(s, gt, gv), z + L * IN, gv[k], (pk - gt[k]) / 60, np.interp(e, gt, gv), L))
    A = np.array(R, float); B = A[(A[:, 3] > -45) & (A[:, 3] < 150) & (A[:, 2] > 1) & (A[:, 5] >= 2)]; q = lambda v, d=2: [round(float(x), d) for x in np.percentile(v, [25, 50, 75])]; pts[n] = B
    out['floods'][n] = dict(floods=len(A), tide_timed=len(B), ground_m=z, tide_at_start_m=q(B[:, 0]), street_peak_below_tide_peak_in=q((B[:, 2] - B[:, 1]) / IN, 1), lag_min=q(B[:, 3], 0), tide_at_end_m=q(B[:, 4])); print(NM[n], out['floods'][n])
fw = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True); bw = Transformer.from_crs('EPSG:32618', 'EPSG:4326', always_xy=True); w, s, e, n = -73.833, 40.592, -73.806, 40.626  # inputs.py WIDE['broadchannel']
X, Y = zip(*(fw.transform(*p) for p in ((w, s), (e, s), (e, n), (w, n)))); x0, y1 = int(min(X)), int(max(Y)) + 1; nx, ny = int(max(X)) + 1 - x0, y1 - int(min(Y)); rd = lambda k: np.fromfile(os.path.join(C, f'broadchannel-wide-{k}.f32'), '<f4').reshape(ny, nx)
SR = INP['Q - Church Rd/E 6th Rd']; x, y = fw.transform(SR['lon'], SR['lat']); j, i = int(y1 - y), int(x - x0); M = rd('model'); J, I = j - 120, i + 20   # a cell of the marsh north of the street
for k in ('model', 'nyc2017'):
    z = rd(k); z = np.nan_to_num(np.where(np.isfinite(z) | ~(M <= .2), z, -2), nan=99); lb, m = label(z <= .2); a = np.bincount(lb.ravel()); ed = set(np.unique(np.r_[lb[0], lb[-1], lb[:, 0], lb[:, -1]])); sea = np.isin(lb, [q for q in range(1, m + 1) if a[q] >= 2e4 and q in ed])
    seed = np.zeros_like(sea); seed[J, I] = True; ok = np.ones_like(sea); st, _ = spill(z, ok, seed, True); ma, pa = spill(z, ok, sea, True); p = path(pa, J * nx + I, nx); c = max(p, key=lambda q: z[q]); lo, la = bw.transform(x0 + c[1] + .5, y1 - c[0] - .5); lb, _ = label(z <= 1., np.ones((3, 3)))
    out['land'][k] = dict(marsh_to_street_opens_m=round(float(st[j, i]), 3), bay_to_marsh_opens_m=round(float(ma[J, I]), 3), at=[round(la, 5), round(lo, 5)], marsh_ha_at_1m=round(float((lb == lb[J, I]).sum()) / 1e4, 1)); print(k, out['land'][k])
json.dump(out, open(os.path.join(here, 'streets.json'), 'w'), indent=1)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(figsize=(9, 6.6)); ax.plot([1.1, 1.65], [1.1, 1.65], color='#191919', lw=1.5); ax.text(1.275, 1.315, 'street as high as the tide', rotation=32, fontsize=9.5, ha='center')
for n, c, m in zip(NM, ('#257de0', '#8fc1f5', '#f47230'), 'osD'): B = pts[n]; ax.plot(B[:, 2], B[:, 1], m, ms=8, mfc=c, mec='white', mew=1, label=f"{NM[n]} ({len(B)} floods)")
ax.set_xlim(1.15, 1.63); ax.set_ylim(.9, 1.5); ax.set_xlabel('Highest tide at the Inwood bay gauge (m NAVD88)'); ax.set_ylabel('Highest water on the street (m NAVD88)'); ax.grid(color='#eee'); ax.set_axisbelow(True); ax.legend(frameon=False, loc='upper left', bbox_to_anchor=(0, -.12), ncol=3); [ax.spines[s].set_visible(False) for s in ('top', 'right')]
a, b = (out['floods'][n]['street_peak_below_tide_peak_in'][1] for n in ('Q - Brookville Blvd/ Snake Rd 1', 'Q - Church Rd/E 6th Rd')); fig.suptitle(f'Water beside both streets never reaches the bay\'s level', x=.02, ha='left', fontsize=14, fontweight='bold'); fig.text(.02, .925, f'Typical flood peaks {a:.0f} in below the tide at Snake Rd and {b:.0f} in below at Church Rd, about half an hour late. Both sit beside a marsh.', fontsize=9.5, color='#666', va='top')
fig.subplots_adjust(top=.86, bottom=.17, left=.09, right=.98); fig.savefig(os.path.join(here, 'streets.png'), dpi=150)
