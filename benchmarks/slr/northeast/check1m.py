#!/usr/bin/env python3
"""EXP-2026-610 part b: re-measure the spill level of the screen's top hollows on 1 m 3DEP lidar.

Written fresh (16 Dec 2026); no FloodSim `src/` import. For each candidate hollow: a crop of the hollow's box plus a margin,
read from the 1 m project tiles; seeds = 1 m cells at or below today's MHHW where the 10 m screen saw tidal water, plus
the crop edge held at the 10 m spill level (so a path that leaves the crop keeps the regional answer); spill levels by
morphological reconstruction; the hollow = cells of the 10 m hollow footprint, compared on the 1 m spill level.

    SCREEN_DUMP=/tmp/slr python3 check1m.py --out results/
"""
import argparse, json, math, os

import numpy as np
from skimage.morphology import reconstruction

HERE = os.path.dirname(os.path.abspath(__file__))
S3 = '/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/'
PROJ = {
    'PA_17County_D24': 'PA_17County_D24/TIFF/USGS_1M_18_x{X}y{Y}_PA_17County_D24.tif',
    'DE_DelawareValley_HD_2015': 'DE_DelawareValley_HD_2015/TIFF/USGS_one_meter_x{X}y{Y}_DE_DelawareValley_HD_2015.tif',
    'NY_CMPG_2013': 'NY_CMPG_2013/TIFF/USGS_one_meter_x{X}y{Y}_NY_CMPG_2013.tif',
    'NJ_NE6County_B23': 'NJ_NE6County_B23/TIFF/USGS_1M_18_x{X}y{Y}_NJ_NE6County_B23.tif',
}
GAUGES = json.load(open(os.path.join(HERE, 'gauges.json')))
MARGIN = 400.0


