"""Tidal path check (CPU, no solver): is each FloodNet sensor connected to the tide over the model's own ground?

For a finished TO run (benchmarks/tidal), using the layers dump.mjs wrote from the built project (1 m ground z,
building mask, road mask, NLCD) and the run's own outputs:
  1. the solver grid as src/terrain.js coarsen() makes it (2 m; a cell is a wall when more than half its 1 m cells are
     building; bed = mean open ground);
  2. tide sources = the cells the run started wet (start_depth.asc, "Tidal water at x m") plus the grid-edge cells over
     NLCD open water (11/90/95), as src/waterlevels.js tidalEdgeCells seeds them;
  3. the spill level of every cell: the lowest water level at which a 4-connected path of open cells joins it to a
     source (minimax path, Dijkstra on max(z)); the path's highest cell is the barrier crest;
  4. per sensor: spill level vs the run's peak tide, the barrier (lon/lat, what the 1 m layers hold there), how far the
     run's water got along that path (max depth > 5 cm) and when (t_wet);
  5. one PNG map per box: ground minus peak tide, the run's wet extent, sensors, barrier points, paths.
The same is done on the 1 m grid (buildings as walls, 4- and 8-connected) to see whether 2 m coarsening makes a block.
  python benchmarks/tidal/pathcheck/pathcheck.py TIDE-hamilton-2024-11-15 [TIDE-...] [--out benchmarks/tidal/pathcheck]
"""
import argparse, csv, glob, heapq, json, os, sys
import numpy as np
from pyproj import Transformer

ap = argparse.ArgumentParser(); ap.add_argument('projects', nargs='+')
ap.add_argument('--root', default=os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')))
ap.add_argument('--out', default=os.path.dirname(os.path.abspath(__file__))); A = ap.parse_args()
here = os.path.dirname(os.path.abspath(__file__))
BJ = json.load(open(os.path.join(here, '..', 'boxes.json'), encoding='utf-8'))
SEN = {r['Sensor ID']: r for r in csv.DictReader(open(os.path.join(here, '..', 'data', 'floodnet-sensors.csv'), encoding='utf-8'))}

def asc(fn):
    with open(fn) as f:
        h = {}
        for _ in range(6): k, v = f.readline().split(); h[k.lower()] = float(v)
        a = np.loadtxt(f, dtype=np.float32)
    nd = h.get('nodata_value', -9999); a[a == nd] = np.nan; return h, a

def f32(fn, nx, ny):
    a = np.fromfile(fn, dtype='<f4').reshape(ny, nx); a[a <= -9998] = np.nan; return a

def spill(z, passable, seeds, conn8=False):
    """Minimax level from the seeds over passable cells: level[k] = min over paths of the highest z on the path."""
    ny, nx = z.shape; lev = np.full(z.shape, np.inf, np.float32); par = np.full(z.shape, -1, np.int64)
    h = []
    for (j, i) in zip(*np.nonzero(seeds & passable)): lev[j, i] = z[j, i]; heapq.heappush(h, (float(z[j, i]), j * nx + i))
    nb = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if conn8 else [])
    while h:
        L, k = heapq.heappop(h); j, i = divmod(k, nx)
        if L > lev[j, i]: continue
        for dj, di in nb:
            jj, ii = j + dj, i + di
            if 0 <= jj < ny and 0 <= ii < nx and passable[jj, ii]:
                nl = max(L, float(z[jj, ii]))
                if nl < lev[jj, ii]: lev[jj, ii] = nl; par[jj, ii] = k; heapq.heappush(h, (nl, jj * nx + ii))
    return lev, par

def path(par, k, nx):
    p = []
    while k >= 0: p.append(divmod(k, nx)); k = par[p[-1]]
    return p[::-1]   # source → sensor

