"""EXP-2026-603 (experiments/proposed/EXP-2026-603-laplace-lip-profile.md): the lip into the LaPlace site's hollow on
the USGS 3DEP 1 m DEM, and how sharp it is (FLD-E6). Terrain only; written after the proposal, before any read.

  python3 benchmarks/slr/lip_profile.py [--lake 1.91] [--out benchmarks/slr/results/lip-profile]

Reads a window of tile x74y334 of LA_2021FloridaParishes_C24 (USGS 3DEP 1 m, public domain) by HTTP range reads.
Water from the lake reaches this ground at the Belle Terre Blvd / I-10 ramps (FASTLOOP A7 correction, 1.76 m NAVD88).
Site = the place centre in CHI configs/places/tract-la-0703.json (an assumption: the L1 run's site point is on THE-COW).
4-neighbour connectivity, as the solver's faces.
"""
import argparse, heapq, json, os, sys
import numpy as np
import rasterio
from rasterio.windows import from_bounds
from scipy import ndimage
from pyproj import Transformer

TILE = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/LA_2021FloridaParishes_C24/TIFF/USGS_1M_15_x74y334_LA_2021FloridaParishes_C24.tif"
ENTRY = (-90.5011, 30.1040)   # lake's first way in (A7 correction, 1 m lidar, 1.76 m)
CENTRE = (-90.48125, 30.0922)  # CHI place centre
FOUR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]])


def read(bounds):
    os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif")
    with rasterio.open("/vsicurl/" + TILE) as s:
        w = from_bounds(*bounds, s.transform)
        a = s.read(1, window=w, boundless=True, fill_value=s.nodata).astype(np.float64)
        a[a == s.nodata] = np.nan
        return a, s.window_transform(w)


def rc(transform, x, y):
    c, r = ~transform * (x, y)
    return int(r), int(c)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--lake", type=float, default=1.91); ap.add_argument("--out", default="benchmarks/slr/results/lip-profile")
    a = ap.parse_args(); L = a.lake
    t = Transformer.from_crs(4326, 26915, always_xy=True)
    ex, ey = t.transform(*ENTRY); cx, cy = t.transform(*CENTRE)
    bounds = (min(ex, cx) - 900, min(ey, cy) - 900, max(ex, cx) + 900, max(ey, cy) + 900)
    z, T = read(bounds); ny, nx = z.shape
    zf = np.where(np.isfinite(z), z, 99.0)
    er, ec = rc(T, ex, ey); cr, cc = rc(T, cx, cy)
    # the lake's water at level L: every cell below L connected to the entry (seeded from entry cells below L within 30 m)
    def lake_at(level):
        lab, _ = ndimage.label(zf < level, structure=FOUR)
        rr, cc2 = np.ogrid[:ny, :nx]; near = ((rr - er) ** 2 + (cc2 - ec) ** 2 <= 30 ** 2) & (zf < level)
        ids = np.unique(lab[near]); ids = ids[ids > 0]
        return np.isin(lab, ids), lab
    # join level: the lowest lake level (5 mm steps from 1.70 m) at which each cell is lake water
    levels = np.round(np.arange(1.70, L + 1e-9, 0.005), 3); join = np.full(z.shape, np.inf)
    for lv in levels:
        wet, _ = lake_at(lv); join[wet & ~np.isfinite(join)] = lv
    lake = np.isfinite(join)
    # site cell: the lowest cell within 60 m of the centre (the run's site sat in a hollow ~0.31 m below 1.91)
    r0, r1, c0, c1 = max(cr - 60, 0), cr + 61, max(cc - 60, 0), cc + 61
    sub = zf[r0:r1, c0:c1]; k = np.unravel_index(np.argmin(sub), sub.shape); sr, sc = r0 + k[0], c0 + k[1]
    # pour point: minimax path from the site cell to the lake (priority flood); the cell where the running max peaks
    best = np.full(z.shape, np.inf); par = {}
    h = [(zf[sr, sc], 0, sr, sc)]; best[sr, sc] = zf[sr, sc]; hit = None; n = 0
    while h:
        m, d, r, c = heapq.heappop(h)
        if m > best[r, c]: continue
        n += 1
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            r2, c2 = r + dr, c + dc
            if not (0 <= r2 < ny and 0 <= c2 < nx): continue
            m2 = max(m, zf[r2, c2])
            if m2 < best[r2, c2]:
                best[r2, c2] = m2; par[(r2, c2)] = (r, c); heapq.heappush(h, (m2, d + 1, r2, c2))
        # stop at the first cell that was lake water at a level below the path's max (the lake side of the lip)
        if join[r, c] < m - 0.004:
            hit = (r, c); break
    path = [hit]
    while path[-1] != (sr, sc): path.append(par[path[-1]])
    path = path[::-1]  # site -> lake
    pz = np.array([zf[p] for p in path]); ip = int(np.argmax(pz)); lip = pz[ip]; pr, pc = path[ip]
    # extend the path on the lake side: 25 more cells straight on from the last step (approach ground)
    # the hollow: cells around the site that join the lake only at or above the lip level
    below_lake, _ = lake_at(lip - 0.005)
    hl, _ = ndimage.label((zf < L) & ~below_lake, structure=FOUR); hid = hl[sr, sc]
    hollow = hl == hid
    area = int(hollow.sum()); vol = float(np.sum((L - zf)[hollow]))
    # throat width at L: cells below L on the line through the pour point perpendicular to the path direction there
    (ar, ac), (br, bc) = path[max(ip - 3, 0)], path[min(ip + 3, len(path) - 1)]
    vr, vc = br - ar, bc - ac; nrm = np.hypot(vr, vc) or 1; ur, uc = -vc / nrm, vr / nrm
    width = 0
    for sgn in (1, -1):
        for s in range(0 if sgn == 1 else 1, 300):
            r, c = int(round(pr + sgn * s * ur)), int(round(pc + sgn * s * uc))
            if not (0 <= r < ny and 0 <= c < nx) or zf[r, c] >= L: break
            width += 1
    # crest length: consecutive path cells within 2 cm of the lip level or above (L - 0.07) around the pour point
    crest = [i for i in range(len(path)) if pz[i] >= L - 0.07]
    Hh = L - lip
    # steepest one-cell rise along the path toward the lip from the lake side, and from the hollow side
    rises_lake = [pz[i] - pz[i + 1] for i in range(ip, len(path) - 1)]
    rises_hollow = [pz[i] - pz[i - 1] for i in range(1, ip + 1)]
    res = dict(lake=L, tile=TILE, site_rc=[int(sr), int(sc)], site_ground=float(zf[sr, sc]), site_still_depth=float(L - zf[sr, sc]),
               pour_rc=[int(pr), int(pc)], pour_xy=list(map(float, T * (pc + 0.5, pr + 0.5))), lip_level=float(lip), head=float(Hh),
               hollow_area_m2=area, hollow_volume_m3=vol, throat_width_m=width, crest_cells_within_7cm=len(crest),
               path_len=len(path), path_z=[round(float(v), 3) for v in pz],
               max_rise_lake_side=float(max(rises_lake) if rises_lake else 0), max_rise_hollow_side=float(max(rises_hollow) if rises_hollow else 0),
               dz_over_H_lake_side=float((max(rises_lake) if rises_lake else 0) / Hh) if Hh > 0 else None)
    # post hoc additions (after the first read, 12 Dec): every opening into the hollow; the canal-pool area check; the
    # lake-side approach (20 cells on from the pour point along the path's last direction)
    res["openings"] = inflow_faces(zf, hollow, below_lake, L)
    res["rim_faces_below_lake"] = int(len(inflow_faces.crests)); res["rim_ideal_weir_m3s"] = inflow_faces.ideal_q
    res["rim_crest_quantiles"] = [round(float(v), 3) for v in np.quantile(inflow_faces.crests, [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1])]
    res["hollow_area_above_pool_0p564"] = int((hollow & (zf >= 0.564)).sum())
    (qr, qc), (wr, wc) = path[ip], path[-1]; dr, dc = np.sign(wr - qr), np.sign(wc - qc)
    res["approach_lake_side"] = [round(float(zf[qr + s * dr, qc + s * dc]), 3) for s in range(0, 21)]
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    json.dump(res, open(a.out + ".json", "w"), indent=1)
    rr, cc = np.nonzero(hollow); b0, b1, d0, d1 = rr.min() - 80, rr.max() + 81, cc.min() - 80, cc.max() + 81
    np.savez_compressed(a.out + "-crop.npz", z=zf[b0:b1, d0:d1], hollow=hollow[b0:b1, d0:d1], lake_before=below_lake[b0:b1, d0:d1],
                        path=np.array([[p[0] - b0, p[1] - d0] for p in path]), pour=np.array([pr - b0, pc - d0]), site=np.array([sr - b0, sc - d0]))
    for k2, v in res.items():
        if k2 not in ("path_z", "tile", "openings"): print(f"{k2}: {v}")
    print("openings (lowest first):"); [print("  ", o) for o in res["openings"][:15]]; print("  total faces", sum(o["faces"] for o in res["openings"]))


