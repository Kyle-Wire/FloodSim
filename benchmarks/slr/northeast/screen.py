#!/usr/bin/env python3
"""EXP-2026-610: where does tide water reach land in northeast-1, and how much of it lies behind a spill?

Written fresh for the sea-level rise thread (16 Dec 2026); imports nothing from FloodSim `src/`.

Method (one pass per box):
  * DEM: USGS 3DEP 1/3 arc-second seamless tiles (public domain), read windowed from prd-tnm.s3.amazonaws.com.
  * Water levels: NOAA CO-OPS tidal datums (MHHW, NAVD88; 1983-2001 epoch) plus the 2022 Interagency relative rise at the
    gauge (cm since 2000) plus 0.03 m for 1992 -> 2000 (the epoch centre; rough, stated). Nearest gauge per cell.
  * Tidal water seeds: cells at or below today's MHHW (or DEM nodata) in the connected component that holds a named
    open-water point.
  * Spill level per cell: morphological reconstruction by erosion from the seeds (= the lowest possible maximum elevation
    on any path to tidal water). A cell is REACHED at level W when spill <= W; BEHIND A SPILL when spill - z >= 0.10 m;
    BATHTUB-ONLY when z <= W but spill > W. Land = z above today's MHHW.
  * Hollows: connected behind-spill cells reached at 2100 Intermediate; their spill level S, area, volume at S.

Usage:
  python3 screen.py --planted            # planted check (must pass before the real screen is read)
  python3 screen.py --box phl-camden --out results/   |   --box nyc
"""
import argparse, json, math, os, sys, time

import numpy as np
from scipy import ndimage
from skimage.morphology import reconstruction

HERE = os.path.dirname(os.path.abspath(__file__))
TILE_URL = '/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{t}/USGS_13_{t}.tif'
BEHIND = 0.10  # m below the spill level to count as behind a spill

# NOAA CO-OPS datums (metres, NAVD88) and 2022 Interagency rise (cm since 2000), fetched 16 Dec 2026 (gauges.json).
GAUGES = json.load(open(os.path.join(HERE, 'gauges.json')))
LEVELS = ['today-2026', 'Intermediate-2050', 'Intermediate-Low-2100', 'Intermediate-2100', 'Intermediate-High-2100', 'High-2100']
EPOCH_TO_2000 = 0.03

BOXES = {
    # lon0, lat0, lon1, lat1, gauges, open-water points (lon, lat), counties (GEOID -> region id)
    'phl-camden': dict(bbox=(-75.30, 39.60, -74.69, 40.15), gauges=['8545240'],
                       water=[(-75.135, 39.950), (-75.20, 39.87), (-75.39, 39.80)],
                       counties={'42101': 'philadelphia-pa', '34007': 'camden-nj'}),
    'nyc': dict(bbox=(-74.27, 40.48, -73.68, 40.93), gauges=['8518750', '8516945', '8531680'],
                water=[(-74.04, 40.66), (-73.83, 40.60), (-74.03, 40.52), (-73.76, 40.83), (-73.95, 40.75)],
                counties={'36005': 'nyc-ny', '36047': 'nyc-ny', '36061': 'nyc-ny', '36081': 'nyc-ny', '36085': 'nyc-ny'}),
}


GAUGE_LL = {'8545240': (-75.1417, 39.9333), '8518750': (-74.0142, 40.7006), '8516945': (-73.7650, 40.8103),
            '8531680': (-74.0094, 40.4669), '8517201': (-73.8367, 40.645)}
# EXP-2026-619 (GAUGE_BY=water): each cell takes the gauge nearest along a path through water and low ground, and NYC
# gains NOAA's Jamaica Bay datum station North Channel 8517201. Default (unset) keeps EXP-610/613/615 reproducible.
WATER_PATH = os.environ.get('GAUGE_BY') == 'water'
EXTRA_GAUGES = {'nyc': ['8517201']}
PASSABLE_M = 4.0   # coarse cells whose lowest ground is at or below this (or nodata) carry the water path


def gauges_for(box):
    return BOXES[box]['gauges'] + (EXTRA_GAUGES.get(box, []) if WATER_PATH else [])


