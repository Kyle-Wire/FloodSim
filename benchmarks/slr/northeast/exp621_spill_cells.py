#!/usr/bin/env python3
"""EXP-2026-621: the 1 m spill cells of the Rockaway bay-side hollows behind EXP-616's early-flooding sensors.

Written fresh (16 Dec 2026). Reads reach1m.py's z / f mosaics (WORK, int16 cm). Per sensor: hollow = 8-connected cells
with f == S holding the low point; spill cells = hollow cells next to a cell with f < S. Rim kind per spill cell, in a
7 x 7 window: NARROW if at most 21 of 49 cells stand within 5 cm of S (a line <= 3 cells wide) and ground on both the
hollow side (f == S) and the tidal side (f < S) lies >= 0.30 m below S; else BROAD.
    WORK=/tmp/slr/wnyc python3 exp621_spill_cells.py
"""
import json, os
import numpy as np, pandas as pd
from pyproj import Transformer
from scipy import ndimage
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results'); W = 1500
meta = json.load(open(os.path.join(R, 'exp613-nyc-1m.json'))); e_min, n_min, e_max, n_max = meta['utm_box']; NY, NX = meta['mosaic']
work = os.environ.get('WORK', '/tmp/slr/wnyc')
Z = np.memmap(os.path.join(work, 'z.bin'), np.int16, 'r', shape=(NY, NX)); F = np.memmap(os.path.join(work, 'f.bin'), np.int16, 'r', shape=(NY, NX))
to_utm = Transformer.from_crs('EPSG:4326', 'EPSG:26918', always_xy=True)
T = pd.read_csv(os.path.join(R, 'exp616-sensors.csv')); P = T[(T.primary == 1) & (T.y > 0.15)]
out = []; fig, axs = plt.subplots(2, 3, figsize=(15, 9.5)); axs = axs.ravel()
for k, (_, s) in enumerate(P.iterrows()):
    E, N = to_utm.transform(s.lon, s.lat); i, j = int(n_max - N), int(E - e_min)
    z = Z[i - W:i + W, j - W:j + W].astype(np.int32); f = F[i - W:i + W, j - W:j + W].astype(np.int32)
    zz = z[W - 10:W + 11, W - 10:W + 11]; a, b = np.unravel_index(np.argmin(zz), zz.shape); li, lj = W - 10 + a, W - 10 + b
    S = f[li, lj]
    lab, _ = ndimage.label(f == S, structure=np.ones((3, 3))); H = lab == lab[li, lj]
    lower = ndimage.binary_dilation(f < S, structure=np.ones((3, 3)))
    sp = H & lower; si, sj = np.nonzero(sp)
    kinds = []
    for a, b in zip(si, sj):
        zw = z[max(a - 3, 0):a + 4, max(b - 3, 0):b + 4]; fw = f[max(a - 3, 0):a + 4, max(b - 3, 0):b + 4]
        high = int((zw >= S - 5).sum()); hs = zw[fw == S]; ts = zw[fw < S]
        nar = high <= 21 and hs.size and ts.size and hs.min() <= S - 30 and ts.min() <= S - 30
        kinds.append('NARROW' if nar else 'BROAD')
    kinds = np.array(kinds)
    d = np.hypot(si - li, sj - lj) if len(si) else np.array([np.nan])
    edge = bool(H[0].any() or H[-1].any() or H[:, 0].any() or H[:, -1].any())
    r = dict(name=s['name'], S=S / 100, z_low=z[li, lj] / 100, hollow_km2=round(H.sum() / 1e6, 4), hollow_hits_window_edge=edge,
             n_spill=int(len(si)), narrow=int((kinds == 'NARROW').sum()), spill_dist_min_m=round(float(d.min()), 0),
             spill_dist_med_m=round(float(np.median(d)), 0), verdict='NARROW' if len(kinds) and (kinds == 'NARROW').mean() >= 0.5 else 'BROAD')
    if len(si):
        c = int(np.argmin(d)); lo, la = Transformer.from_crs('EPSG:26918', 'EPSG:4326', always_xy=True).transform(e_min + j - W + sj[c] + .5, n_max - (i - W + si[c]) - .5)
        r['nearest_spill_lonlat'] = [round(lo, 5), round(la, 5)]
    out.append(r)
    ax = axs[k]; c0, c1 = 1500 - 500, 1500 + 500
    ax.imshow(np.where(z[c0:c1, c0:c1] >= 450, np.nan, z[c0:c1, c0:c1] / 100 * 3.28084), cmap='terrain', vmin=-3, vmax=12)
    hh = np.ma.masked_where(~H[c0:c1, c0:c1], np.ones((1000, 1000))); ax.imshow(hh, cmap='Blues', alpha=.35, vmin=0, vmax=1.5)
    m = (si >= c0) & (si < c1) & (sj >= c0) & (sj < c1)
    ax.scatter(sj[m] - c0, si[m] - c0, s=6, c=np.where(kinds[m] == 'NARROW', 'red', 'orange'))
    ax.plot(lj - c0, li - c0, 'k*', ms=12); ax.set_title(f"{s['name']}\nspill {S/100*3.28084:.1f} ft, rim {r['verdict']} ({r['narrow']}/{r['n_spill']} narrow)", fontsize=9)
    ax.set_xticks([]); ax.set_yticks([])
fig.suptitle('EXP-2026-621: what holds the tide out of the Rockaway bay-side hollows (1 km squares, north up). Modelled: 3DEP 1 m lidar 2013-14,\n'
             'FloodSim tide-reach screen. Blue = the hollow behind each FloodNet sensor (star); red = narrow-rim spill cells, orange = broad.', fontsize=10)
plt.tight_layout(rect=(0, 0, 1, .93)); plt.savefig(os.path.join(R, 'exp621-rockaway-spill-cells.png'), dpi=110)
res = dict(exp='EXP-2026-621', rows=out, narrow_sites=sum(r['verdict'] == 'NARROW' for r in out), verdict='PASS' if sum(r['verdict'] == 'NARROW' for r in out) >= 4 else ('FAIL' if sum(r['verdict'] == 'NARROW' for r in out) <= 2 else 'MIXED'))
json.dump(res, open(os.path.join(R, 'exp621-result.json'), 'w'), indent=1, default=float)
print(pd.DataFrame(out).to_string()); print(res['verdict'])
