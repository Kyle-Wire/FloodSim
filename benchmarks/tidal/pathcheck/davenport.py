"""Why does Davenport Ct 1 flood only from a tide about 0.44 m over its ground? CPU, no solver, no score. DEV date 15 Nov 2024 only.
  1. lowest overland way from open water to the sensor: crest height and place, in raw 3DEP 1 m lidar, the model's 1 m ground and
     the 2 m solver grid, buildings as walls; and the next ways in when the first gap is closed;
  2. the pocket behind the crest: its size, and how fast the crest can fill it on the Inwood tide (weir law, no outflow);
  3. NYC DEP catch basins and outfalls near the sensor (NYC Open Data 2w2g-fk3i, 8rjn-kpsh): the pipe way in, and its level;
  4. the sensor's own start, peak and end on 15 Nov 2024 against the Inwood gauge (NAVD88).
  node benchmarks/tidal/pathcheck/davenport_fetch.mjs <folder>;  python benchmarks/tidal/pathcheck/davenport.py <folder>
"""
import csv, datetime as dt, glob, heapq, json, os, sys
from collections import deque
import numpy as np
from pyproj import Transformer
here = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1]
src = open(os.path.join(here, 'pathcheck.py'), encoding='utf-8').read(); exec(src[src.index('def spill'):src.index('rows, report')])
PJ = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects', 'TIDE-hamilton-2024-11-15', 'pathcheck')
g = json.load(open(PJ + '/meta.json'))['grid']; nx, ny = g['nx'], g['ny']
rd = lambda f, t='<f4': np.fromfile(f, t).reshape(ny, nx)
z, bld, road, nl, raw = rd(PJ + '/z.f32'), rd(PJ + '/bld.u8', 'u1') > 0, rd(PJ + '/road.u8', 'u1') > 0, rd(PJ + '/nlcd.u8', 'u1'), rd(D + '/raw.f32')
fw = Transformer.from_crs('EPSG:4326', g['crs'], always_xy=True); bw = Transformer.from_crs(g['crs'], 'EPSG:4326', always_xy=True)
LON, LAT, ONSET, TIDE = -73.830559, 40.653387, 1.427, 1.561
ij = lambda lon, lat: (lambda x, y: (int(g['y1'] - y), int(x - g['x0'])))(*fw.transform(lon, lat)); sj, si = ij(LON, LAT)
out = dict(sensor=dict(lon=LON, lat=LAT, ground_raw=round(float(raw[sj, si]), 3), ground_model=round(float(z[sj, si]), 3), onset_inwood_scale=ONSET))
# the sea: NLCD open water lower than 0.3 m NAVD88
sea = (nl == 11) & (raw < 0.3); zb = z.reshape(ny // 2, 2, nx // 2, 2); ob = ~bld.reshape(ny // 2, 2, nx // 2, 2); no = ob.sum((1, 3)); z2 = np.where(no > 0, (zb * ob).sum((1, 3)) / np.maximum(no, 1), zb.mean((1, 3))).astype(np.float32)
def look(name, zz, ok, seed, f, c8):
    lev, par = spill(zz, ok, seed, c8); j, i = sj // f, si // f; NX = nx // f; p = path(par, j * NX + i, NX); cr = max(p, key=lambda q: zz[q]); J, I = cr[0] * f, cr[1] * f
    s = (slice(max(0, J - 3), J + 4), slice(max(0, I - 3), I + 4)); lo, la = bw.transform(g['x0'] + (cr[1] + .5) * f, g['y1'] - (cr[0] + .5) * f)
    r = dict(grid=name, crest_m=round(float(lev[j, i]), 3), lon=round(lo, 6), lat=round(la, 6), from_sensor_m=round(float(np.hypot(J - sj, I - si))), path_m=len(p) * f, on_road=bool(road[J:J + f, I:I + f].any()), road_within_3m=bool(road[s].any()), building_within_3m=bool(bld[s].any()), onset_minus_crest=round(ONSET - float(lev[j, i]), 3))
    return r, lev, p, (J, I)
W = []
for name, zz, ok, seed, f, c8 in (('raw lidar 1 m, buildings as walls', raw, ~bld, sea, 1, True), ('raw lidar 1 m, buildings ignored', raw, np.ones_like(bld), sea, 1, True), ('model ground 1 m, buildings as walls', z, ~bld, sea, 1, True), ('solver grid 2 m', z2, no > 2, sea[::2, ::2], 2, False)):
    r, lev, p, c = look(name, zz, ok, seed, f, c8); W.append(r); print(r)
    if name.startswith('raw lidar 1 m, buildings as'): rawlev, rawpath, c0 = lev, p, c
out['ways'] = W
# next ways in: close a 12 m disc at each crest in turn
ok = ~bld.copy(); nxt = []; c = c0; Y, X = np.mgrid[0:ny, 0:nx]
for k in range(4):
    ok &= np.hypot(Y - c[0], X - c[1]) > 6
    if not ok[sj, si]: break
    r, _, _, c = look(f'raw lidar, after closing {k + 1} gap(s)', raw, ok, sea, 1, True); nxt.append(r); print(r)
out['next_ways'] = nxt
# the pocket: cells joined to the sensor below the crest; how wide the crest is at a given level
crest = W[0]['crest_m']; i0, i1, j0, j1 = max(0, si - 400), min(nx, si + 400), max(0, sj - 400), min(ny, sj + 400)
def flood(level, start):
    w = (raw <= level) & ~bld; s = np.zeros_like(w); q = deque([start]); s[start] = w[start]
    while q:
        a, b = q.popleft()
        for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            m, n = a + da, b + db
            if 0 <= m < ny and 0 <= n < nx and w[m, n] and not s[m, n]: s[m, n] = True; q.append((m, n))
    return s
low = flood(crest - 0.005, (sj, si)); vol = lambda L: float(np.clip(L - raw[low], 0, None).sum())
out['pocket'] = dict(crest_m=crest, joins_sea_below_crest=bool((low & sea).any()), area_m2=int(low.sum()), lowest_m=round(float(raw[low].min()), 3), volume_to_crest_m3=round(vol(crest)), extent_m=[int(np.ptp(np.nonzero(low)[1])) + 1, int(np.ptp(np.nonzero(low)[0])) + 1])
R = sorted(glob.glob(os.path.join(os.path.dirname(os.path.dirname(PJ)), 'TIDE-hamilton-2024-11-15-I', 'runs', '2*', 'summary.json')))[-1]
S = json.load(open(R, encoding='utf-8'))['storm']['waterLevel']  # the Inwood record (USGS 01311850, NAVD88) as the TI run used it
T = [dt.datetime.fromisoformat(t.replace('Z', '+00:00')) for t in S['tUTC']]; M = S['m']; ep = np.array([t.timestamp() for t in T]); lvl = lambda t: round(float(np.interp(t.timestamp(), ep, M)), 3)
ev = next(r for r in csv.DictReader(open(os.path.join(here, '..', 'data', 'floodnet-events-slim.csv'), encoding='utf-8')) if r['Sensor Name'] == 'Q - Davenport Ct 1' and r['Flood Start Datetime (GMT)'].startswith('11/15/2024'))
P = lambda s: dt.datetime.strptime(s, '%m/%d/%Y %I:%M:%S %p').replace(tzinfo=dt.timezone.utc); a = P(ev['Flood Start Datetime (GMT)']); pk = a + dt.timedelta(minutes=float(ev['Time to Maximum Flood Depth (minutes)'])); e = P(ev['Flood End Datetime (GMT)']); k = int(np.argmax(M))
out['event_2024_11_15'] = dict(start=str(a), gauge_at_start_m=lvl(a), sensor_peak=str(pk), sensor_peak_level_m=round(float(raw[sj, si]) + float(ev['Maximum Flood Depth (inches)']) * .0254, 3), gauge_at_sensor_peak_m=lvl(pk), gauge_peak=str(T[k]), gauge_peak_m=M[k], end=str(e), gauge_at_end_m=lvl(e))
over = lambda L: [T[n] for n in range(len(T)) if M[n] >= L and abs((T[n] - T[k]).total_seconds()) < 6 * 3600]
for nm, L in (('street_drains_0p95', .95), ('crest', crest)): w = over(L); out['event_2024_11_15'][f'tide_over_{nm}_from'] = str(w[0]); out['event_2024_11_15'][f'tide_over_{nm}_to'] = str(w[-1])
# drains
BA, OF = json.load(open(D + '/basins.json')), json.load(open(D + '/outfalls.json')); sx, sy = fw.transform(LON, LAT)
def near(r):
    lo, la = r['the_geom']['coordinates']; x, y = fw.transform(lo, la); j, i = ij(lo, la); q = raw[max(0, j - 1):j + 2, max(0, i - 1):i + 2]; inside = 0 <= j < ny and 0 <= i < nx
    return dict(id=r['unitid'], m=round(float(np.hypot(x - sx, y - sy))), lon=round(lo, 6), lat=round(la, 6), ground_m=round(float(raw[j, i]), 3) if inside else None, lowest_within_1m=round(float(q.min()), 3) if inside else None, in_pocket=bool(low[j, i]) if inside else None)
out['basins_60m'] = sorted((x for x in map(near, BA) if x['m'] <= 60), key=lambda x: x['m']); out['basins_in_pocket'] = sum(1 for r in map(near, BA) if r['in_pocket'])
out['outfalls_300m'] = sorted((dict(near(r), owner=r.get('ownership'), type=r.get('outfall_ty'), size=r.get('of_size'), where=r.get('location'), to=r.get('receiving_')) for r in OF if near(r)['m'] <= 300), key=lambda x: x['m'])
# when the water gets in: the finished Battery (TO) and Inwood (TI) runs of 15 Nov, first time the sensor's cell is over 5 cm
out['model_2024_11_15'] = {}
for nm, v in (('TO', ''), ('TI', '-I')):
    d = os.path.dirname(sorted(glob.glob(os.path.join(os.path.dirname(os.path.dirname(PJ)), 'TIDE-hamilton-2024-11-15' + v, 'runs', '2*', 'summary.json')))[-1])
    s = json.load(open(d + '/summary.json', encoding='utf-8')); w = s['storm']['waterLevel']; t0 = dt.datetime.fromisoformat(s['storm']['startUTC'].replace('Z', '+00:00'))
    te = [dt.datetime.fromisoformat(q.replace('Z', '+00:00')).timestamp() for q in w['tUTC']]; tw, md = rd(d + '/grids/t_wet.f32'), rd(d + '/grids/max_depth.f32'); L = lambda t: round(float(np.interp(t.timestamp(), te, w['m'])), 3)
    q = t0 + dt.timedelta(seconds=float(tw[sj, si])) if tw[sj, si] >= 0 else None
    out['model_2024_11_15'][nm] = dict(run_start=str(t0), tide_at_start_m=L(t0), sensor_first_5cm=str(q), tide_then_m=q and L(q), peak_level_m=round(float(raw[sj, si] + md[sj, si]), 3))
print(json.dumps(out['model_2024_11_15'], indent=1))
for k in ('pocket', 'event_2024_11_15', 'basins_60m', 'basins_in_pocket'): print(k, json.dumps(out[k], indent=1))
print([(o['id'], o['m'], o['owner'], o['type'], o['size']) for o in out['outfalls_300m'] if o['owner'] == 'DEP' or o['type'] != 'DIRECT'])
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.dates as md_
fig, (A1, A2) = plt.subplots(1, 2, figsize=(13, 5.6), gridspec_kw=dict(width_ratios=[1.15, 1])); R0, R1, C0, C1 = sj - 110, sj + 110, si - 175, si + 75
im = A1.imshow(np.where(bld, np.nan, raw)[R0:R1, C0:C1], cmap='YlGnBu_r', vmin=0.6, vmax=2.0, extent=(C0 - si, C1 - si, sj - R1, sj - R0)); A1.set_facecolor('#b9b9b9')
A1.contourf(np.arange(C0, C1) - si + .5, sj - np.arange(R0, R1) - .5, low[R0:R1, C0:C1].astype(float), levels=[.5, 1.5], colors=['#eb6834'], alpha=.38)
pt = np.array([q for q in rawpath if R0 <= q[0] < R1 and C0 <= q[1] < C1]); A1.plot(pt[:, 1] - si, sj - pt[:, 0], color='#111', lw=1.6)
A1.plot(c0[1] - si, sj - c0[0], 'X', ms=12, mfc='#e34948', mec='white'); A1.annotate(f'lowest gap in the rim\n{crest:.2f} m, at the shore', (c0[1] - si, sj - c0[0]), (-62, 62), color='#111', fontsize=9, arrowprops=dict(arrowstyle='-', color='#111'), bbox=dict(fc='white', ec='none', pad=2), ha='center')
A1.plot(0, 0, 'o', ms=10, mfc='#2a78d6', mec='white'); A1.annotate(f'sensor\n{raw[sj, si]:.2f} m', (0, 0), (38, 28), fontsize=9, arrowprops=dict(arrowstyle='-', color='#111'), bbox=dict(fc='white', ec='none', pad=2), ha='center')
for b in out['basins_60m']: j, i = ij(b['lon'], b['lat']); A1.plot(i - si, sj - j, 's', ms=7, mfc='#eda100', mec='#111')
o = next(x for x in out['outfalls_300m'] if x['id'] == 'JAM-657'); j, i = ij(o['lon'], o['lat']); A1.plot(i - si, sj - j, 'v', ms=11, mfc='#4a3aa7', mec='white'); A1.annotate('city storm outfall, 24 in', (i - si, sj - j), (-118, -62), fontsize=9, arrowprops=dict(arrowstyle='-', color='#111'), bbox=dict(fc='white', ec='none', pad=2), ha='center')
A1.set_title('Davenport Ct is a bowl (orange) behind a low rim', loc='left', fontsize=11); A1.set_xlabel('metres east of the sensor (yellow squares: street drains; grey: buildings)'); A1.set_ylabel('metres north'); fig.colorbar(im, ax=A1, label='ground, lidar (m NAVD88)', shrink=.8)
H = [(q, m) for q, m in zip(T, M) if dt.datetime(2024, 11, 15, 8, tzinfo=dt.timezone.utc) <= q <= dt.datetime(2024, 11, 15, 16, 30, tzinfo=dt.timezone.utc)]
A2.plot([q for q, _ in H], [m for _, m in H], color='#2a78d6', lw=2); A2.annotate('tide, Inwood gauge', (dt.datetime(2024, 11, 15, 14, 40, tzinfo=dt.timezone.utc), .72), fontsize=9)
dr = min(b['lowest_within_1m'] for b in out['basins_60m']); t8 = H[0][0]
for y, tx in ((dr, f'lowest street drain {dr:.2f} m'), (crest, f'lowest gap {crest:.2f} m')): A2.axhline(y, color='#777', lw=1, ls='--'); A2.text(t8, y + .015, tx, fontsize=9, color='#333')
A2.axvline(a, color='#e34948', lw=1.5); A2.plot(a, lvl(a), 'o', ms=9, mfc='#e34948', mec='white'); A2.annotate(f'sensor starts to flood\n{a:%H:%M} UTC, tide {lvl(a):.2f} m', (a, lvl(a)), (a - dt.timedelta(minutes=155), 1.52), fontsize=9, arrowprops=dict(arrowstyle='-', color='#111'))
A2.plot(pk, out['event_2024_11_15']['sensor_peak_level_m'], 'D', ms=8, mfc='#eb6834', mec='white'); A2.annotate(f"street peaks at {out['event_2024_11_15']['sensor_peak_level_m']:.2f} m,\n42 min after the tide", (pk, out['event_2024_11_15']['sensor_peak_level_m']), (pk + dt.timedelta(minutes=45), 1.5), fontsize=9, arrowprops=dict(arrowstyle='-', color='#111'))
A2.set_ylim(.5, 1.68); A2.xaxis.set_major_formatter(md_.DateFormatter('%H:%M')); A2.set_ylabel('m NAVD88'); A2.set_xlabel('15 Nov 2024, UTC'); A2.set_title('The street stays dry until the tide is over the rim', loc='left', fontsize=11); A2.grid(alpha=.25)
for s in ('top', 'right'): A2.spines[s].set_visible(False)
fig.tight_layout(); fig.savefig(os.path.join(here, 'davenport.png'), dpi=130)
json.dump(out, open(os.path.join(here, 'davenport.json'), 'w'), indent=1)
