#!/usr/bin/env python3
"""EXP-2026-617/618: NHD High Resolution conduits (Connector 334, Pipeline 428; Underground Conduit 420 where present)
in a box, as UTM 18N polylines for `reach1m.py` (BURN=<npz>). USGS NHD HU8 shapefiles (prd-tnm.s3.amazonaws.com,
public domain), unzipped under NHD_DIR/<HU8>/Shape/. Written fresh 16 Dec 2026.
    NHD_DIR=/tmp/nhd python3 exp618_lines.py --box phl-camden --ftypes 334,428 --out /tmp/burn-phl.npz
"""
import argparse, glob, os
import numpy as np, pyogrio
from pyproj import Transformer
BB = {'phl-camden': (-75.30, 39.60, -74.69, 40.15), 'nyc': (-74.27, 40.48, -73.68, 40.93)}
ap = argparse.ArgumentParser(); ap.add_argument('--box', choices=list(BB)); ap.add_argument('--ftypes', default='334,420,428'); ap.add_argument('--out')
a = ap.parse_args(); ft = {int(x) for x in a.ftypes.split(',')}
tr = Transformer.from_crs('EPSG:4269', 'EPSG:26918', always_xy=True); lines = []; seen = set(); n_by = {}
for p in sorted(glob.glob(os.path.join(os.environ.get('NHD_DIR', '/tmp/nhd'), '*', 'Shape', 'NHDFlowline.shp'))):
    df = pyogrio.read_dataframe(p, bbox=BB[a.box]); df.columns = [c.lower() for c in df.columns]
    for f, gid, g in zip(df.ftype, df.permanent_, df.geometry):
        if int(f) not in ft or gid in seen:
            continue
        seen.add(gid); n_by[int(f)] = n_by.get(int(f), 0) + 1
        for part in (g.geoms if g.geom_type.startswith('Multi') else [g]):
            x, y = np.array(part.coords)[:, 0], np.array(part.coords)[:, 1]
            E, N = tr.transform(x, y); lines.append(np.column_stack([E, N]).astype(np.float64))
np.savez(a.out, lines=np.array(lines, dtype=object), ftypes=np.array(sorted(ft)))
print(a.box, n_by, 'lines', len(lines), 'km', round(sum(np.hypot(*np.diff(l, axis=0).T).sum() for l in lines) / 1000, 1))
