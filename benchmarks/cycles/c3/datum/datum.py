"""EXP-2026-110 (T0/T2, CPU, DEV only): gauge-datum check. Data only, nothing here judges the pass line.
Lidar water return at the gauge minus the flight-day stage in NAVD88, with the USGS altitude method and accuracy.

Reuses ../dempos/dempos.py (EXP-103: cached http, EPT box read, DEM window, stem snap, USGS daily values) unchanged.
Gauges with no USGS EPT cloud are read from the USGS LAZ tiles of the project that made the served DEM (TILES below).
  py -3 -W ignore datum.py [--no-lidar] [site ...]   -> datum.json, datum.csv   (log: SPARC Live Flood--river-exp110.log)
"""
import os, sys, json, csv, math, time, datetime as dt, traceback
LOG = os.environ['SPARC_LOG'] = os.environ.get('SPARC_LOG') or os.path.join(os.path.expanduser('~'), 'sparc-live', 'logs', 'Flood--river-exp110.log')
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..', 'dempos'))
import numpy as np, dempos as D
from lazpart import Part
from pyproj import Transformer
from scipy.spatial import cKDTree
C = os.path.join(H, '.cache'); log = D.log; WIN = D.WIN
R_GAUGE, R_STEM, MIN9 = 30.0, 10.0, 10   # m, m, fewest class-9 points for the class-9 median
LPC = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/'; FTUS = 1200 / 3937
# site: (horizontal EPSG, Z to metres, folder, tiles); CRS and Z unit from WESM.csv (horiz_crs, vert_crs 5703 = m, 6360 = US ft)
TILES = {
 '01452000': (6565, FTUS, 'PA_AllentownOrthoLidar_D24/PA_AllentownOrthoLidar_1_D24', ['PA_AllentownOrthoLidar_D24_475904CA']),
 '0242354750': (6345, 1, 'AL_19County_B24/AL_19Co_3_B24', ['AL_19County_B24_16S_EB_1886', 'AL_19County_B24_16S_EB_1786', 'AL_19County_B24_16S_EB_1885', 'AL_19County_B24_16S_EB_1785']),
 '03307000': (6473, FTUS, 'KY_CentralEast_A23/KY_CentralEast_?_A23', ['KY_CentralEast_A23_N159E249']),
 '05063398': (6343, 1, 'MN_RedRiver_D23/MN_RedRiver_1_D23', ['MN_RedRiver_D23_698_5221', 'MN_RedRiver_D23_698_5220']),
 '06342260': (6343, 1, 'ND_Phase11_C24/ND_Phase11_2_C24', ['ND_Phase11_C24_14tlt320120']),
 '06402430': (6342, 1, 'SD_Southwest_NRCS_SD_2018_D18/SD_Southwest_B5_2018', ['SD_Southwest_NRCS_SD_2018_D18_13TFJ220260', 'SD_Southwest_NRCS_SD_2018_D18_13TFJ230260']),
 '06836500': (6343, 1, 'NE_NRCS_OrthoLidar_2017_D18/NE_NRCS_OrthoLidar_B2_2017', ['NE_NRCS_OrthoLidar_2017_D18_14T_LK_5745']),
 '09143000': (6342, 1, 'CO_CONMGaps_D24/CO_CONMGaps_2_D24', ['CO_CONMGaps_D24_13SBD5218', 'CO_CONMGaps_D24_13SBD5219']),
}
EPT_EXTRA = {'07326000': 'OK_WashitaRiver_14NAD83_2009'}  # same project as the served DEM; c2 geo.py left it out because it found no usable GPS day