def inflow_faces(zf, hollow, below_lake, L):
    """Post hoc (after the first read): every face where the hollow (below L) touches water that was lake before the lip
    level, grouped into separate openings; for each, its width in faces and the lowest crest (max of the two cells)."""
    ny, nx = zf.shape; mark = np.zeros(zf.shape, bool); crest = {}
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a = np.zeros(zf.shape, bool); a[max(dr, 0):ny + min(dr, 0), max(dc, 0):nx + min(dc, 0)] = below_lake[max(-dr, 0):ny + min(-dr, 0), max(-dc, 0):nx + min(-dc, 0)]
        mark |= hollow & a
    # ideal weir discharge over every rim face (crest = the higher of the two cells), an upper bound for the inflow
    q = 0.0; crests = []
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        rr, cc = np.nonzero(hollow)
        r2, c2 = rr + dr, cc + dc; ok = (r2 >= 0) & (r2 < ny) & (c2 >= 0) & (c2 < nx); rr, cc, r2, c2 = rr[ok], cc[ok], r2[ok], c2[ok]
        sel = below_lake[r2, c2]; zc = np.maximum(zf[rr[sel], cc[sel]], zf[r2[sel], c2[sel]]); zc = zc[zc < L]
        crests += list(zc); q += float(np.sum(np.sqrt(9.81) * (2 * (L - zc) / 3) ** 1.5))
    inflow_faces.ideal_q = q; inflow_faces.crests = np.array(crests)
    lab, k = ndimage.label(mark, structure=np.ones((3, 3)))
    out = []
    for i in range(1, k + 1):
        cells = lab == i; out.append(dict(faces=int(cells.sum()), lowest=float(zf[cells].min()), head=float(L - zf[cells].min())))
    return sorted(out, key=lambda d: d["lowest"])


if __name__ == "__main__":
    main()

