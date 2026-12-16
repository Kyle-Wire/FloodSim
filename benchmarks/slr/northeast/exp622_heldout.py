#!/usr/bin/env python3
"""EXP-2026-622: rule fix A (the "from below" range [z_low, S]) on FloodNet sensors it was not built from.

Written fresh (16 Dec 2026, sea-level rise cycle 7); no FloodSim `src/` import. Reuses EXP-616's terrain reader logic
(lowest 1 m cell within R_LOW m = z_low, its 1 m land spill = S) on a fresh `reach1m.py --box nyc` build (GAUGE_BY=water).

H1 (pass line): tidally-flagged sensors with >= 1 dry-weather flood that are NOT in tidal triage `onset.csv`
(never fitted, never in 616/620/621). h_min = lowest gauge high water among the sensor's dry floods.
H2 (readout): onset.csv rows with csi < 0.4, scored by their z0.
Dry = <= 2 non-tidal sensors wet within +-3 h of the event peak (tidal triage rule). Tide = CO-OPS high water within
+-4 h of the peak, gauge by water path (screen.py GAUGE_BY=water map; North Channel = Sandy Hook + 0.095 m, EXP-619).

    WORK=/tmp/slr/w SCREEN_DUMP=/tmp/slr COOPS_CACHE=/tmp/coops python3 exp622_heldout.py --out results/
"""
import argparse, json, math, os, sys

import numpy as np
import pandas as pd
from pyproj import Transformer

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import exp616_floodnet as e616

TID = os.path.join(HERE, '..', '..', 'tidal')
TOL = 0.15
R_LOW = e616.R_LOW
NC_OFF = 0.83 - 0.735   # North Channel MHHW minus Sandy Hook MHHW (EXP-619)
CODE = {'8518750': 'battery', '8516945': 'kingspt', '8531680': 'sandyhook', '8517201': 'northchannel'}


def terrain(work):
    meta = json.load(open(os.environ.get('META1M', os.path.join(HERE, 'results', 'exp613-nyc-1m.json'))))
    e_min, n_min, e_max, n_max = meta['utm_box']; NY, NX = meta['mosaic']
    Z = np.memmap(os.path.join(work, 'z.bin'), np.int16, 'r', shape=(NY, NX))
    F = np.memmap(os.path.join(work, 'f.bin'), np.int16, 'r', shape=(NY, NX))
    cap = int(meta['cap_m'] * 100)
    tr = Transformer.from_crs('EPSG:4326', 'EPSG:26918', always_xy=True)

    def at(lon, lat):
        E, N = tr.transform(lon, lat)
        i, j = int(n_max - N), int(E - e_min)
        if not (R_LOW <= i < NY - R_LOW and R_LOW <= j < NX - R_LOW):
            return None
        zz = Z[i - R_LOW:i + R_LOW + 1, j - R_LOW:j + R_LOW + 1].astype(int)
        ff = F[i - R_LOW:i + R_LOW + 1, j - R_LOW:j + R_LOW + 1].astype(int)
        yy, xx = np.mgrid[-R_LOW:R_LOW + 1, -R_LOW:R_LOW + 1]
        zz = np.where(yy ** 2 + xx ** 2 <= R_LOW ** 2, zz, 10 ** 6)
        k = np.unravel_index(np.argmin(zz), zz.shape)
        if zz[k] >= cap:
            return None
        return dict(z_low=zz[k] / 100, S=ff[k] / 100, wall=bool(ff[k] >= cap))
    return at


def gauge_map(dump):
    d = np.load(os.path.join(dump, 'exp610-nyc-full.npz'))
    c, a, f0, e = d['transform']; near = d['near']; gs = list(d['gauges'])
    return lambda lon, lat: CODE[str(gs[near[int((lat - f0) / e), int((lon - c) / a)]])]


def inside(h, zl, S):
    return (h >= zl - TOL) & (h <= S + TOL)


def score(H, planted=False):
    r = {}
    r['n'] = int(len(H)); ins = inside(H.h, H.z_low, H.S)
    r['inside'] = int(ins.sum()); r['below_range'] = int((H.h < H.z_low - TOL).sum()); r['above_range'] = int((H.h > H.S + TOL).sum())
    r['from_below'] = int((H.h < H.S - TOL).sum())          # the over-land answer alone misses these
    r['overland_within'] = int(((H.h - H.S).abs() <= TOL).sum()); r['bathtub_within'] = int(((H.h - H.z_low).abs() <= TOL).sum())
    if planted:
        return r
    # shuffle: every h against every range from a sensor in another NTA
    hh, zz, ss, nn = H.h.to_numpy(float), H.z_low.to_numpy(float), H.S.to_numpy(float), H.nta.astype(str).to_numpy(object)
    m = nn[:, None] != nn[None, :]
    r['shuffle_inside'] = round(float(inside(hh[:, None], zz[None, :], ss[None, :])[m].mean()), 3)
    r['inside_share'] = round(float(ins.mean()), 3)
    # group bootstrap by NTA, leave-one-NTA-out
    rng = np.random.default_rng(622); g = H.nta.unique(); b = []
    for _ in range(4000):
        pick = rng.choice(g, len(g)); b.append(np.concatenate([ins[H.nta == x].values for x in pick]).mean())
    r['boot90'] = [round(float(np.quantile(b, 0.05)), 3), round(float(np.quantile(b, 0.95)), 3)]
    r['loo_nta'] = {x: round(float(ins[H.nta != x].mean()), 3) for x in g}
    r['n_nta'] = int(len(g))
    return r


