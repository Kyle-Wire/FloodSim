#!/usr/bin/env python3
"""EXP-2026-623: rule fix A's range on FloodNet sensors NOT flagged "Tidally Influenced", with the tide flood fixed first.

Written fresh (16 Dec 2026, sea-level rise cycle 7). Tide flood = DEV-day event, dry (<= 2 OTHER untagged sensors wet
within +-3 h of its peak), peak within 3 h of a high water in the top 10 % of DEV high waters at the sensor's water-path
gauge. Candidates: untagged sensors in the 1 m domain with z_low <= 2.0 m. Reuses exp622_heldout's readers and scorer.

    META1M=.. WORK=/tmp/slr/w SCREEN_DUMP=/tmp/slr COOPS_CACHE=/tmp/coops python3 exp623_untagged.py --out results/
"""
import argparse, json, math, os, sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import exp616_floodnet as e616
import exp622_heldout as x

ZMAX = 2.0; TOPQ = 0.90; WIN_H = 3


def main(out, work, dump, cache):
    at = x.terrain(work); gmap = x.gauge_map(dump)
    sens = pd.read_csv(os.path.join(x.TID, 'data', 'floodnet-sensors.csv')).rename(columns={'Sensor ID': 'sid', 'Latitude': 'lat', 'Longitude': 'lon', 'NTA': 'nta'})
    sens = sens[(sens.lat.between(40.48, 40.93)) & (sens.lon.between(-74.27, -73.68))]
    unt = set(sens[sens['Tidally Influenced'] != 'Yes'].sid)
    E = pd.read_csv(os.path.join(x.TID, 'data', 'floodnet-events-slim.csv'))
    E.columns = ['name', 'sid', 'start', 'end', 'peak_in', 't2max'] + list(E.columns[6:])
    E['start'] = pd.to_datetime(E.start, format='%m/%d/%Y %I:%M:%S %p'); E['end'] = pd.to_datetime(E.end, format='%m/%d/%Y %I:%M:%S %p')
    E['t2max'] = pd.to_numeric(E.t2max.astype(str).str.replace(',', ''), errors='coerce').fillna(0)
    E['tpk'] = (E.start + pd.to_timedelta(E.t2max, unit='m')).astype('datetime64[ns]')
    held = e616.held_days()
    E = E[~(E.start - pd.Timedelta(hours=5)).dt.date.isin(held)].copy()
    nt = E[E.sid.isin(unt)]; ns, ne, nsid = nt.start.values, nt.end.values, nt.sid.values
    HW = {}
    for nm in e616.GAUGES:
        h = e616.hilo(nm, cache); HW[nm] = h[~(h.t - pd.Timedelta(hours=5)).dt.date.isin(held)].sort_values('t').reset_index(drop=True)
    HW['northchannel'] = HW['sandyhook'].assign(v=HW['sandyhook'].v + x.NC_OFF)
    top = {g: float(h.v.quantile(TOPQ)) for g, h in HW.items()}

    rows, ev = [], []
    for _, s in sens[sens.sid.isin(unt)].iterrows():
        a = at(s.lon, s.lat)
        if a is None or a['wall'] or a['z_low'] > ZMAX:
            continue
        g = gmap(s.lon, s.lat); h = HW[g]
        t0 = pd.to_datetime(s['Date Installed']); t1 = pd.to_datetime(s['Date Removed']) if isinstance(s['Date Removed'], str) else pd.Timestamp('2026-11-23')
        big = h[(h.v >= top[g]) & (h.t >= t0) & (h.t <= t1)]
        d = E[E.sid == s.sid]; hs = []
        for t, pk in zip(d.tpk, d.peak_in):
            wet_other = len(set(nsid[(ns <= t + np.timedelta64(3, 'h')) & (ne >= t - np.timedelta64(3, 'h'))]) - {s.sid})
            c = big[(big.t - t).abs() <= pd.Timedelta(hours=WIN_H)]
            if wet_other <= 2 and len(c):
                hs.append(float(c.v.max())); ev.append(dict(sid=s.sid, t=t, H=float(c.v.max()), depth_in=pk))
        rows.append(dict(sid=s.sid, nta=s.nta, lat=s.lat, lon=s.lon, gauge=g, top_hw=round(top[g], 3), n_big_hw=int(len(big)),
                         n_events=int(len(d)), n_tide_floods=len(hs), h=min(hs) if hs else np.nan, hw_max=float(big.v.max()) if len(big) else np.nan, **a))
    C = pd.DataFrame(rows); U = C[C.n_tide_floods > 0].copy()
    pl = U.copy().reset_index(drop=True); k = min(4, len(pl) // 2)
    if k:
        pl.loc[:k - 1, 'h'] = pl.loc[:k - 1, 'S'] + 0.5; pl.loc[k:2 * k - 1, 'h'] = pl.loc[k:2 * k - 1, 'z_low'] - 0.5
    res = dict(exp='EXP-2026-623', tol_m=x.TOL, zmax=ZMAX, top_q=TOPQ, top_hw=top, n_candidates=int(len(C)),
               planted=dict(n=2 * k, PASS=bool(k == 0 or x.score(pl.iloc[:2 * k], planted=True)['inside'] == 0)))
    if len(U) >= 2:
        res['U'] = x.score(U)
    else:
        res['U'] = dict(n=int(len(U)))
    # readout: candidates whose ground is below a big tide they saw, with no tide flood
    seen = C[C.n_big_hw > 0]
    res['readout'] = dict(bathtub_says_floods=int((seen.z_low <= seen.hw_max).sum()),
                          bathtub_says_floods_and_none=int(((seen.z_low <= seen.hw_max) & (seen.n_tide_floods == 0)).sum()),
                          overland_says_floods=int((seen.S <= seen.hw_max).sum()),
                          overland_says_floods_and_none=int(((seen.S <= seen.hw_max) & (seen.n_tide_floods == 0)).sum()),
                          floods_overland_missed=int(((seen.S > seen.hw_max) & (seen.n_tide_floods > 0)).sum()))
    n = res['U']['n']
    if n < 6:
        res['verdict'] = 'NO VERDICT (too few)'
    else:
        i, sr, sh = res['U']['inside'], res['U']['inside_share'], res['U']['shuffle_inside']
        res['verdict'] = 'PASS' if (i >= math.ceil(0.8 * n) and sr - sh >= 0.2) else ('FAIL' if (i <= math.floor(0.56 * n) or sr - sh < 0.1) else 'NO VERDICT')
    os.makedirs(out, exist_ok=True)
    C.to_csv(os.path.join(out, 'exp623-candidates.csv'), index=False); pd.DataFrame(ev).to_csv(os.path.join(out, 'exp623-events.csv'), index=False)
    R = U[['sid', 'nta', 'gauge', 'n_tide_floods', 'h', 'z_low', 'S']].copy()
    R['resid_low_m'] = (R.h - R.z_low).round(3); R['resid_S_m'] = (R.h - R.S).round(3); R['bucket'] = 'DEV'
    R.to_csv(os.path.join(out, 'exp623-residuals.csv'), index=False)
    json.dump(dict(sign='resid_S_m = flooding big tide minus 1 m land spill (negative = floods before the over-land path is topped, from below); '
                        'resid_low_m = flooding tide minus street ground', unit='m NAVD88', group='nta',
                   measured_inputs=['h (NOAA gauge high water)', 'flood events (FloodNet)'], model_inputs=['z_low, S (3DEP 1 m, connected fill)'],
                   bucket='DEV', exp='FloodSim/EXP-2026-623'), open(os.path.join(out, 'exp623-residuals.meta.json'), 'w'), indent=1)
    json.dump(res, open(os.path.join(out, 'exp623-result.json'), 'w'), indent=1, default=float)
    print(C.sort_values('n_tide_floods', ascending=False).head(40)[['sid', 'gauge', 'n_events', 'n_big_hw', 'n_tide_floods', 'h', 'hw_max', 'z_low', 'S']].to_string())
    print(json.dumps(res, indent=1, default=float))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    aa = ap.parse_args()
    main(aa.out, os.environ.get('WORK', '/tmp/slr/w'), os.environ.get('SCREEN_DUMP', '/tmp/slr'), os.environ.get('COOPS_CACHE', '/tmp/coops'))