rows, report = [], []
for proj in A.projects:
    pj = os.path.join(A.root, proj); key = proj.split('-')[1]; box = next(b for b in BJ['boxes'] if b['key'] == key)
    run = sorted(d for d in glob.glob(os.path.join(pj, 'runs', '2*')) if os.path.exists(os.path.join(d, 'summary.json')))[-1]
    sm = json.load(open(os.path.join(run, 'summary.json'), encoding='utf-8'))
    meta = json.load(open(os.path.join(pj, 'pathcheck', 'meta.json'), encoding='utf-8')); g = meta['grid']; nx, ny = g['nx'], g['ny']
    z1 = np.fromfile(os.path.join(pj, 'pathcheck', 'z.f32'), '<f4').reshape(ny, nx)
    bld = np.fromfile(os.path.join(pj, 'pathcheck', 'bld.u8'), np.uint8).reshape(ny, nx) > 0
    road = np.fromfile(os.path.join(pj, 'pathcheck', 'road.u8'), np.uint8).reshape(ny, nx) > 0
    nl = np.fromfile(os.path.join(pj, 'pathcheck', 'nlcd.u8'), np.uint8).reshape(ny, nx)
    top = float(sm['tide']['peak']); F = int(sm['grid']['cellM'])
    # solver grid, as coarsen()
    cnx, cny = nx // F, ny // F
    zb = z1.reshape(cny, F, cnx, F); ob = ~bld.reshape(cny, F, cnx, F)
    nopen = ob.sum(axis=(1, 3)); mask = nopen * 2 > F * F
    zc = np.where(nopen > 0, (zb * ob).sum(axis=(1, 3)) / np.maximum(nopen, 1), zb.mean(axis=(1, 3))).astype(np.float32)
    _, sd = asc(os.path.join(run, 'start_depth.asc')); start = np.nan_to_num(sd) > 0
    _, md = asc(os.path.join(run, 'max_depth.asc')); wet2 = np.nan_to_num(md) > 0.05
    twet = f32(os.path.join(run, 'grids', 't_wet.f32'), nx, ny); md1 = f32(os.path.join(run, 'grids', 'max_depth.f32'), nx, ny)
    water = np.isin(nl[F // 2::F, F // 2::F][:cny, :cnx], [11, 90, 95]); ring = np.zeros_like(mask); ring[0, :] = ring[-1, :] = ring[:, 0] = ring[:, -1] = True
    edge = ring & mask & water & (zc <= top + 0.3)
    seeds = start | edge
    lev, par = spill(zc, mask, seeds)
    # 1 m checks: buildings as walls
    seeds1 = np.kron(seeds, np.ones((F, F), bool))[:ny, :nx]
    lev1, _ = spill(z1, ~bld, seeds1); lev18, _ = spill(z1, ~bld, seeds1, conn8=True)
    tr = Transformer.from_crs(g['crs'], 'EPSG:4326', always_xy=True); fw = Transformer.from_crs('EPSG:4326', g['crs'], always_xy=True)
    ll = lambda j, i, d: tr.transform(g['x0'] + (i + .5) * d, g['y1'] - (j + .5) * d)
    hdr = f"{proj}: run {os.path.basename(run)}, peak tide {top:.3f} m ({sm['tide']['name']}), solver {cnx}x{cny} at {F} m; " \
          f"sources: {int(start.sum())} cells wet at start, {int(edge.sum())} open-water edge cells (run: {sm['boundary']['cells']})"
    report.append(hdr); print(hdr)
    pts = (sm.get('validation') or {}).get('hwm', {}).get('points', [])
    marks = []
    for p in pts:
        r = SEN.get(p['name']);
        if not r or r['Sensor Name'] not in box['scored_names']: continue
        x, y = fw.transform(p['lon'], p['lat']); i1, j1 = int((x - g['x0'])), int((g['y1'] - y)); I, J = i1 // F, j1 // F
        # the sensor's own solver cell, and the lowest open cell within 5 m (the fast loop's reading point)
        cand = [(zc[jj, ii], jj, ii) for jj in range(J - 3, J + 4) for ii in range(I - 3, I + 4)
                if 0 <= jj < cny and 0 <= ii < cnx and mask[jj, ii] and np.hypot((jj - J) * F, (ii - I) * F) <= 5]
        zl, Jl, Il = min(cand) if cand else (zc[J, I], J, I)
        L = float(lev[Jl, Il]); pth = path(par, int(Jl * cnx + Il), cnx) if np.isfinite(L) else []
        crest = max(pth, key=lambda q: zc[q]) if pth else None
        what = ''
        if crest:
            cj, ci = crest; blk = (slice(cj * F, cj * F + F), slice(ci * F, ci * F + F))
            nb = (slice(max(0, cj * F - 2), cj * F + F + 2), slice(max(0, ci * F - 2), ci * F + F + 2))
            what = f"{'road' if road[blk].any() else 'not road'}; buildings in/next to it: {int(bld[nb].sum())} m2; NLCD {int(np.bincount(nl[blk].ravel()).argmax())}; 1 m ground {z1[blk].min():.2f}-{z1[blk].max():.2f} m"
        # how far the run's water got along the path (source → sensor) and when
        reach = [q for q in pth if wet2[q]]; far = 0; tw = None
        for n, q in enumerate(pth):
            if wet2[q]: far = n
            else: break
        if pth:
            fq = pth[far]; tw = np.nanmin(twet[fq[0] * F:fq[0] * F + F, fq[1] * F:fq[1] * F + F]) if np.isfinite(twet[fq[0] * F:fq[0] * F + F, fq[1] * F:fq[1] * F + F]).any() else None
        clon, clat = ll(crest[0], crest[1], F) if crest else (None, None)
        L1 = float(np.nanmin(np.where(np.abs(np.arange(nx)[None, :] - i1) ** 2 + np.abs(np.arange(ny)[:, None] - j1) ** 2 <= 25, lev1, np.inf)))
        L18 = float(np.nanmin(np.where(np.abs(np.arange(nx)[None, :] - i1) ** 2 + np.abs(np.arange(ny)[:, None] - j1) ** 2 <= 25, lev18, np.inf)))
        row = dict(project=proj, sensor=r['Sensor Name'], sensor_id=p['name'], cell_ground_m=round(float(zc[J, I]), 3), low5m_ground_m=round(float(zl), 3),
                   spill_level_2m=round(L, 3), connected_at_peak=bool(L < top), spill_level_1m_4conn=round(L1, 3), spill_level_1m_8conn=round(L18, 3),
                   barrier_lonlat=[round(clon, 6), round(clat, 6)] if crest else None, barrier_crest_m=round(float(zc[crest]), 3) if crest else None, barrier_is=what,
                   path_cells=len(pth), path_m=len(pth) * F, wet_along_path_cells=far + 1 if pth and wet2[pth[0]] else 0,
                   water_stopped_at_m_from_sensor=(len(pth) - 1 - far) * F if pth else None, t_wet_last_wet_cell_h=round(float(tw) / 3600, 2) if tw is not None else None,
                   run_max_depth_at_sensor_m=round(float(np.nanmax(md1[max(0, j1 - 5):j1 + 6, max(0, i1 - 5):i1 + 6])) if np.isfinite(md1[max(0, j1 - 5):j1 + 6, max(0, i1 - 5):i1 + 6]).any() else 0.0, 3))
        rows.append(row); marks.append((row, J, I, crest, pth))
        print(' ', json.dumps(row))
    # map
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(9, 9 * cny / cnx + 0.6), dpi=130)
    d = np.where(mask, zc - top, np.nan)
    im = ax.imshow(d, cmap='RdBu', vmin=-1, vmax=1, interpolation='nearest')
    ax.imshow(np.where(~mask, 1, np.nan), cmap='Greys', vmin=0, vmax=1.6, interpolation='nearest')
    ax.contour(wet2.astype(float), levels=[0.5], colors='navy', linewidths=0.8)
    for row, J, I, crest, pth in marks:
        if pth: ax.plot([q[1] for q in pth], [q[0] for q in pth], '-', color='k', lw=0.7, alpha=0.6)
        ax.plot(I, J, 'o', ms=6, mfc='yellow', mec='k')
        ax.annotate(row['sensor'].replace('Q - ', '').replace('BX - ', ''), (I, J), xytext=(4, -4), textcoords='offset points', fontsize=7)
        if crest: ax.plot(crest[1], crest[0], 'X', ms=8, mfc='red', mec='k')
    ax.set_title(f"{proj}: ground minus peak tide {top:.2f} m (blue below, red above); grey = walls (buildings)\n"
                 f"navy line = run's wet extent (max depth > 5 cm); yellow = sensors; red X = path crest; black = lowest path", fontsize=8)
    ax.set_xticks([]); ax.set_yticks([]); fig.colorbar(im, ax=ax, fraction=0.03, label='ground − peak tide (m)')
    fn = os.path.join(A.out, f'{proj}.png'); fig.savefig(fn, bbox_inches='tight'); plt.close(fig); print('  map', fn)
json.dump(dict(rows=rows, notes=report), open(os.path.join(A.out, 'pathcheck.json'), 'w', encoding='utf-8'), indent=1)