def main(out, work, dump, cache):
    at = terrain(work); gmap = gauge_map(dump)
    sens = pd.read_csv(os.path.join(TID, 'data', 'floodnet-sensors.csv')).rename(columns={'Sensor ID': 'sid', 'Latitude': 'lat', 'Longitude': 'lon', 'NTA': 'nta'})
    tid = set(sens[sens['Tidally Influenced'] == 'Yes'].sid)
    E = pd.read_csv(os.path.join(TID, 'data', 'floodnet-events-slim.csv'))
    E.columns = ['name', 'sid', 'start', 'end', 'peak_in', 't2max'] + list(E.columns[6:])
    E['start'] = pd.to_datetime(E.start, format='%m/%d/%Y %I:%M:%S %p'); E['end'] = pd.to_datetime(E.end, format='%m/%d/%Y %I:%M:%S %p')
    E['t2max'] = pd.to_numeric(E.t2max.astype(str).str.replace(',', ''), errors='coerce').fillna(0)
    E['tpk'] = (E.start + pd.to_timedelta(E.t2max, unit='m')).astype('datetime64[ns]')
    held = e616.held_days()
    E = E[~(E.start - pd.Timedelta(hours=5)).dt.date.isin(held)].copy()
    nt = E[~E.sid.isin(tid)]; ns, ne, nsid = nt.start.values, nt.end.values, nt.sid.values
    T = E[E.sid.isin(tid)].copy()
    T['nrain'] = [len(set(nsid[(ns <= t + np.timedelta64(3, 'h')) & (ne >= t - np.timedelta64(3, 'h'))])) for t in T.tpk.values]
    D = T[T.nrain <= 2].copy()
    HW = {}
    for nm in e616.GAUGES:
        h = e616.hilo(nm, cache); HW[nm] = h[~(h.t - pd.Timedelta(hours=5)).dt.date.isin(held)].sort_values('t').reset_index(drop=True)
    HW['northchannel'] = HW['sandyhook'].assign(v=HW['sandyhook'].v + NC_OFF)

    def hw_at(g, t):
        h = HW[g]; k = h.t.searchsorted(pd.Timestamp(t).as_unit(h.t.dt.unit) if hasattr(pd.Timestamp(t), 'as_unit') else t)
        c = h.iloc[max(k - 1, 0):k + 1]; c = c[(c.t - t).abs() <= pd.Timedelta(hours=4)]
        return float(c.v.max()) if len(c) else np.nan

    onset = pd.read_csv(os.path.join(TID, 'triage', 'onset.csv'))
    rows = []
    for sid in sorted(set(D.sid)):
        s = sens[sens.sid == sid].iloc[0]; a = at(s.lon, s.lat); g = gmap(s.lon, s.lat)
        d = D[D.sid == sid]; hs = np.array([hw_at(g, t) for t in d.tpk]); hs = hs[~np.isnan(hs)]
        o = onset[onset.sid == sid]
        rows.append(dict(sid=sid, nta=s.nta, lat=s.lat, lon=s.lon, gauge=g, n_dry=int(len(d)), n_dry_tide=int(len(hs)),
                         h_min=float(hs.min()) if len(hs) else np.nan, h_med=float(np.median(hs)) if len(hs) else np.nan,
                         in_onset=int(len(o) > 0), csi=float(o.csi.iloc[0]) if len(o) else np.nan,
                         z0=float(o.z0.iloc[0]) if len(o) else np.nan, z0_gauge=o.gauge.iloc[0] if len(o) else '',
                         in_domain=int(a is not None), **(a or dict(z_low=np.nan, S=np.nan, wall=False))))
    A = pd.DataFrame(rows)
    H1 = A[(A.in_onset == 0) & (A.in_domain == 1) & A.h_min.notna() & ~A.wall].assign(h=lambda x: x.h_min)
    H2 = A[(A.in_onset == 1) & (A.csi < e616.CSI_MIN) & (A.in_domain == 1) & ~A.wall].copy()
    # H2 z0 is at onset.csv's gauge; move it to the water-path gauge by the gauges' MHHW difference is not done: readout only
    H2['h'] = H2.z0
    P = A[(A.in_onset == 1) & (A.csi >= e616.CSI_MIN)]
    # planted: 4 sensors pushed above, 4 below
    pl = H1.copy().reset_index(drop=True); k = min(4, len(pl) // 2)
    pl.loc[:k - 1, 'h'] = pl.loc[:k - 1, 'S'] + 0.5; pl.loc[k:2 * k - 1, 'h'] = pl.loc[k:2 * k - 1, 'z_low'] - 0.5
    planted = score(pl.iloc[:2 * k], planted=True)
    res = dict(exp='EXP-2026-622', tol_m=TOL, r_low_m=R_LOW, gauge_by='water', planted=dict(n=2 * k, outside=planted['n'] - planted['inside'],
               PASS=bool(planted['inside'] == 0)), H1=score(H1), H2=score(H2) if len(H2) >= 3 else dict(n=int(len(H2))),
               n_excluded=dict(not_in_domain=int(((A.in_onset == 0) & (A.in_domain == 0)).sum()),
                               wall=int(((A.in_onset == 0) & A.wall).sum()), no_tide_match=int(((A.in_onset == 0) & A.h_min.isna()).sum())))
    n = res['H1']['n']; i = res['H1']['inside']; sh = res['H1']['shuffle_inside']; sr = res['H1']['inside_share']
    if i >= math.ceil(0.78 * n) and sr - sh >= 0.20:
        res['verdict'] = 'PASS'
    elif i <= math.floor(0.56 * n) or sr - sh < 0.10:
        res['verdict'] = 'FAIL'
    else:
        res['verdict'] = 'NO VERDICT'
    # reproduction of 616's primary terrain values
    s616 = pd.read_csv(os.path.join(HERE, 'results', 'exp616-sensors.csv'))
    rep = s616.merge(A[['sid', 'z_low', 'S']], on='sid', suffixes=('_616', ''))
    res['repro_616'] = dict(n=int(len(rep)), max_dz=round(float((rep.z_low - rep.z_low_616).abs().max()), 3),
                            max_dS=round(float((rep.S - rep.S_616).abs().max()), 3))
    # readout: dry DEV high tides above S + tol while installed, share with a logged flood (uptime unknown)
    up = []
    for _, r in H1.iterrows():
        s = sens[sens.sid == r.sid].iloc[0]; t0 = pd.to_datetime(s['Date Installed'])
        t1 = pd.to_datetime(s['Date Removed']) if isinstance(s['Date Removed'], str) else pd.Timestamp('2026-11-23')
        h = HW[r.gauge]; h = h[(h.t >= t0) & (h.t <= t1) & (h.v >= r.S + TOL)]
        fl = T[T.sid == r.sid].tpk
        hit = sum(((fl - t).abs() <= pd.Timedelta(hours=4)).any() for t in h.t)
        up.append(dict(sid=r.sid, n_hw_above_S=int(len(h)), n_flooded=int(hit)))
    U = pd.DataFrame(up); res['readout_above_S'] = dict(n_hw=int(U.n_hw_above_S.sum()), flooded=int(U.n_flooded.sum()))
    os.makedirs(out, exist_ok=True)
    A.to_csv(os.path.join(out, 'exp622-sensors.csv'), index=False)
    cols = ['sid', 'nta', 'gauge', 'n_dry_tide', 'h', 'z_low', 'S']
    R = pd.concat([H1[cols].assign(set='H1'), H2[cols].assign(set='H2')])
    R['resid_low_m'] = (R.h - R.z_low).round(3); R['resid_S_m'] = (R.h - R.S).round(3)
    R.to_csv(os.path.join(out, 'exp622-residuals.csv'), index=False)
    json.dump(dict(sign='resid_S_m = flooding tide minus 1 m land spill (negative = floods before the over-land path is topped, from below); '
                        'resid_low_m = flooding tide minus street ground (negative = floods below its own ground)',
                   unit='m NAVD88', group='nta', measured_inputs=['h (NOAA gauge high water)', 'flood events (FloodNet)'],
                   model_inputs=['z_low, S (3DEP 1 m lidar, connected fill)'], bucket='DEV',
                   exp='FloodSim/EXP-2026-622'), open(os.path.join(out, 'exp622-residuals.meta.json'), 'w'), indent=1)
    json.dump(res, open(os.path.join(out, 'exp622-result.json'), 'w'), indent=1, default=float)
    print(R.to_string()); print(json.dumps(res, indent=1, default=float))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    aa = ap.parse_args()
    main(aa.out, os.environ.get('WORK', '/tmp/slr/w'), os.environ.get('SCREEN_DUMP', '/tmp/slr'), os.environ.get('COOPS_CACHE', '/tmp/coops'))
