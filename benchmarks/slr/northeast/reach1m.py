#!/usr/bin/env python3
"""EXP-2026-613 / 615: tide reach on 1 m 3DEP lidar for a northeast-1 box, by an exact connected fill on the whole mosaic.

Written fresh (16 Dec 2026); no FloodSim `src/` import. Needs the 10 m screen's full dump (screen.py with SCREEN_DUMP)
3DEP 1 m project tiles (prd-tnm.s3.amazonaws.com, public domain): a tile found in TILES is read locally, else windowed
over /vsicurl. Projects are read in the box's order; a later project fills only cells the earlier ones left empty.

Spill level f = the lowest possible highest point on any 8-connected path to tidal water, on integer centimetres, by a
bucket priority flood over the whole 1 m mosaic (`pflood.cpp`, built with g++ -O2). The mosaic is 2 km blocks; blocks with
no 10 m domain cell, and cells outside the domain, are walls at CAP.

Domain: 1 m cells under 10 m cells with z or spill <= CAP_DOMAIN (dilated 5 cells) near the box's counties.

    python3 reach1m.py --planted
    TILES=/tmp/ny1m SCREEN_DUMP=/tmp/slr WORK=/tmp/slr/w PFLOOD=/tmp/pflood python3 reach1m.py --box nyc --out results/
"""
import argparse, glob, json, math, os, sys, time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy import ndimage
from skimage.morphology import reconstruction

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
CAP = 4.5          # walls and cap (m NAVD88); High-2100 at the NYC gauges is <= 2.8 m
CAP_DOMAIN = 4.0   # 10 m cells at or below this (z or spill) are in the 1 m domain
B = 2000           # block size (cells = m)
BEHIND = 0.10
BOXCFG = {
    # 1 m projects in priority order (name, tile-name pattern); spot checks from exp610-check1m.json
    'nyc': dict(projects=[('NY_CMPG_2013', 'USGS_one_meter_x{X}y{Y}_NY_CMPG_2013.tif'),
                          ('NY_LongIsland_Z18_2014', 'USGS_one_meter_x{X}y{Y}_NY_LongIsland_Z18_2014.tif')],  # EXP-613 A1
                spot=['nyc-staten-east-shore', 'nyc-broad-channel'], out='exp613-nyc-1m.json'),
    'phl-camden': dict(projects=[('PA_17County_D24', 'USGS_1M_18_x{X}y{Y}_PA_17County_D24.tif'),
                                 ('DE_DelawareValley_HD_2015', 'USGS_one_meter_x{X}y{Y}_DE_DelawareValley_HD_2015.tif')],
                       spot=['phl-eastwick', 'phl-south-delaware', 'camden-cooper-mouth', 'camden-pennsauken'], out='exp615-phl-camden-1m.json'),
}
S3 = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/'
INF = np.int16(32000)   # blocks hold z and f as int16 centimetres (1 cm steps, stated)


# ---------------------------------------------------------------- block fill (generic, used by the planted check)
def fill_block(z, water, frame):
    """z: (n, m) int16 cm; water: bool tidal seeds; frame: (n+2, m+2) int16 with the neighbours' f on the ring (INF where
    none). Returns f (int16 cm) on the block."""
    n, m = z.shape
    top = float(max(int(z.max()), 0) + 100)
    zz = np.empty((n + 2, m + 2), np.float32); ss = np.empty_like(zz)
    zz[1:-1, 1:-1] = z; ss[1:-1, 1:-1] = np.where(water, z, top)
    r = np.ones(zz.shape, bool); r[1:-1, 1:-1] = False
    ringv = np.minimum(frame[r].astype(np.float32), top)
    zz[r] = ringv; ss[r] = ringv
    ss = np.maximum(ss, zz)
    f = reconstruction(ss, zz, method='erosion', footprint=np.ones((3, 3)))
    return np.minimum(np.rint(f[1:-1, 1:-1]), INF).astype(np.int16)


