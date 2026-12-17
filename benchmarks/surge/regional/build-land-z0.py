"""Directional effective land roughness on a regional surge grid (EXP-2026-422).
Land cover: ESA WorldCover 10 m 2021 v200 (CC BY 4.0, s3://esa-worldcover/v200/2021/map/, "ESA WorldCover project 2021 /
Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium"). z0 per class from Yoon et al.
2014 (NHESS 14, 3279, Table 2). Directional average after Westerink et al. 2008 (MWR 136, 833, eqs. 13-14): 12 upwind
sectors, 30 km, Gaussian weights sigma 6 km, rays -15..+15 deg every 5 deg, 1 km steps.
  python benchmarks/surge/regional/build-land-z0.py <grid.bin> <worldcover dir> <out.bin>
out.bin: 4-byte header length, JSON header, float32 [12][ny][nx] effective z0 (m) for wind FROM 0, 30, ..., 330 deg.
"""
import sys, json, struct, math, os, glob
import numpy as np, rasterio
from rasterio.enums import Resampling
gp, wcdir, out = sys.argv[1:4]
b = open(gp, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n])
nx, ny, lon0, lat0, d = H['nx'], H['ny'], H['lon0'], H['lat0'], H['dlon']
Z0 = {10: 0.71, 20: 0.12, 30: 0.04, 40: 0.06, 50: 0.55, 60: 0.09, 70: 0.001, 80: 0.001, 90: 0.11, 95: 0.55, 100: 0.04}
lut = np.full(256, 0.001, 'f4'); [lut.__setitem__(k, v) for k, v in Z0.items()]
cpd = round(1 / d); sub = 12
z0 = np.full((ny, nx), 0.001, 'f8'); cover = np.zeros((ny, nx), 'f4')
for f in sorted(glob.glob(os.path.join(wcdir, '*_Map.tif'))):
    if os.path.getsize(f) < 10000: continue  # all-ocean tiles are not served
    tag = os.path.basename(f).split('_')[5]; tla = int(tag[1:3]) * (1 if tag[0] == 'N' else -1); tlo = int(tag[4:7]) * (1 if tag[3] == 'E' else -1)
    with rasterio.open(f) as r:
        a = r.read(1, out_shape=(3 * cpd * sub, 3 * cpd * sub), resampling=Resampling.nearest)
    zz = lut[a].reshape(3 * cpd, sub, 3 * cpd, sub).mean(axis=(1, 3))[::-1]  # rows south -> north
    land = (a != 80).reshape(3 * cpd, sub, 3 * cpd, sub).mean(axis=(1, 3))[::-1]
    j0 = round((tla - lat0) * cpd); i0 = round((tlo - lon0) * cpd)
    js, is_ = max(0, j0), max(0, i0); je, ie = min(ny, j0 + 3 * cpd), min(nx, i0 + 3 * cpd)
    if je <= js or ie <= is_: continue
    z0[js:je, is_:ie] = zz[js - j0:je - j0, is_ - i0:ie - i0]; cover[js:je, is_:ie] = land[js - j0:je - j0, is_ - i0:ie - i0]
    print(tag, 'placed', je - js, 'x', ie - is_)
lat = lat0 + (np.arange(ny) + 0.5) * d
dy_km = d * 111.2; dx_km = d * 111.2 * np.cos(np.radians(lat))[:, None]
eff = np.zeros((12, ny, nx), 'f4'); sig = 6.0
for s in range(12):
    num = np.zeros((ny, nx)); den = np.zeros((ny, nx))
    for da in range(-15, 16, 5):
        th = math.radians(30 * s + da)  # direction the wind comes FROM: upwind is towards that bearing
        for r in np.arange(0.0, 30.01, 1.0):
            w = math.exp(-0.5 * (r / sig) ** 2)
            di = np.rint(r * math.sin(th) / dx_km).astype(int)  # per row (lon spacing shrinks with lat)
            dj = int(round(r * math.cos(th) / dy_km))
            jj = np.clip(np.arange(ny) + dj, 0, ny - 1)[:, None]
            ii = np.clip(np.arange(nx)[None, :] + di, 0, nx - 1)
            num += w * z0[jj, ii]; den += w
    eff[s] = num / den
    print('sector', 30 * s, 'median over water cells', float(np.median(eff[s][cover < 0.5])))
head = dict(H, kind='land-z0-directional', sectors_from_deg=[30 * s for s in range(12)], z0_by_class=Z0,
            source='ESA WorldCover 10 m 2021 v200 (CC BY 4.0); z0 Yoon et al. 2014 NHESS Table 2; Westerink et al. 2008 MWR eqs 13-14')
hb = json.dumps(head).encode(); hb += b' ' * (-(len(hb) + 4) % 4)
open(out, 'wb').write(struct.pack('<I', len(hb)) + hb + eff.tobytes())
np.save(out + '.cell-z0.npy', z0.astype('f4'))