def tile_points(sid, zone, box):
    """points of the gauge's tiles inside the UTM box: x, y (UTM), z (m), class, GPS time. Only the LAZ chunks near the box are read
    (lazpart.py): the chunk whose first point is nearest is read first, then every chunk whose predicted footprint touches the box; o['cells_covered'] checks for a missed chunk"""
    epsg, kz, folder, names = TILES[sid]; to = Transformer.from_crs(32600 + zone, epsg, always_xy=True); back = Transformer.from_crs(epsg, 32600 + zone, always_xy=True)
    X, Y = to.transform([box[0], box[2], box[0], box[2]], [box[1], box[1], box[3], box[3]]); xa, xb, ya, yb = min(X), max(X), min(Y), max(Y); out, info = [], []
    for n in names:
        t = None
        for fo in ([folder.replace('?', str(k)) for k in (1, 2, 3)] if '?' in folder else [folder]):
            try: t = Part(f'{LPC}{fo}/LAZ/USGS_LPC_{n}.laz', C, D.S); break
            except FileNotFoundError: continue
        if t is None: info.append(f'{n}: not on the server'); continue
        bb = t.bbox
        if bb[0] > xb or bb[2] < xa or bb[1] > yb or bb[3] < ya: continue
        F = t.firsts(); got = {}; k = int(np.argmin(np.hypot(F[:, 0] - (xa + xb) / 2, F[:, 1] - (ya + yb) / 2))); got[k] = t.chunk(k); want = set()
        for _ in range(6):   # predicted chunk footprint = first point + median (min, max) offsets of the chunks read, 25 % margin
            O = np.median([[c[:, 0].min() - F[i, 0], c[:, 0].max() - F[i, 0], c[:, 1].min() - F[i, 1], c[:, 1].max() - F[i, 1]] for i, c in got.items()], axis=0); w, h = .25 * (O[1] - O[0]), .25 * (O[3] - O[2])
            want = [i for i in range(len(F)) if i not in got and F[i, 0] + O[0] - w <= xb and F[i, 0] + O[1] + w >= xa and F[i, 1] + O[2] - h <= yb and F[i, 1] + O[3] + h >= ya]
            if not want or len(got) >= 60: break
            for i in want[:12 if len(got) > 1 else 4]: got[i] = t.chunk(i)
        # a chunk can start in one block and run into the next: while 10 m cells near the gauge are empty, read the index neighbours
        # of the chunks that hold points there (at most 4 rounds)
        u = (xb - xa) / 8; cell = lambda c: {(int(a), int(b)) for a, b in zip((c[:, 0] - xa) // u, (c[:, 1] - ya) // u) if 0 <= a < 8 and 0 <= b < 8}
        wantc = {(a, b) for a in range(8) for b in range(8) if bb[0] <= xa + (a + .5) * u <= bb[2] and bb[1] <= ya + (b + .5) * u <= bb[3]}
        for _ in range(4):
            hold = [i for i, c in got.items() if cell(c)]
            if not wantc - set().union(*(cell(got[i]) for i in hold)): break
            nb = [i for i in sorted({j for i in hold for j in (i - 1, i + 1)}) if 0 <= i < len(F) and i not in got]
            if not nb: break
            for i in nb: got[i] = t.chunk(i)
        for c in got.values():
            m = (c[:, 0] >= xa) & (c[:, 0] <= xb) & (c[:, 1] >= ya) & (c[:, 1] <= yb)
            if m.any(): out.append(np.c_[c[m, 0], c[m, 1], c[m, 2] * kz, c[m, 3], c[m, 4]])
        info.append(f'{n}: {len(got)} of {len(F)} chunks' + (', search cut short' if want else ''))
    p = np.concatenate(out) if out else np.zeros((0, 5)); p[:, 0], p[:, 1] = back.transform(p[:, 0], p[:, 1]); return p, info

def ept_points(name, zone, box):
    to = Transformer.from_crs(32600 + zone, 3857, always_xy=True); back = Transformer.from_crs(3857, 32600 + zone, always_xy=True)
    X, Y = to.transform([box[0], box[2], box[0], box[2]], [box[1], box[1], box[3], box[3]]); E = D.ept_box(name, (min(X), min(Y), max(X), max(Y)))
    if E is None: return None
    p = np.c_[E['pts'], np.full(len(E['pts']), np.nan)]; p[:, 0], p[:, 1] = back.transform(p[:, 0], p[:, 1]); return p

def gps_days(t):
    t = t[np.isfinite(t)]
    if not len(t) or np.median(t) < 1e6: return None   # GPS week seconds: no date
    d, n = np.unique(np.floor((t + 1e9 - 18) / 86400).astype(int), return_counts=True)
    return {str(dt.date(1980, 1, 6) + dt.timedelta(days=int(a))): int(b) for a, b in zip(d, n)}

pct = lambda v: [round(float(x), 3) for x in np.percentile(v, [25, 75])]
def lidar(sid, rt1, ept):
    zone = rt1['zone']; gx, gy = rt1['gaugeXY']; cx, cy = round(gx), round(gy); x0, y1 = cx - WIN, cy + WIN
    tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); L = D.lidar_window(zone, cx, cy)
    P = np.array([(x - x0, y1 - y) for x, y in (tr.transform(a, b) for a, b in D.stem_lines(rt1['comid']))])
    X, Y = D.snap(L, P[(P[:, 0] > -50) & (P[:, 0] < 2 * WIN + 50) & (P[:, 1] > -50) & (P[:, 1] < 2 * WIN + 50)]); X, Y = X + x0, y1 - Y
    ig = int(np.argmin(np.hypot(X - gx, Y - gy))); s = np.arange(len(X)) - ig; near = np.abs(s) <= R_GAUGE + 10; ux, uy = X[near], Y[near]
    o = {'gauge_off_stem_m': round(float(np.hypot(X[ig] - gx, Y[ig] - gy)), 1)}; hw = rt1['bankfull']['W'] / 2; pad = max(R_GAUGE + 5, hw + 26)
    box = (min(ux.min(), gx) - pad, min(uy.min(), gy) - pad, max(ux.max(), gx) + pad, max(uy.max(), gy) + pad)
    if ept: o['lidar'] = 'EPT ' + ept; p = ept_points(ept, zone, box)
    else: o['lidar'] = 'LAZ tiles ' + ' '.join(TILES[sid][3]); p, o['tiles_read'] = tile_points(sid, zone, box)
    if p is None or not len(p): o['water_why'] = 'no points'; return o
    x, y, z, c, t = p[:, 0], p[:, 1], p[:, 2], p[:, 3].astype(int), p[:, 4]; days = gps_days(t); o['tile_flight_days'] = days
    gi, gj = np.floor((x - gx + 30) / 10).astype(int), np.floor((y - gy + 30) / 10).astype(int); q = (gi >= 0) & (gi < 6) & (gj >= 0) & (gj < 6)
    o['cells_covered'] = round(len(set(zip(gi[q], gj[q]))) / 36, 2)   # share of the 10 m cells in the 60 m square on the gauge that hold a point
    d, k = cKDTree(np.c_[X, Y]).query(np.c_[x, y]); st = s[k]; rg = np.hypot(x - gx, y - gy)
    # vertical check as EXP-103: class 2 on the banks (W/2 + 5 to + 25 m off the stem, +-30 m along) against the 1 m DEM
    b = (c == 2) & (d >= hw + 5) & (d <= hw + 25) & (np.abs(st) <= R_GAUGE + 10); i, j = np.floor(x[b] - x0).astype(int), np.floor(y1 - y[b]).astype(int); ok = (i >= 0) & (j >= 0) & (i < 2 * WIN) & (j < 2 * WIN)
    dz = z[b][ok] - L[j[ok], i[ok]]; dz = dz[np.isfinite(dz)]; off = float(np.median(dz)) if len(dz) else None
    o['bank_n'] = len(dz); o['bank_offset_med_m'] = None if off is None else round(off, 3); o['bank_offset_iqr_m'] = pct(dz) if len(dz) else None
    shift = off if off is not None and abs(off) > 1 else 0.0; z = z - shift; o['z_shift_applied_m'] = round(-shift, 3)   # only a cloud that is not on NAVD88 (VA: ellipsoid)
    w9 = (c == 9) & (rg <= R_GAUGE); g2 = (c == 2) & (d <= R_STEM) & (np.abs(st) <= R_GAUGE); o['n_class9_30m'] = int(w9.sum()); o['n_ground_10m_stem'] = int(g2.sum())
    if g2.any():
        cut = np.percentile(z[g2], 10); lo = g2 & (z <= cut); o['ground_low_decile_med'] = round(float(np.median(z[lo])), 3); o['n_low_decile'] = int(lo.sum())
        # along-stem slope check: lowest return per 5 m station within +-30 m, straight line read at the gauge station
        q = [(sv, z[g2 & (np.abs(st - sv) <= 2.5)].min()) for sv in range(-30, 31, 5) if (g2 & (np.abs(st - sv) <= 2.5)).any()]
        if len(q) >= 5: a = np.polyfit(*np.array(q).T, 1); o['low_return_at_gauge_station'] = round(float(a[1]), 3); o['low_return_slope'] = round(float(a[0]), 5)
    if w9.sum() >= MIN9: u, o['method'] = w9, 'class 9, 30 m of gauge'
    elif g2.any(): u, o['method'] = lo, 'class 2 lowest decile, 10 m of stem'
    else: o['water_why'] = 'no class 9 and no class 2 near the gauge'; return o
    o['n_points'] = int(u.sum()); o['water_m'] = round(float(np.median(z[u])), 3); o['water_iqr_m'] = pct(z[u]); return o

if __name__ == '__main__':
    J = lambda *a: json.load(open(os.path.join(H, *a), encoding='utf-8')); only = [a for a in sys.argv[1:] if a[0] != '-']; nolidar = '--no-lidar' in sys.argv; t00 = time.time()
    rows = list(csv.DictReader(open(os.path.join(D.C2, 'rows.csv'), encoding='utf-8'))); assert len(rows) == 23 and all(r['bucket'] == 'DEV' for r in rows)
    FS = {s['site']: s for s in J('..', 'flightstage', 'flightstage.json')['sites']}; DP = {s['site']: s for s in J('..', 'dempos', 'dempos.json')['sites']}
    outp = os.path.join(H, 'datum.json'); out = {o['site']: o for o in json.load(open(outp))['sites']} if os.path.exists(outp) else {}
    log('EXP-2026-110 datum start, 23 DEV gauges, CPU only')
    # clouds first (seconds each), then the two D <= -0.5 m gauges that need tiles, then the other tile gauges
    for n, r in sorted(enumerate(rows, 1), key=lambda q: (q[1]['site'] in TILES, q[1]['site'] not in ('06402430', '09143000'), q[0])):
        sid = r['site']
        if only and sid not in only: continue
        t0 = time.time(); log(f'job {n} of 23: {sid} {r["state"]}'); fs, dp = FS[sid], DP[sid]; o = {'site': sid, 'state': r['state'], 'D_usgs': dp.get('D_usgs'), 'D_flightstage': fs.get('D_loc', fs.get('D_fit')), 'lidar_date': r['lidar_date']}
        try:
            rt1 = json.load(open(os.path.join(D.RT, f'{sid}.rt1.json'), encoding='utf-8')); m = json.loads(D.cached(f'{D.API}/monitoring-locations/items', params={'f': 'json', 'id': f'USGS-{sid}'}))['features'][0]['properties']
            o.update(alt_va_ft=m['altitude'], alt_meth_cd=m['altitude_method_code'], alt_meth=m['altitude_method_name'], alt_acy_va_ft=m['altitude_accuracy'], alt_datum_cd=m['vertical_datum'],
                     rt1_datum_m=round(rt1['datum'], 3), datum_minus_alt_m=round(rt1['datum'] - float(m['altitude']) * D.FT, 4))
            # flightstage.json first (local fit, then low-flow fit, both at the NWM flow); dempos.json (USGS daily value) beside it
            f = next((k for k in ('stage_loc', 'stage_fit') if fs.get(k) is not None), None); o['stage_flightstage'] = fs.get(f) if f else None; o['stage_flightstage_field'] = f; o['stage_usgs_daily'] = dp.get('stage')
            ept = dp.get('ept') or EPT_EXTRA.get(sid); o.update({'water_why': 'tiles not read before the 2 h stop'} if nolidar else lidar(sid, rt1, ept))
            # a collection-window gauge whose tile carries GPS time: the USGS stage on the day actually flown
            days = o.get('tile_flight_days')
            if days: day = max(days, key=days.get); o['tile_flight_day'] = day; o['stage_usgs_tile_day'] = D.r1({**r, 'lidar_date': day, 'lidar_date_how': 'flight day'}, rt1, fs['zL']).get('stage')
            w = o.get('water_m')
            for k, v in (('diff_flightstage', 'stage_flightstage'), ('diff_usgs_daily', 'stage_usgs_daily'), ('diff_usgs_tile_day', 'stage_usgs_tile_day')): o[k] = round(w - o[v], 3) if w is not None and o.get(v) is not None else None
            src = next((k for k in ('flightstage', 'usgs_daily') if o['diff_' + k] is not None), None); o['difference_m'] = o['diff_' + src] if src else None; o['difference_stage'] = src
        except Exception: o['error'] = traceback.format_exc()[-900:]
        o['secs'] = round(time.time() - t0); out[sid] = o
        json.dump({'experiment': 'EXP-2026-110', 'made': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), 'sites': [out[x['site']] for x in rows if x['site'] in out]}, open(outp, 'w'), indent=1)
        log(f'job {n} done in {o["secs"]} s: {o.get("method")} n={o.get("n_points")} water={o.get("water_m")} diff={o.get("difference_m")} bank={o.get("bank_offset_med_m")}' + (' ERROR' if 'error' in o else ''))
    cols = ['site', 'state', 'alt_meth_cd', 'alt_meth', 'alt_acy_va_ft', 'alt_datum_cd', 'alt_va_ft', 'datum_minus_alt_m', 'D_usgs', 'D_flightstage', 'lidar_date', 'tile_flight_day', 'stage_flightstage', 'stage_flightstage_field', 'stage_usgs_daily', 'stage_usgs_tile_day',
            'method', 'n_points', 'water_m', 'water_iqr_m', 'difference_m', 'difference_stage', 'diff_flightstage', 'diff_usgs_daily', 'diff_usgs_tile_day', 'n_class9_30m', 'n_ground_10m_stem', 'ground_low_decile_med', 'low_return_at_gauge_station', 'low_return_slope',
            'gauge_off_stem_m', 'bank_n', 'bank_offset_med_m', 'bank_offset_iqr_m', 'z_shift_applied_m', 'cells_covered', 'lidar', 'water_why', 'error']
    with open(os.path.join(H, 'datum.csv'), 'w', newline='', encoding='utf-8') as f: w = csv.writer(f); w.writerow(cols); [w.writerow([str(out[x['site']].get(c, '') if out[x['site']].get(c) is not None else '').replace('\n', ' | ') for c in cols]) for x in rows if x['site'] in out]
    bad = [k for k, v in out.items() if 'error' in v]; log(f'datum finished in {round(time.time() - t00)} s, errors: {bad or "none"}')
    if not only: log('ALL_DONE' if not bad else f'rc=1 ({len(bad)} gauges failed)')