def read_1m(proj, bounds):
    import rasterio
    from rasterio.merge import merge
    e0, n0, e1, n1 = bounds
    srcs = []
    for X in range(int(e0 // 10000), int(e1 // 10000) + 1):
        for Y in range(int(n0 // 10000) + 1, int(n1 // 10000) + 2):
            try:
                srcs.append(rasterio.open(S3 + PROJ[proj].format(X=X, Y=Y)))
            except Exception:
                pass
    if not srcs:
        return None, None, None
    arr, tr = merge(srcs, bounds=bounds, res=1.0, nodata=-999999.0)
    crs = srcs[0].crs
    for s in srcs:
        s.close()
    return arr[0].astype(np.float64), tr, crs


def check(h, box, proj, dump, mhhw0):
    from rasterio.warp import transform
    full = np.load(os.path.join(dump, f'exp610-{box}-full.npz'))
    shp = tuple(full['shape']); c, a, f, e = full['transform']
    spill10 = full['spill']; seeds10 = np.unpackbits(full['seeds'])[:shp[0] * shp[1]].reshape(shp).astype(bool)
    lon0, lat0, lon1, lat1 = h['bbox'][0], h['bbox'][1], h['bbox'][2], h['bbox'][3]
    xs, ys = transform('EPSG:4269', 'EPSG:26918', [lon0, lon1, lon0, lon1], [lat0, lat0, lat1, lat1])
    bounds = (math.floor(min(xs) - MARGIN), math.floor(min(ys) - MARGIN), math.ceil(max(xs) + MARGIN), math.ceil(max(ys) + MARGIN))
    z1, tr, crs = read_1m(proj, bounds)
    if z1 is None:
        return {'error': 'no 1 m tiles'}
    ny, nx = z1.shape
    nod = z1 < -1000
    E = tr.c + (np.arange(nx) + 0.5) * tr.a
    N = tr.f + (np.arange(ny) + 0.5) * tr.e
    EE, NN = np.meshgrid(E, N)
    lo, la = transform(crs, 'EPSG:4269', EE.ravel().tolist(), NN.ravel().tolist())
    jj = np.clip(((np.array(lo) - c) / a).astype(int), 0, shp[1] - 1).reshape(ny, nx)
    ii = np.clip(((np.array(la) - f) / e).astype(int), 0, shp[0] - 1).reshape(ny, nx)
    sp10 = spill10[ii, jj].astype(np.float64); sd10 = seeds10[ii, jj]
    zf = np.where(nod, sp10, z1)  # 1 m nodata (water voids) take the 10 m spill level
    seed = np.full(zf.shape, zf.max() + 1.0)
    water = (sd10 & (zf <= mhhw0)) | (nod & sd10)
    seed[water] = zf[water]
    edge = np.zeros(zf.shape, bool); edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
    seed[edge] = np.minimum(seed[edge], np.maximum(zf[edge], sp10[edge]))
    fill1 = reconstruction(seed, zf, method='erosion', footprint=np.ones((3, 3)))
    S10 = h['spill_m']
    foot = (np.abs(sp10 - S10) < 0.006) & (sp10 - zf >= 0.10) & ~nod
    beh1 = foot & (fill1 - zf >= 0.10)
    S1 = float(np.median(fill1[beh1])) if beh1.any() else float('nan')
    W = h['W_m']
    vol1 = float(np.clip(np.minimum(fill1, W) - zf, 0, None)[foot].sum())
    vol10 = float(np.clip(np.minimum(sp10, W) - zf, 0, None)[foot].sum())
    # where the 1 m spill path crosses: cells on the hollow's spill level that are not behind (lowest point of the rim)
    out = {'project': proj, 'crop_m': [nx, ny], 'footprint_m2': int(foot.sum()), 'behind_1m_share': round(float(beh1.sum() / max(foot.sum(), 1)), 3),
           'spill_10m': S10, 'spill_1m': round(S1, 3), 'diff_m': round(S1 - S10, 3), 'W': W, 'head_1m': round(W - S1, 3),
           'reached_1m_share': round(float((foot & (fill1 <= W)).sum() / max(foot.sum(), 1)), 3),
           'vol_to_min(S,W)_1m_m3': round(vol1), 'vol_to_min(S,W)_10m_on_1m_m3': round(vol10),
           'floor_1m': round(float(zf[foot].min()), 3) if foot.any() else None}
    np.savez_compressed(os.path.join(dump, f"exp610-1m-{h['name']}.npz"), z=zf.astype(np.float32), fill=fill1.astype(np.float32),
                        sp10=sp10.astype(np.float32), foot=foot, water=water, transform=np.array([tr.c, tr.a, tr.f, tr.e]))
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    a = ap.parse_args()
    dump = os.environ.get('SCREEN_DUMP', '/tmp/slr')
    picks = [  # (name, box, rank in that box's hollow list (1-based, regions in-box only), lidar project, gauge)
        ('phl-eastwick', 'phl-camden', (-75.24248, 39.89752), 'PA_17County_D24', '8545240'),
        ('phl-south-delaware', 'phl-camden', (-75.12728, 39.92973), 'PA_17County_D24', '8545240'),
        ('camden-cooper-mouth', 'phl-camden', (-75.1039, 39.94888), 'PA_17County_D24', '8545240'),
        ('camden-pennsauken', 'phl-camden', (-75.05222, 39.98625), 'PA_17County_D24', '8545240'),
        ('nyc-staten-east-shore', 'nyc', (-74.10229, 40.55974), 'NY_CMPG_2013', '8518750'),
        ('nyc-broad-channel', 'nyc', (-73.82492, 40.62681), 'NY_CMPG_2013', '8531680'),
    ]
    res = {}
    for name, box, ll, proj, g in picks:
        hs = json.load(open(os.path.join(a.out, f'exp610-{box}.json')))['hollows_2100_int']
        h = min(hs, key=lambda x: abs(x['lon'] - ll[0]) + abs(x['lat'] - ll[1]))
        h = dict(h, name=name)
        r = check(h, box, proj, dump, GAUGES[g]['MHHW_navd'])
        if r.get('behind_1m_share', 1) < 0.2 and proj == 'PA_17County_D24':
            r2 = check(h, box, 'DE_DelawareValley_HD_2015', dump, GAUGES[g]['MHHW_navd'])
            r = {'first': r, 'second': r2}
        res[name] = {'hollow_10m': h, 'check_1m': r}
        print(name, json.dumps(r), flush=True)
    json.dump(res, open(os.path.join(a.out, 'exp610-check1m.json'), 'w'), indent=1)