def frame_for(key, F, shapes):
    """Ring of neighbour f values around block key=(bi, bj)."""
    bi, bj = key
    n, m = shapes[key]
    fr = np.full((n + 2, m + 2), INF, np.int16)
    def g(k):
        return F.get(k)
    up, dn, lf, rt = g((bi - 1, bj)), g((bi + 1, bj)), g((bi, bj - 1)), g((bi, bj + 1))
    if up is not None: fr[0, 1:-1] = up[-1, :m]
    if dn is not None: fr[-1, 1:-1] = dn[0, :m]
    if lf is not None: fr[1:-1, 0] = lf[:n, -1]
    if rt is not None: fr[1:-1, -1] = rt[:n, 0]
    for (di, dj, ii, jj, si, sj) in [(-1, -1, 0, 0, -1, -1), (-1, 1, 0, -1, -1, 0), (1, -1, -1, 0, 0, -1), (1, 1, -1, -1, 0, 0)]:
        c = g((bi + di, bj + dj))
        if c is not None:
            fr[ii, jj] = c[si, sj]
    return fr


def iterate(Z, S, F=None, workers=1, log=None):
    """Z, S: dict key -> block arrays. Returns F (dict) at the fixed point and the number of rounds."""
    shapes = {k: v.shape for k, v in Z.items()}
    F = F if F is not None else {k: np.full(v.shape, INF, np.int16) for k, v in Z.items()}
    dirty = set(Z)
    rounds = 0
    ex = ProcessPoolExecutor(workers) if workers > 1 else None
    while dirty:
        rounds += 1
        keys = sorted(dirty)
        frames = [frame_for(k, F, shapes) for k in keys]
        if ex:
            res = list(ex.map(fill_block, [Z[k] for k in keys], [S[k] for k in keys], frames, chunksize=1))
        else:
            res = [fill_block(Z[k], S[k], fr) for k, fr in zip(keys, frames)]
        dirty = set()
        for k, f in zip(keys, res):
            old = F[k]
            ch = f < old
            if ch.any():
                edge = np.zeros(f.shape, bool); edge[0] = edge[-1] = True; edge[:, 0] = edge[:, -1] = True
                F[k] = np.minimum(f, old)
                if (ch & edge).any() or rounds == 1:
                    bi, bj = k
                    for di in (-1, 0, 1):
                        for dj in (-1, 0, 1):
                            if (di or dj) and (bi + di, bj + dj) in Z:
                                dirty.add((bi + di, bj + dj))
        if log:
            log(f'  round {rounds}: {len(keys)} blocks filled, {len(dirty)} dirty next')
    if ex:
        ex.shutdown()
    return F, rounds


