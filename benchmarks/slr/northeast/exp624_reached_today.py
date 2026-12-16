#!/usr/bin/env python3
"""EXP-2026-624: under fix B (GAUGE_BY=water), FloodNet sensors classed "reached by today's daily high tide" (S <= today's
MHHW at the water-path gauge) against how often they flood; seed trace where they rarely do.

Written fresh (16 Dec 2026, sea-level rise cycle 7). Reads EXP-622's build (z.bin, f.bin, seed.bin in WORK). 1 m seeds in
reach1m.py are cells inside a 10 m tidal seed whose own height is <= MHHW (or no lidar), so a seed on land can only come
from the 10 m seed component spreading there; the trace reports each touched seed cell's height, lidar or not, and its
distance to the sensor, and whether the seeds sit in the "open water" class (no lidar or z <= 0) or on land.

    META1M=.. WORK=/tmp/slr/w SCREEN_DUMP=/tmp/slr python3 exp624_reached_today.py --out results/
"""
import argparse, json, os, sys

import numpy as np
import pandas as pd
from pyproj import Transformer
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import exp616_floodnet as e616
import exp622_heldout as x

GID = {'battery': '8518750', 'kingspt': '8516945', 'sandyhook': '8531680', 'northchannel': '8517201'}
WIN = 600   # m half-window for the trace


def main(out, work, dump):
    meta = json.load(open(os.environ['META1M'])); mh = meta['levels']['today-2026']
    e_min, n_min, e_max, n_max = meta['utm_box']; NY, NX = meta['mosaic']
    Z = np.memmap(os.path.join(work, 'z.bin'), np.int16, 'r', shape=(NY, NX))
    F = np.memmap(os.path.join(work, 'f.bin'), np.int16, 'r', shape=(NY, NX))
    SD = np.memmap(os.path.join(work, 'seed.bin'), np.uint8, 'r', shape=(NY, NX))
    at = x.terrain(work); gmap = x.gauge_map(dump); tr = Transformer.from_crs('EPSG:4326', 'EPSG:26918', always_xy=True)
    sens = pd.read_csv(os.path.join(x.TID, 'data', 'floodnet-sensors.csv')).rename(columns={'Sensor ID': 'sid', 'Latitude': 'lat', 'Longitude': 'lon', 'NTA': 'nta'})
    sens = sens[(sens.lat.between(40.48, 40.93)) & (sens.lon.between(-74.27, -73.68))]
    E = pd.read_csv(os.path.join(x.TID, 'data', 'floodnet-events-slim.csv'), usecols=[1, 2]); E.columns = ['sid', 'start']
    E['start'] = pd.to_datetime(E.start, format='%m/%d/%Y %I:%M:%S %p')
    held = e616.held_days(); E = E[~(E.start - pd.Timedelta(hours=5)).dt.date.isin(held)]
    rows = []
    for _, s in sens.iterrows():
        a = at(s.lon, s.lat)
        if a is None or a['wall']:
            continue
        g = gmap(s.lon, s.lat); m = mh[GID[g]]
        if a['S'] > m:
            continue
        t0 = pd.to_datetime(s['Date Installed']); t1 = pd.to_datetime(s['Date Removed']) if isinstance(s['Date Removed'], str) else pd.Timestamp('2026-11-23')
        days = pd.date_range(t0.normalize(), t1.normalize(), freq='D').date
        dev_days = sum(1 for d in days if d not in held)
        n_ev = int(((E.sid == s.sid) & (E.start >= t0) & (E.start <= t1)).sum())
        r = dict(sid=s.sid, nta=s.nta, tidal_flag=s['Tidally Influenced'], gauge=g, mhhw_today=m, z_low=a['z_low'], S=a['S'],
                 dev_years=round(dev_days / 365.25, 2), floods=n_ev, per_yr=round(n_ev / max(dev_days / 365.25, 0.05), 1))
        if r['per_yr'] < 50:   # trace
            E0, N0 = tr.transform(s.lon, s.lat); i, j = int(n_max - N0), int(E0 - e_min)
            i0, j0 = max(i - WIN, 0), max(j - WIN, 0)
            z = Z[i0:i + WIN, j0:j + WIN].astype(int); sd = SD[i0:i + WIN, j0:j + WIN].astype(bool)
            ci, cj = i - i0, j - j0
            sub = z[ci - x.R_LOW:ci + x.R_LOW + 1, cj - x.R_LOW:cj + x.R_LOW + 1]
            k = np.unravel_index(np.argmin(sub), sub.shape); li, lj = ci - x.R_LOW + k[0], cj - x.R_LOW + k[1]
            lab, _ = ndimage.label(z <= int(round(a['S'] * 100)), structure=np.ones((3, 3)))
            reg = lab == lab[li, lj]
            touched = reg & sd
            ti, tj = np.nonzero(touched)
            if len(ti):
                d = np.hypot(ti - li, tj - lj); zt = z[ti, tj] / 100
                r.update(region_cells=int(reg.sum()), seeds_touched=int(len(ti)), seed_dist_min_m=round(float(d.min()), 1),
                         seed_dist_med_m=round(float(np.median(d)), 1), seed_z_med=round(float(np.median(zt)), 2),
                         seed_land_share=round(float(((zt > 0.0) & (zt <= m)).mean()), 3),
                         seed_low_water_share=round(float((zt <= 0.0).mean()), 3),
                         seed_on_region_edge=bool(reg[0, :].any() or reg[-1, :].any() or reg[:, 0].any() or reg[:, -1].any()))
                # straight-line gauge MHHW for comparison: would these land seeds still be seeds?
                r['land_seeds_above_straight_mhhw'] = int(((zt > mh['8518750']) & (zt <= m)).sum())
                np.savez_compressed(os.path.join(out, f'exp624-trace-{s.sid[:30]}.npz'), z=z[::2, ::2].astype(np.int16), reg=reg[::2, ::2], sd=sd[::2, ::2], li=li, lj=lj)
        rows.append(r)
    R = pd.DataFrame(rows)
    low = R[R.per_yr < 25]
    res = dict(exp='EXP-2026-624', n_reached_today=int(len(R)), n_ge50=int((R.per_yr >= 50).sum()), n_lt25=int(len(low)),
               rows=R.to_dict('records'))
    res['verdict'] = 'PASS' if (R.per_yr >= 50).all() else ('FAIL' if len(low) else 'NO VERDICT')
    if len(low) and 'seed_land_share' in low:
        res['seed_bleed_at'] = [r_['sid'] for _, r_ in low.iterrows() if (r_.get('seed_land_share') or 0) >= 0.8]
    os.makedirs(out, exist_ok=True); R.to_csv(os.path.join(out, 'exp624-reached-today.csv'), index=False)
    json.dump(res, open(os.path.join(out, 'exp624-result.json'), 'w'), indent=1, default=float)
    print(R.to_string()); print(json.dumps({k: v for k, v in res.items() if k != 'rows'}, indent=1, default=float))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    aa = ap.parse_args(); os.makedirs(aa.out, exist_ok=True)
    main(aa.out, os.environ.get('WORK', '/tmp/slr/w'), os.environ.get('SCREEN_DUMP', '/tmp/slr'))
