"""EXP-2026-208 (T0, terrain only): share of a sensor's surface catchment that lies inside its 600 m study box.
3DEP 1/3 arc-second bare earth (USGS_13_n41w074 COG, prd-tnm S3), window of HALF_KM around the sensor, priority-flood fill
(with a tiny gradient so flats drain), D8, contributing area to the lowest cell within 15 m of the listed point.
   python exp208.py <boxes.json> <out.json>"""
import json, sys, heapq, numpy as np, rasterio
from rasterio.windows import from_bounds
URL = '/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n41w074/USGS_13_n41w074.tif'
HALF = 0.024; RADIUS = float(__import__('os').environ.get('RADIUS', 30))  # degrees lat (~2.7 km); lon scaled
SITES = {'BK-wallabout-st-throop-ave-19qu40': 'Wallabout', 'Q-bell-blvd-northern-blvd-2kxsno': 'Bell', 'Q-whitestone-expressway-linden-pl-2kxrqc': 'Linden'}
B = json.load(open(sys.argv[1]))['rows']; out = []
D8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
for sid, nm in SITES.items():
    box = next(b for b in B if b.get('area') and b['sensor']['id'] == sid); a = box['area']; w, s, e, n = [float(v) for v in (a.values() if isinstance(a, dict) else a)]
    lat, lon = box['sensor']['lat'], box['sensor']['lon']; hl = HALF / np.cos(np.radians(lat))
    with rasterio.open(URL) as src:
        win = from_bounds(lon - hl, lat - HALF, lon + hl, lat + HALF, src.transform); z = src.read(1, window=win).astype(float); T = src.window_transform(win)
    ny, nx = z.shape; dy = abs(T.e) * 110540; dx = T.a * 111320 * np.cos(np.radians(lat)); A = dx * dy
    z[z < -100] = np.nan
    # priority-flood fill from the window edge (epsilon so filled flats drain toward the outlet)
    f = np.full_like(z, np.inf); seen = np.zeros(z.shape, bool); h = []
    for j in range(ny):
        for i in (0, nx - 1): seen[j, i] = True; f[j, i] = z[j, i]; heapq.heappush(h, (f[j, i], j, i))
    for i in range(nx):
        for j in (0, ny - 1):
            if not seen[j, i]: seen[j, i] = True; f[j, i] = z[j, i]; heapq.heappush(h, (f[j, i], j, i))
    while h:
        q, j, i = heapq.heappop(h)
        for dj, di in D8:
            a_, b_ = j + dj, i + di
            if 0 <= a_ < ny and 0 <= b_ < nx and not seen[a_, b_]:
                seen[a_, b_] = True; f[a_, b_] = max(z[a_, b_], q + 1e-5); heapq.heappush(h, (f[a_, b_], a_, b_))
    # D8 receiver
    rec = -np.ones(ny * nx, int)
    for j in range(ny):
        for i in range(nx):
            best, bk = 0.0, -1
            for dj, di in D8:
                a_, b_ = j + dj, i + di
                if 0 <= a_ < ny and 0 <= b_ < nx:
                    sl = (f[j, i] - f[a_, b_]) / np.hypot(dj * dy, di * dx)
                    if sl > best: best, bk = sl, a_ * nx + b_
            rec[j * nx + i] = bk
    # cells' lon/lat
    JJ, II = np.mgrid[0:ny, 0:nx]; LON = T.c + (II + .5) * T.a; LAT = T.f + (JJ + .5) * T.e
    dist = np.hypot((LON - lon) * 111320 * np.cos(np.radians(lat)), (LAT - lat) * 110540)
    # run 2 (changed after run 1, which took the lowest filled cell within 15 m: on a filled valley floor that cell lay beside the
    # D8 flow line and drained only 6-60 cells at all three sites): target = the cell of largest D8 accumulation within RADIUS m
    order = np.argsort(-f.ravel(), kind='stable'); acc = np.ones(ny * nx)
    for k in order:
        r_ = rec[k]
        if r_ >= 0: acc[r_] += acc[k]
    near = dist <= RADIUS; cand = np.where(near.ravel())[0]; tgt = cand[np.argmax(acc[cand])]
    # upstream set of the target by reversing receivers
    up = {}; [up.setdefault(r, []).append(k) for k, r in enumerate(rec) if r >= 0]
    stack, mem = [tgt], np.zeros(ny * nx, bool); mem[tgt] = True
    while stack:
        k = stack.pop()
        for u in up.get(k, []):
            if not mem[u]: mem[u] = True; stack.append(u)
    M = mem.reshape(ny, nx); inbox = (LON >= w) & (LON <= e) & (LAT >= s) & (LAT <= n)
    tot = M.sum() * A; ins = (M & inbox).sum() * A; touches_edge = bool(M[0].any() or M[-1].any() or M[:, 0].any() or M[:, -1].any())
    sides = {k: bool((M & ~inbox & cond).any()) for k, cond in (('west', LON < w), ('east', LON > e), ('south', LAT < s), ('north', LAT > n))}
    r = dict(site=nm, sensor=sid, box=[w, s, e, n], cell_m=[round(dx, 1), round(dy, 1)], catchment_km2=round(tot / 1e6, 4), inside_box_km2=round(ins / 1e6, 4),
             box_share=round(ins / tot, 3) if tot else None, outside_sides=sides, reaches_window_edge=touches_edge, target_z_m=round(float(z.ravel()[tgt]), 2))
    out.append(r); print(r)
    np.save(sys.argv[2].replace('.json', f'-{nm}.npy'), np.stack([M.astype(float), np.where(np.isfinite(z), z, np.nan), inbox.astype(float)]))
json.dump(dict(experiment='FloodSim/EXP-2026-208', dem='USGS 3DEP 1/3 arc-second, USGS_13_n41w074 (current)', rows=out), open(sys.argv[2], 'w'), indent=1)