def water_path_near(z, nod, lon, lat, gs, fallback, k=20):
    """Nearest gauge by geodesic cost on k x k blocks (block passable if its lowest cell is <= PASSABLE_M or nodata)."""
    from skimage.graph import MCP_Geometric
    ny, nx = z.shape; by, bx = -(-ny // k), -(-nx // k)
    zp = np.full((by * k, bx * k), np.inf); zp[:ny, :nx] = np.where(nod, -50.0, z)
    zmin = zp.reshape(by, k, bx, k).min(axis=(1, 3))
    cost = np.where(zmin <= PASSABLE_M, 1.0, np.inf)
    D = []
    for g in gs:
        gi = int(np.clip((GAUGE_LL[g][1] - lat[0]) / (lat[1] - lat[0]) / k, 0, by - 1)); gj = int(np.clip((GAUGE_LL[g][0] - lon[0]) / (lon[1] - lon[0]) / k, 0, bx - 1))
        pi, pj = np.nonzero(np.isfinite(cost)); q = np.argmin((pi - gi) ** 2 + (pj - gj) ** 2)   # nearest passable block
        cum, _ = MCP_Geometric(cost, fully_connected=True).find_costs([(int(pi[q]), int(pj[q]))]); D.append(cum)
    D = np.stack(D); best = np.argmin(D, 0).astype(np.int8)
    fb = fallback[:by, :bx]
    return np.where(np.isfinite(D.min(0)), best, fb).astype(np.int8)


def level(gauge, name):
    g = GAUGES[gauge]
    if name == 'today-2026':
        p = g['proj']['Intermediate-2020'] / 100 + 6 * 0.0045  # ~4.5 mm/yr 2020 -> 2026 (rough, stated)
    else:
        p = g['proj'][name] / 100
    return g['MHHW_navd'] + p + EPOCH_TO_2000


def spill_levels(z, seeds):
    """Lowest possible maximum elevation on a path to any seed cell (8-connected). z: float64, seeds: bool."""
    big = float(np.nanmax(z)) + 1.0
    seed = np.where(seeds, z, big)
    return reconstruction(seed, z, method='erosion', footprint=np.ones((3, 3)))


def classify(z, spill, mhhw0, W):
    land = z > mhhw0
    reached = land & (spill <= W)
    behind = reached & (spill - z >= BEHIND)
    bath_only = land & (z <= W) & (spill > W)
    return reached, behind, bath_only


def planted():
    """Made-up DEM: sea (x<20), open slope, a hollow behind a 1.50 m rim, a sealed basin (rim 3.0 m)."""
    ny, nx = 60, 120
    z = np.zeros((ny, nx))
    x = np.arange(nx)[None, :].repeat(ny, 0).astype(float)
    z[:] = np.where(x < 20, -1.0, 0.5 + 0.02 * (x - 20))  # sea then a slope rising 2 cm per cell
    z[:, 40:42] = 1.50            # rim across the whole width at x 40-41 (slope there is ~0.9 m)
    z[:, 42:70] = 0.80            # hollow floor behind the rim
    z[:, 70:] = np.maximum(z[:, 70:], 2.5)  # high ground
    z[20:40, 85:100] = 1.0        # sealed basin
    z[18:42, 83:85] = 3.0; z[18:42, 100:102] = 3.0; z[18:20, 83:102] = 3.0; z[40:42, 83:102] = 3.0
    seeds = z <= 0.0
    s = spill_levels(z, seeds)
    ok = []
    ok.append(('hollow spill 1.50', abs(s[30, 55] - 1.50) < 1e-6))
    ok.append(('slope spill = z', abs(s[30, 30] - z[30, 30]) < 1e-6))
    ok.append(('sealed basin spill 3.0', abs(s[30, 90] - 3.0) < 1e-6))
    reached, behind, bath = classify(z, s, 0.0, 2.0)
    ok.append(('hollow behind spill', bool(behind[:, 42:70].all())))
    ok.append(('slope not behind', not behind[:, 21:40].any()))
    ok.append(('bathtub-only = sealed basin', bool(bath[20:40, 85:100].all()) and int(bath.sum()) == 20 * 15))
    for k, v in ok:
        print(('PASS ' if v else 'FAIL ') + k)
    return all(v for _, v in ok)


def read_box(bbox):
    import rasterio
    from rasterio.windows import from_bounds
    from rasterio.merge import merge
    lon0, lat0, lon1, lat1 = bbox
    tiles = sorted({f'n{la:02d}w{lo:03d}' for la in range(math.floor(lat0) + 1, math.floor(lat1) + 2)
                    for lo in range(-math.floor(lon1), -math.floor(lon0) + 1)
                    if (la - 1 < lat1 and la > lat0 and -lo < lon1 and -lo + 1 > lon0)})
    srcs = [rasterio.open(TILE_URL.format(t=t)) for t in tiles]
    arr, tr = merge(srcs, bounds=bbox, nodata=-999999.0)
    for s in srcs:
        s.close()
    z = arr[0].astype(np.float64)
    return z, tr, tiles


def run_box(name, outdir):
    import rasterio.features
    cfg = BOXES[name]
    t0 = time.time()
    z, tr, tiles = read_box(cfg['bbox'])
    ny, nx = z.shape
    print(f'{name}: {ny}x{nx} cells from {tiles} in {time.time()-t0:.0f} s', flush=True)
    nod = z < -1000
    lon = tr.c + (np.arange(nx) + 0.5) * tr.a
    lat = tr.f + (np.arange(ny) + 0.5) * tr.e
    # nearest gauge per cell (coarse lookup then repeat; gauges are > 10 km apart)
    gl = GAUGE_LL
    gs = gauges_for(name)
    LON, LAT = np.meshgrid(lon[::20], lat[::20])
    d = np.stack([np.hypot((LON - gl[g][0]) * math.cos(math.radians(40.5)), LAT - gl[g][1]) for g in gs])
    near_c = np.argmin(d, 0).astype(np.int8)
    if WATER_PATH and len(gs) > 1:   # EXP-2026-619: nearest gauge along water and low ground, not a straight line
        near_c = water_path_near(z, nod, lon, lat, gs, near_c)
    near = np.repeat(np.repeat(near_c, 20, 0), 20, 1)[:ny, :nx]
    def grid(lname):
        vals = np.array([level(g, lname) for g in gs])
        return vals[near]
    mhhw0 = np.array([GAUGES[g]['MHHW_navd'] for g in gs])[near]  # today's land line: epoch MHHW (stated)
    zf = np.where(nod, -50.0, z)
    low = (zf <= mhhw0) | nod
    lab, _ = ndimage.label(low, structure=np.ones((3, 3)))
    keep = set()
    for (wlon, wlat) in cfg['water']:
        j = int((wlon - tr.c) / tr.a); i = int((wlat - tr.f) / tr.e)
        if 0 <= i < ny and 0 <= j < nx and lab[i, j] > 0:
            keep.add(int(lab[i, j]))
        else:
            print(f'  water point {wlon},{wlat} not on a low cell (z={zf[i, j]:.2f})', flush=True)
    seeds = np.isin(lab, list(keep))
    del lab, low
    t1 = time.time()
    spill = spill_levels(zf, seeds)
    print(f'  spill levels in {time.time()-t1:.0f} s', flush=True)
    # regions
    feats = json.load(open(os.path.join(HERE, 'counties.json')))['features']
    # every county in the file is rasterized (neighbours become 'outside'); the 1:20m shoreline is coarse, so unlabelled
    # cells within 1.5 km take the nearest county's label (shore cells otherwise fall out of their county)
    shapes = [(f['geometry'], i + 1) for i, f in enumerate(feats)]
    regids = [cfg['counties'].get(f['id'], 'outside') for f in feats]
    creg = rasterio.features.rasterize(shapes, out_shape=(ny, nx), transform=tr, fill=0, dtype='int16')
    dist, (ii, jj) = ndimage.distance_transform_edt(creg == 0, return_indices=True)
    creg = np.where(dist * 10.0 <= 1500.0, creg[ii, jj], 0).astype('int16')
    del dist, ii, jj
    rnames = sorted(set(regids) - {'outside'})
    rmask = {r: np.isin(creg, [i + 1 for i, rr in enumerate(regids) if rr == r]) for r in rnames}
    cell_m2 = (np.abs(tr.e) * 111320.0) * (tr.a * 111320.0 * np.cos(np.radians(lat)))[:, None]
    out = {'box': name, 'tiles': tiles, 'shape': [ny, nx], 'gauges': gs, 'levels': {}, 'regions': {}}
    for r in rnames:
        out['regions'][r] = {'land_km2': float((cell_m2 * (rmask[r] & (zf > mhhw0))).sum() / 1e6)}
    for ln in LEVELS:
        W = grid(ln)
        reached, behind, bath = classify(zf, spill, mhhw0, W)
        out['levels'][ln] = {g: round(level(g, ln), 3) for g in gs}
        for r in rnames:
            m = rmask[r]
            a = lambda b: float((cell_m2 * (b & m)).sum() / 1e6)
            out['regions'][r][ln] = {'reached_km2': a(reached), 'behind_km2': a(behind), 'bathtub_only_km2': a(bath),
                                     'bathtub_km2': a(reached | bath)}
        if ln == 'Intermediate-2100':
            R, B, BO = reached, behind, bath
    # hollows reached at 2100 Intermediate
    W = grid('Intermediate-2100')
    hl, nh = ndimage.label(B, structure=np.ones((3, 3)))
    idx = np.arange(1, nh + 1)
    area = ndimage.sum(cell_m2, hl, idx)
    sp = ndimage.median(spill, hl, idx)
    vol = ndimage.sum(cell_m2 * np.clip(spill - zf, 0, None), hl, idx)
    order = np.argsort(-area)[:60]
    objs = ndimage.find_objects(hl)
    hol = []
    for k in order:
        sl = objs[k]
        sub = hl[sl] == k + 1
        ii, jj = np.nonzero(sub)
        ci, cj = ii.mean() + sl[0].start, jj.mean() + sl[1].start
        reg = creg[int(ci), int(cj)]
        hol.append({'rank_area': len(hol) + 1, 'lon': round(float(tr.c + (cj + .5) * tr.a), 5), 'lat': round(float(tr.f + (ci + .5) * tr.e), 5),
                    'region': regids[reg - 1] if reg > 0 else 'outside', 'area_km2': round(float(area[k]) / 1e6, 4),
                    'spill_m': round(float(sp[k]), 3), 'W_m': round(float(W[int(ci), int(cj)]), 3),
                    'head_m': round(float(W[int(ci), int(cj)] - sp[k]), 3), 'vol_at_spill_m3': round(float(vol[k])),
                    'floor_m': round(float(zf[sl][sub].min()), 3),
                    'bbox': [round(float(tr.c + sl[1].start * tr.a), 5), round(float(tr.f + sl[0].stop * tr.e), 5),
                             round(float(tr.c + sl[1].stop * tr.a), 5), round(float(tr.f + sl[0].start * tr.e), 5)]})
    out['hollows_2100_int'] = hol
    # open (not behind) reached patches at 2100 Intermediate
    open_ = R & ~B
    pl, npch = ndimage.label(open_, structure=np.ones((3, 3)))
    pa = ndimage.sum(cell_m2, pl, np.arange(1, npch + 1))
    po = np.argsort(-pa)[:30]
    pobj = ndimage.find_objects(pl)
    pat = []
    for k in po:
        sl = pobj[k]; sub = pl[sl] == k + 1
        ii, jj = np.nonzero(sub); ci, cj = ii.mean() + sl[0].start, jj.mean() + sl[1].start
        reg = creg[int(ci), int(cj)]
        pat.append({'lon': round(float(tr.c + (cj + .5) * tr.a), 5), 'lat': round(float(tr.f + (ci + .5) * tr.e), 5),
                    'region': regids[reg - 1] if reg > 0 else 'outside', 'area_km2': round(float(pa[k]) / 1e6, 4)})
    out['open_patches_2100_int'] = pat
    os.makedirs(outdir, exist_ok=True)
    json.dump(out, open(os.path.join(outdir, f'exp610-{name}.json'), 'w'), indent=1)
    # coarse maps for charts (every 4th cell): z, class at 2100 Int (0 none, 1 below today MHHW/tidal, 2 reached open, 3 behind, 4 bathtub-only)
    cls = np.zeros(z.shape, np.uint8)
    cls[seeds] = 1; cls[R & ~B] = 2; cls[B] = 3; cls[BO] = 4
    s4 = (slice(None, None, 4), slice(None, None, 4))
    np.savez_compressed(os.path.join(outdir, f'exp610-{name}-map.npz'), z=zf[s4].astype(np.float32), cls=cls[s4], creg=creg[s4],
                        transform=np.array([tr.c, tr.a * 4, tr.f, tr.e * 4]))
    if os.environ.get('SCREEN_DUMP'):  # full-resolution spill + seeds for the 1 m check (scratch, not committed)
        np.savez_compressed(os.path.join(os.environ['SCREEN_DUMP'], f'exp610-{name}-full.npz'), spill=spill.astype(np.float32),
                            seeds=np.packbits(seeds), z=zf.astype(np.float32), creg=creg, regids=np.array(regids), gauges=np.array(gs), near=near.astype(np.int8), shape=np.array(z.shape), transform=np.array([tr.c, tr.a, tr.f, tr.e]))
    print(json.dumps(out['regions'], indent=1), flush=True)
    print(f'  done in {time.time()-t0:.0f} s', flush=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--planted', action='store_true')
    ap.add_argument('--box', choices=list(BOXES))
    ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    a = ap.parse_args()
    if a.planted:
        sys.exit(0 if planted() else 1)
    run_box(a.box, a.out)
