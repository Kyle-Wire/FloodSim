#!/usr/bin/env python3
"""EXP-2026-616: FloodNet's measured tide onsets (NYC) against the 1 m connected spill level at each sensor.

Written fresh (16 Dec 2026, sea-level rise cycle 6); no FloodSim `src/` import. Reads the z / f mosaics that
`reach1m.py --box nyc` leaves in WORK (int16 cm, UTM 18N, blocks of 1 m) and the tidal thread's DEV-only onset table
(`benchmarks/tidal/triage/onset.csv`: TEST and SEALED episodes and a day either side were dropped before it was built).

Per sensor: street low point = lowest 1 m cell within R m of the sensor; S = spill level there; residual y = S - z0
(model minus observed; positive = the screen needs a higher tide than the one that floods the street = a missed flood).
Baseline: bathtub, z_low - z0. Negatives: FloodNet sensors in the box with no logged event at all (any weather); the
screen raises a false alarm where S is at or below the highest DEV-day high water at its nearest gauge while the sensor
was installed (NOAA CO-OPS high/low, NAVD88, TEST/SEALED days and a day either side dropped).

    WORK=/tmp/slr/wnyc python3 exp616_floodnet.py --out results/
"""
import argparse, datetime as dt, json, math, os, ssl, sys, urllib.request

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
TID = os.path.join(HERE, '..', '..', 'tidal')
R_LOW = 10           # m, radius for the street low point (FloodNet sensors sit over the local low point)
TOL = 0.15           # m, pass tolerance fixed in the proposal
CSI_MIN = 0.4        # primary set: one tide threshold explains the sensor
GAUGES = {'battery': '8518750', 'kingspt': '8516945', 'sandyhook': '8531680'}
GLL = {'battery': (-74.0142, 40.7006), 'kingspt': (-73.7650, 40.8103), 'sandyhook': (-74.0094, 40.4669)}


def held_days():
    s = json.load(open(os.path.join(TID, 'sites.json')))
    h = set()
    for ep in s['episodes']:
        if ep['role'] != 'DEV':
            d0 = dt.date.fromisoformat(ep['start'])
            for i in range(-1, ep['days'] + 1):
                h.add(d0 + dt.timedelta(days=i))
    for d in ('2026-09-26', '2026-09-27'):   # compound thread's TEST days (tidal A1 note 2)
        h.add(dt.date.fromisoformat(d))
    return h


def hilo(name, cache):
    """CO-OPS high/low (m NAVD88, GMT) 2021-2026, one request a year, cached."""
    p = os.path.join(cache, f'hilo-{GAUGES[name]}.csv')
    if not os.path.exists(p):
        ca = os.environ.get('CURL_CA_BUNDLE'); ctx = ssl.create_default_context(cafile=ca) if ca else None
        rows = []
        for y in range(2021, 2027):
            u = ('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=high_low&application=sparc_research'
                 f'&begin_date={y}0101&end_date={y}1231&datum=NAVD&station={GAUGES[name]}&time_zone=gmt&units=metric&format=json')
            d = json.loads(urllib.request.urlopen(u, context=ctx, timeout=120).read())
            rows += [(r['t'], float(r['v']), r['ty'].strip()) for r in d.get('data', []) if r['v']]
        pd.DataFrame(rows, columns=['t', 'v', 'ty']).to_csv(p, index=False)
    h = pd.read_csv(p, parse_dates=['t'])
    return h[h.ty.isin(['H', 'HH'])]