def split(a, b):
    return {(i // b, j // b): a[i:i + b, j:j + b].copy() for i in range(0, a.shape[0], b) for j in range(0, a.shape[1], b)}


def pflood_run(zcm, seeds, cap_cm, work):
    import subprocess
    os.makedirs(work, exist_ok=True)
    zp, sp, fp = (os.path.join(work, x) for x in ('pz.bin', 'ps.bin', 'pf.bin'))
    zcm.astype(np.int16).tofile(zp); seeds.astype(np.uint8).tofile(sp)
    subprocess.run([os.environ.get('PFLOOD', '/tmp/pflood'), zp, sp, fp, str(zcm.shape[0]), str(zcm.shape[1]), str(cap_cm)],
                   check=True, capture_output=True)
    return np.fromfile(fp, np.int16).reshape(zcm.shape)


def planted():
    sys.argv = sys.argv[:1]
    import screen
    work = os.environ.get('WORK', '/tmp/slr/w')
    ok = []
    # 1. the 610 planted DEM: priority flood (cm) vs the 10 m screen's reconstruction (float)
    ny, nx = 60, 120
    z = np.zeros((ny, nx)); x = np.arange(nx)[None, :].repeat(ny, 0).astype(float)
    z[:] = np.where(x < 20, -1.0, 0.5 + 0.02 * (x - 20)); z[:, 40:42] = 1.50; z[:, 42:70] = 0.80
    z[:, 70:] = np.maximum(z[:, 70:], 2.5); z[20:40, 85:100] = 1.0
    z[18:42, 83:85] = 3.0; z[18:42, 100:102] = 3.0; z[18:20, 83:102] = 3.0; z[40:42, 83:102] = 3.0
    seeds = z <= 0.0
    one = screen.spill_levels(z, seeds)
    f = pflood_run(np.rint(z * 100), seeds, 450, work) / 100.0
    ok.append((f'610 planted DEM: priority flood = reconstruction (max diff {np.abs(f - one).max():.1e} m)', np.abs(f - one).max() < 1e-6))
    # 2. a channel snaking to a hollow (sea at left, wall 3.0, channel 0.6 with one sill 1.2, hollow 0.2), and walls at cap
    z = np.full((40, 40), 3.0); z[:, :2] = -1.0
    path = [(5, j) for j in range(2, 15)] + [(i, 14) for i in range(5, 30)] + [(29, j) for j in range(14, 30)] + \
           [(i, 29) for i in range(10, 30)]
    for (i, j) in path:
        z[i, j] = 0.6
    z[20, 29] = 1.2
    z[4:10, 31:38] = 0.2; z[9, 29:31] = 0.6
    z[30:38, 2:10] = 5.0; z[32:36, 4:8] = 0.1  # a basin inside ground above the cap: unreached (f = cap)
    seeds = z <= -1.0
    one = np.minimum(screen.spill_levels(z, seeds), 4.5)
    f = pflood_run(np.rint(z * 100), seeds, 450, work) / 100.0
    ok.append((f'snaking channel: hollow spill {f[6, 34]:.3f} (want 1.200), walled basin {f[33, 5]:.2f} (want cap 4.50), '
               f'= reconstruction capped (max diff {np.abs(f - one).max():.1e})',
               abs(f[6, 34] - 1.2) < 1e-6 and abs(f[33, 5] - 4.5) < 1e-6 and np.abs(f - one).max() < 1e-6))
    for k, v in ok:
        print(('PASS ' if v else 'FAIL ') + k)
    return all(v for _, v in ok)


# ---------------------------------------------------------------- the NYC map
def tile_paths(box, tiles):
    """[(X, Y) -> path] per project, in priority order: local file if downloaded, else /vsicurl (from the S3 listing)."""
    import re, ssl, urllib.request
    ca = os.environ.get('CURL_CA_BUNDLE')
    ctx = ssl.create_default_context(cafile=ca) if ca else None
    out = []
    projs = BOXCFG[box]['projects'][:1] if os.environ.get('ONLY_FIRST_PROJECT') else BOXCFG[box]['projects']
    for proj, pat in projs:
        url = f'https://prd-tnm.s3.amazonaws.com/?list-type=2&prefix=StagedProducts/Elevation/1m/Projects/{proj}/TIFF/'
        names = re.findall(r'<Key>[^<]*/([^/<]+[.]tif)</Key>', urllib.request.urlopen(url, context=ctx).read().decode())
        rx = re.compile('^' + pat.replace('.', '[.]').replace('{X}', r'(\d+)').replace('{Y}', r'(\d+)') + '$')
        d = {}
        for n in names:
            m = rx.match(n)
            if m:
                loc = os.path.join(tiles, n)
                d[(int(m.group(1)), int(m.group(2)))] = loc if os.path.exists(loc) else f'/vsicurl/{S3}{proj}/TIFF/{n}'
        out.append(d)
    return out


def read_block(tps, e0, n1):
    """1 m block [e0, e0+B) x (n1-B, n1] from the projects' tiles (UTM 18N), in priority order. NaN where no data."""
    import rasterio
    from rasterio.windows import from_bounds
    out = np.full((B, B), np.nan, np.float32)
    for tp in tps:
        if not np.isnan(out).any():
            break
        for X in range(int(e0 // 10000), int((e0 + B - 1) // 10000) + 1):
            for Y in range(int((n1 - B) // 10000) + 1, int((n1 - 1) // 10000) + 2):
                p = tp.get((X, Y))
                if not p:
                    continue
                with rasterio.open(p) as s:
                    l, b, r, t = max(e0, s.bounds.left), max(n1 - B, s.bounds.bottom), min(e0 + B, s.bounds.right), min(n1, s.bounds.top)
                    if r <= l or t <= b:
                        continue
                    w = from_bounds(l, b, r, t, s.transform).round_offsets().round_lengths()
                    a = s.read(1, window=w).astype(np.float32)
                    a[(a < -1000) | (a > 1e5)] = np.nan
                    i0 = int(round(n1 - t)); j0 = int(round(l - e0))
                    sub = out[i0:i0 + a.shape[0], j0:j0 + a.shape[1]]
                    a = a[:sub.shape[0], :sub.shape[1]]
                    m = np.isnan(sub) & ~np.isnan(a)
                    sub[m] = a[m]
    return out


def burn_lines(zp, out, shape, e_min, n_max, lines, log, end_r=3):
    """EXP-2026-618: copy z to `out` and lower it along each polyline (UTM 18N, metres) to the lower of the lowest ground
    within end_r cells of its two ends (an open, ungated culvert). Only lowers; cells at the wall level CAP stay walls."""
    import shutil
    shutil.copyfile(zp, out)
    Z = np.memmap(out, np.int16, 'r+', shape=shape); ny, nx = shape; wall = int(CAP * 100); n_burn = cells = 0
    for xy in lines['lines']:
        xy = np.asarray(xy, float)
        seg = np.hypot(*np.diff(xy, axis=0).T); L = np.concatenate([[0], np.cumsum(seg)])
        if L[-1] < 1:
            continue
        s = np.arange(0, L[-1] + 0.5, 0.5)
        E = np.interp(s, L, xy[:, 0]); N = np.interp(s, L, xy[:, 1])
        ii = (n_max - N).astype(int); jj = (E - e_min).astype(int)
        ok = (ii >= end_r) & (ii < ny - end_r) & (jj >= end_r) & (jj < nx - end_r)
        if ok.sum() < 2:
            continue
        ii, jj = ii[ok], jj[ok]
        ends = [Z[i - end_r:i + end_r + 1, j - end_r:j + end_r + 1].min() for i, j in ((ii[0], jj[0]), (ii[-1], jj[-1]))]
        lev = int(min(ends))
        if lev >= wall:
            continue
        cur = Z[ii, jj]; m = (cur > lev) & (cur < wall)
        Z[ii[m], jj[m]] = lev; n_burn += 1; cells += int(m.sum())
    Z.flush(); log(f'burned {n_burn} of {len(lines["lines"])} lines, {cells} cells lowered')


def main(box, outdir, workers):
    import subprocess
    import screen
    from pyproj import Transformer
    t0 = time.time()
    log = lambda s: print(f'[{time.time()-t0:6.0f} s] {s}', flush=True)
    dump = os.environ.get('SCREEN_DUMP', '/tmp/slr'); work = os.environ.get('WORK', '/tmp/slr/w'); os.makedirs(work, exist_ok=True)
    d = np.load(os.path.join(dump, f'exp610-{box}-full.npz'))
    shp = tuple(d['shape']); c, a, f0, e = d['transform']
    sp10 = d['spill']; z10 = d['z']; creg = d['creg']; regids = list(d['regids'])
    sd10 = np.unpackbits(d['seeds'])[:shp[0] * shp[1]].reshape(shp).astype(bool)
    REG = sorted(set(regids) - {'outside'})
    inreg = np.isin(creg, [i + 1 for i, r in enumerate(regids) if r in REG])
    dom10 = ndimage.binary_dilation(((z10 <= CAP_DOMAIN) | (sp10 <= CAP_DOMAIN)) & ndimage.binary_dilation(inreg, iterations=10), iterations=5)
    gs = list(d['gauges']) if 'gauges' in d.files else screen.BOXES[box]['gauges']
    gl = screen.GAUGE_LL
    near10 = d['near'] if (screen.WATER_PATH and 'near' in d.files) else None   # EXP-2026-619 water-path gauge map
    MH = np.array([screen.GAUGES[g]['MHHW_navd'] for g in gs], np.float32)
    LEV = ['today-2026', 'Intermediate-2050', 'Intermediate-2100', 'High-2100']
    tp = tile_paths(box, os.environ.get('TILES', '/tmp/ny1m'))
    to_ll = Transformer.from_crs('EPSG:26918', 'EPSG:4269', always_xy=True)
    to_utm = Transformer.from_crs('EPSG:4269', 'EPSG:26918', always_xy=True)
    ii, jj = np.nonzero(dom10)
    E, N = to_utm.transform(c + (jj + .5) * a, f0 + (ii + .5) * e)
    e_min, e_max, n_min, n_max = math.floor(E.min() / B) * B, math.ceil(E.max() / B) * B, math.floor(N.min() / B) * B, math.ceil(N.max() / B) * B
    nbi, nbj = (n_max - n_min) // B, (e_max - e_min) // B
    NY_, NX_ = nbi * B, nbj * B
    log(f'domain 10 m cells {dom10.sum()}, UTM box {e_min}-{e_max} E, {n_min}-{n_max} N: {nbi} x {nbj} blocks, mosaic {NY_} x {NX_}')
    zp, sp_, fp = (os.path.join(work, x) for x in ('z.bin', 'seed.bin', 'f.bin'))
    ZM = np.memmap(zp, np.int16, 'w+', shape=(NY_, NX_)); ZM[:] = int(CAP * 100)
    SM = np.memmap(sp_, np.uint8, 'w+', shape=(NY_, NX_))
    sub = 10  # 10 m lookup at every 10th 1 m cell
    AUX = {}
    rep = lambda q: np.repeat(np.repeat(q, sub, 0), sub, 1)
    for bi in range(nbi):
        for bj in range(nbj):
            e0, n1 = e_min + bj * B, n_max - bi * B
            EE, NN = np.meshgrid(e0 + (np.arange(0, B, sub) + sub / 2), n1 - (np.arange(0, B, sub) + sub / 2))
            lo, la = to_ll.transform(EE.ravel(), NN.ravel()); lo, la = np.array(lo).reshape(EE.shape), np.array(la).reshape(EE.shape)
            jc = np.clip(((lo - c) / a).astype(int), 0, shp[1] - 1); ic = np.clip(((la - f0) / e).astype(int), 0, shp[0] - 1)
            dm = dom10[ic, jc]
            if not dm.any():
                continue
            z1 = read_block(tp, e0, n1)
            have = ~np.isnan(z1)
            D = rep(dm); s10 = rep(sp10[ic, jc]); w10 = rep(sd10[ic, jc])
            dg = np.stack([np.hypot((lo - gl[g][0]) * math.cos(math.radians(40.5)), la - gl[g][1]) for g in gs])
            near_c = np.argmin(dg, 0).astype(np.int8) if near10 is None else near10[ic, jc].astype(np.int8)
            mhhw0 = MH[rep(near_c)]
            zb = np.where(have, z1, np.where(w10, np.minimum(s10, mhhw0), s10))
            zb = np.where(D, np.minimum(zb, CAP), CAP)
            sl = (slice(bi * B, (bi + 1) * B), slice(bj * B, (bj + 1) * B))
            ZM[sl] = np.rint(zb * 100).astype(np.int16)
            if os.environ.get('SEEDS') == 'open':   # EXP-2026-625: seeds only from open water; land is reached through the 1 m fill
                SM[sl] = (D & w10 & (~have | (zb <= 0.0))).astype(np.uint8)
            else:
                SM[sl] = (D & w10 & ((zb <= mhhw0) | ~have)).astype(np.uint8)
            AUX[(bi, bj)] = dict(e0=e0, n1=n1, have=np.packbits(have & D), dom=np.packbits(D), near=near_c,
                                 reg=creg[ic, jc], s10=sp10[ic, jc].astype(np.float32), z10=z10[ic, jc].astype(np.float32))
    ZM.flush(); SM.flush(); del ZM, SM
    zflood = zp
    if os.environ.get('BURN'):   # EXP-2026-618: mapped conduits burned into the flood surface only (z.bin stays bare earth)
        zflood = os.path.join(work, 'zburn.bin')
        burn_lines(zp, zflood, (NY_, NX_), e_min, n_max, np.load(os.environ['BURN'], allow_pickle=True), log)
    log(f'{len(AUX)} active blocks read; priority flood ...')
    r = subprocess.run([os.environ.get('PFLOOD', '/tmp/pflood'), zflood, sp_, fp, str(NY_), str(NX_), str(int(CAP * 100))],
                       check=True, capture_output=True, text=True)
    log('flood: ' + r.stderr.strip().replace('\n', '; '))
    ZM = np.memmap(zp, np.int16, 'r', shape=(NY_, NX_)); FM = np.memmap(fp, np.int16, 'r', shape=(NY_, NX_)); SM = np.memmap(sp_, np.uint8, 'r', shape=(NY_, NX_))
    rid = {i + 1: r for i, r in enumerate(regids)}
    out = {'exp': 'EXP-2026-613' if box == 'nyc' else 'EXP-2026-615', 'box': box, 'lidar': [p for p, _ in BOXCFG[box]['projects']],
           'blocks': len(AUX), 'mosaic': [NY_, NX_], 'utm_box': [e_min, n_min, e_max, n_max], 'cap_m': CAP,
           'levels': {ln: {g: round(screen.level(g, ln), 3) for g in gs} for ln in LEV}, 'regions': {}, 'coverage': {}}
    acc = {r: {ln: dict(reached=0, behind=0, bath_only=0) for ln in LEV} for r in REG}
    tot = {r: dict(land=0, dom=0, have=0, hi10=0, hi10_have=0) for r in REG}
    gaps = []
    CL = np.memmap(os.path.join(work, 'cls.bin'), np.uint8, 'w+', shape=(NY_, NX_))
    for k, ax in AUX.items():
        bi, bj = k
        sl = (slice(bi * B, (bi + 1) * B), slice(bj * B, (bj + 1) * B))
        near = rep(ax['near']); regc = rep(ax['reg'])
        D = np.unpackbits(ax['dom'])[:B * B].reshape(B, B).astype(bool)
        H = np.unpackbits(ax['have'])[:B * B].reshape(B, B).astype(bool)
        mhhw0 = MH[near]
        zb, fb = ZM[sl] / 100.0, FM[sl] / 100.0
        cls = np.zeros((B, B), np.uint8); cls[SM[sl] > 0] = 1
        Ws = {ln: np.array([screen.level(g, ln) for g in gs], np.float32)[near] for ln in LEV}
        hi10 = D & (rep(ax['s10']) <= Ws['High-2100']) & (rep(ax['z10']) > mhhw0)  # 10 m reached LAND (water voids expected)
        for r in REG:
            inr = np.isin(regc, [i for i, rr in rid.items() if rr == r])
            if not inr.any():
                continue
            L = D & inr & (zb > mhhw0) & H
            t = tot[r]; t['land'] += int(L.sum()); t['dom'] += int((D & inr).sum()); t['have'] += int((D & inr & H).sum())
            t['hi10'] += int((hi10 & inr).sum()); t['hi10_have'] += int((hi10 & inr & H).sum())
            for ln in LEV:
                W = Ws[ln]
                reached = L & (fb <= W); behind = reached & (fb - zb >= BEHIND); bo = L & (zb <= W) & (fb > W)
                acc[r][ln]['reached'] += int(reached.sum()); acc[r][ln]['behind'] += int(behind.sum()); acc[r][ln]['bath_only'] += int(bo.sum())
                if ln == 'Intermediate-2100':
                    cls[reached & ~behind] = 2; cls[behind] = 3; cls[bo] = 4
        miss = int((hi10 & ~H & np.isin(regc, [i for i, rr in rid.items() if rr in REG])).sum())
        if miss > 20000:
            lo_, la_ = to_ll.transform(ax['e0'] + B / 2, ax['n1'] - B / 2)
            gaps.append({'block': [bi, bj], 'lon': round(lo_, 4), 'lat': round(la_, 4), 'missing_land_m2': miss})
        CL[sl] = cls
    CL.flush()
    for r in REG:
        out['regions'][r] = {}
        for ln in LEV:
            out['regions'][r][ln] = {kk + '_km2': round(v / 1e6, 3) for kk, v in acc[r][ln].items()}
            out['regions'][r][ln]['bathtub_km2'] = round((acc[r][ln]['reached'] + acc[r][ln]['bath_only']) / 1e6, 3)
        t = tot[r]
        out['coverage'][r] = dict(reached_hi_10m_land_m2=t['hi10'], with_1m_m2=t['hi10_have'], share=round(t['hi10_have'] / max(t['hi10'], 1), 4),
                                  domain_km2=round(t['dom'] / 1e6, 2), domain_with_1m_km2=round(t['have'] / 1e6, 2), land_in_domain_km2=round(t['land'] / 1e6, 2))
    out['coverage']['gaps'] = sorted(gaps, key=lambda g: -g['missing_land_m2'])
    log('classified')
    # the two 610 spot checks (check1m's footprint rule, on the whole-mosaic fill)
    chk = json.load(open(os.path.join(HERE, 'results', 'exp610-check1m.json')))
    out['spot'] = {}
    for name in BOXCFG[box]['spot']:
        h = chk[name]['hollow_10m']; c1 = chk[name]['check_1m']; c1 = c1.get('second', c1) if 'first' in c1 else c1
        x0, y0 = to_utm.transform(h['bbox'][0], h['bbox'][1]); x1, y1 = to_utm.transform(h['bbox'][2], h['bbox'][3])
        vals = []
        for k, ax in AUX.items():
            e0, n1 = ax['e0'], ax['n1']
            if e0 > x1 or e0 + B < x0 or n1 < y0 or n1 - B > y1:
                continue
            bi, bj = k; sl = (slice(bi * B, (bi + 1) * B), slice(bj * B, (bj + 1) * B))
            s10 = rep(ax['s10']); zk, fk = ZM[sl] / 100.0, FM[sl] / 100.0
            Ej = e0 + np.arange(B) + .5; Ni = n1 - np.arange(B) - .5
            inb = ((Ni >= y0) & (Ni <= y1))[:, None] & ((Ej >= x0) & (Ej <= x1))[None, :]
            foot = inb & (np.abs(s10 - h['spill_m']) < 0.006) & (s10 - zk >= 0.10)
            vals.append(fk[foot & (fk - zk >= 0.10)])
        v = np.concatenate(vals) if vals else np.array([])
        S1 = float(np.median(v)) if v.size else float('nan')
        out['spot'][name] = {'spill_10m': h['spill_m'], 'spill_1m_crop_610': c1['spill_1m'], 'spill_1m_mosaic': round(S1, 3),
                             'diff_vs_610_crop': round(S1 - c1['spill_1m'], 3), 'behind_cells': int(v.size)}
    os.makedirs(outdir, exist_ok=True)
    json.dump(out, open(os.path.join(outdir, BOXCFG[box]['out']), 'w'), indent=1)
    # 8 m class map for charts: the highest-priority class in each 8 x 8 (behind > bathtub-only > open > tidal)
    CLc = np.asarray(CL).reshape(NY_ // 8, 8, NX_ // 8, 8)
    pr = np.array([0, 1, 2, 4, 3], np.uint8)
    inv = np.array([0, 1, 2, 4, 3], np.uint8)
    c8 = inv[pr[CLc].max(axis=(1, 3))]
    np.savez_compressed(os.path.join(dump, f'reach1m-{box}-cls8.npz'), cls=c8, e_min=e_min, n_max=n_max, res=8)
    print(json.dumps({k: out[k] for k in ['regions', 'coverage', 'spot']}, indent=1), flush=True)
    log('done')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--planted', action='store_true')
    ap.add_argument('--box', choices=list(BOXCFG), default='nyc')
    ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    ap.add_argument('--workers', type=int, default=4)
    aa = ap.parse_args()
    if aa.planted:
        sys.exit(0 if planted() else 1)
    main(aa.box, aa.out, aa.workers)