def main(out, work, cache):
    meta = json.load(open(os.path.join(HERE, 'results', 'exp613-nyc-1m.json')))
    e_min, n_min, e_max, n_max = meta['utm_box']; NY, NX = meta['mosaic']
    Z = np.memmap(os.path.join(work, 'z.bin'), np.int16, 'r', shape=(NY, NX))
    F = np.memmap(os.path.join(work, 'f.bin'), np.int16, 'r', shape=(NY, NX))
    SD = np.memmap(os.path.join(work, 'seed.bin'), np.uint8, 'r', shape=(NY, NX))
    cap = int(meta['cap_m'] * 100)
    to_utm = Transformer.from_crs('EPSG:4326', 'EPSG:26918', always_xy=True)
    sens = pd.read_csv(os.path.join(TID, 'data', 'floodnet-sensors.csv'))
    sens = sens.rename(columns={'Sensor ID': 'sid', 'Latitude': 'lat', 'Longitude': 'lon', 'NTA': 'nta',
                                'Sensor Ground Height Above Local Low Point (inches)': 'offset_in'})
    ev = pd.read_csv(os.path.join(TID, 'data', 'floodnet-events-slim.csv'), usecols=[1])
    ev_sids = set(ev.iloc[:, 0])
    onset = pd.read_csv(os.path.join(TID, 'triage', 'onset.csv'))

    def at(lon, lat):
        E, N = to_utm.transform(lon, lat)
        i, j = int(n_max - N), int(E - e_min)
        if not (R_LOW <= i < NY - R_LOW and R_LOW <= j < NX - R_LOW):
            return None
        zz = Z[i - R_LOW:i + R_LOW + 1, j - R_LOW:j + R_LOW + 1].astype(int)
        ff = F[i - R_LOW:i + R_LOW + 1, j - R_LOW:j + R_LOW + 1].astype(int)
        yy, xx = np.mgrid[-R_LOW:R_LOW + 1, -R_LOW:R_LOW + 1]
        zz = np.where(yy ** 2 + xx ** 2 <= R_LOW ** 2, zz, 10 ** 6)
        k = np.unravel_index(np.argmin(zz), zz.shape)
        zl, fl = zz[k] / 100, ff[k] / 100
        # distance to tidal water (seed cells) within 3 km
        W = 3000; i0, j0 = max(i - W, 0), max(j - W, 0)
        sd = SD[i0:i + W, j0:j + W]
        dist = float(ndimage.distance_transform_edt(sd == 0)[i - i0, j - j0]) if sd.any() else float(W)
        return dict(z_low=zl, S=fl, z_at=Z[i, j] / 100, wall=bool(fl * 100 >= cap), dist_water_m=round(dist, 1),
                    lowpt_off_m=round(math.hypot(k[0] - R_LOW, k[1] - R_LOW), 1))

    rows = []
    for _, o in onset.iterrows():
        s = sens[sens.sid == o.sid]
        a = at(o.lon, o.lat)
        if a is None:
            continue
        g = o.gauge
        dkm = math.hypot((o.lon - GLL[g][0]) * math.cos(math.radians(40.6)), o.lat - GLL[g][1]) * 111.2
        rows.append(dict(sid=o.sid, name=o['name'], gauge=g, z0=o.z0, csi=round(o.csi, 3), per_yr=round(o.per_yr, 1),
                         nta=s.nta.iloc[0] if len(s) else '', offset_in=float(s.offset_in.iloc[0]) if len(s) else np.nan,
                         gauge_km=round(dkm, 1), lat=o.lat, lon=o.lon, **a))
    T = pd.DataFrame(rows)
    T['y'] = (T.S - T.z0).round(3); T['y_bathtub'] = (T.z_low - T.z0).round(3)
    T['behind'] = ((T.S - T.z_low) >= 0.10).astype(int); T['bath_gap'] = (T.S - T.z_low).round(3)
    T['primary'] = (T.csi >= CSI_MIN).astype(int)
    T['gauge_code'] = T.gauge.map({'battery': 0, 'kingspt': 1, 'sandyhook': 2})
    P = T[T.primary == 1]

    # negatives
    held = held_days(); HW = {}
    for nm in GAUGES:
        h = hilo(nm, cache); h = h[~(h.t - pd.Timedelta(hours=5)).dt.date.isin(held)]; HW[nm] = h
    neg = []
    for _, s in sens.iterrows():
        if s.sid in ev_sids or not (40.48 <= s.lat <= 40.93 and -74.27 <= s.lon <= -73.68):
            continue
        a = at(s.lon, s.lat)
        if a is None:
            continue
        g = min(GLL, key=lambda k: math.hypot((s.lon - GLL[k][0]) * math.cos(math.radians(40.6)), s.lat - GLL[k][1]))
        t0 = pd.to_datetime(s['Date Installed']); t1 = pd.to_datetime(s['Date Removed']) if isinstance(s['Date Removed'], str) else pd.Timestamp('2026-11-23')
        h = HW[g][(HW[g].t >= t0) & (HW[g].t <= t1)]
        if not len(h):
            continue
        neg.append(dict(sid=s.sid, gauge=g, tidal_flag=s['Tidally Influenced'], hw_max=float(h.v.max()), n_hw=len(h), **a))
    N = pd.DataFrame(neg)
    N['alarm'] = (N.S <= N.hw_max).astype(int); N['alarm_bathtub'] = (N.z_low <= N.hw_max).astype(int)
    cand = N[N.z_low <= N.hw_max + 0.5]   # sensors low enough that the question is real
    res = dict(exp='EXP-2026-616', r_low_m=R_LOW, tol_m=TOL, csi_min=CSI_MIN,
               primary=dict(n=int(len(P)), within_tol=int((P.y.abs() <= TOL).sum()),
                            miss_high=int((P.y > TOL).sum()), early=int((P.y < -TOL).sum()),
                            median_abs_y=round(float(P.y.abs().median()), 3), median_y=round(float(P.y.median()), 3),
                            bathtub_within_tol=int((P.y_bathtub.abs() <= TOL).sum()),
                            median_abs_bathtub=round(float(P.y_bathtub.abs().median()), 3),
                            median_bathtub=round(float(P.y_bathtub.median()), 3), behind=int(P.behind.sum())),
               negatives=dict(n_never_wet=int(len(N)), n_low=int(len(cand)), alarms=int(N.alarm.sum()),
                              alarms_bathtub=int(N.alarm_bathtub.sum()),
                              alarm_share_of_S_below_hw=round(float(N.alarm.mean()) if len(N) else 0, 3),
                              alarm_rows=N[N.alarm == 1][['sid', 'gauge', 'hw_max', 'z_low', 'S']].to_dict('records')),
               hw_max_dev={k: round(float(v.v.max()), 3) for k, v in HW.items()})
    res['verdict'] = 'PASS' if (res['primary']['within_tol'] >= 10 and
                                (N.alarm.sum() / max(1, len(N[N.S <= N.hw_max])) if len(N) else 0) < 0.2) else 'FAIL'
    os.makedirs(out, exist_ok=True)
    T.to_csv(os.path.join(out, 'exp616-sensors.csv'), index=False); N.to_csv(os.path.join(out, 'exp616-negatives.csv'), index=False)
    json.dump(res, open(os.path.join(out, 'exp616-result.json'), 'w'), indent=1, default=float)
    print(T[['name', 'gauge', 'csi', 'z0', 'z_low', 'S', 'y', 'y_bathtub', 'dist_water_m', 'offset_in']].to_string())
    print(json.dumps({k: v for k, v in res.items() if k != 'negatives'}, indent=1, default=float))
    print(json.dumps({k: v for k, v in res['negatives'].items() if k != 'alarm_rows'}, indent=1))
    return T, N, res


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    aa = ap.parse_args()
    main(aa.out, os.environ.get('WORK', '/tmp/slr/wnyc'), os.environ.get('COOPS_CACHE', '/tmp/coops'))
