"""NJ-1348--1856 A edge-level check (side task a): the highest water the run reached along the bay shore in the box, and the
lowest crest on any path from the open-water edge to each Sandy mark (minimax path on the 1 m 3DEP ground the run was
built from, read from FloodSim's server cache). Read-only; prints a table and writes results/nj-crest.json.
  python benchmarks/surge/nj_crest.py <run folder> <cache dir>
"""
import heapq, json, os, sys
import numpy as np
from pyproj import Transformer

run, cache = sys.argv[1], sys.argv[2]
W, S, E, N, NX, NY = 564896, 4476768, 567360, 4478000, 2464, 1232
# 3DEP exportImage tiles as the app fetched them (bsq F32, north row first)
tiles = [("58dada32b7abce5d0873fda2daf3366a6e24db95", 564896, 2000), ("3bed54dc0d049775b56bedea8f6490dfd337facc", 566896, 464)]
g = np.full((NY, NX), np.nan, np.float32)
for key, x0, w in tiles:
    a = np.fromfile(os.path.join(cache, key), dtype="<f4")
    a = a[:w * NY].reshape(NY, w)  # bsq: band data first, then a 1-bit validity mask (src/ingest.js)
    c = x0 - W
    g[:, c:c + w] = a
g[g < -9000] = np.nan

def grid(name):
    hdr = dict(l.split() for l in open(os.path.join(run, "grids", name + ".hdr")) if len(l.split()) == 2)
    a = np.fromfile(os.path.join(run, "grids", name + ".f32"), dtype="<f4").reshape(int(hdr["nrows"]), int(hdr["ncols"]))
    a[a <= -9000] = np.nan
    return a

wse = grid("max_wse")
sm = json.load(open(os.path.join(run, "summary.json"), encoding="utf-8"))
peak = sm["tide"]["peak"]
open_water = np.isfinite(g) & (g < 0)  # below NAVD88 0 m: the bay and channels
edge = np.zeros_like(open_water); edge[0, :] = edge[-1, :] = True; edge[:, 0] = edge[:, -1] = True
src = edge & open_water
# bay shore: cells within 30 m of open water that the run wetted
from scipy.ndimage import binary_dilation, label
shore = binary_dilation(open_water, iterations=30) & ~open_water & np.isfinite(wse)
lab, _ = label(open_water | shore)
sea = np.isin(lab, np.unique(lab[src])) & (lab > 0)
bay_max = float(np.nanmax(np.where(sea & shore, wse, np.nan)))

tr = Transformer.from_crs(4326, 32618, always_xy=True)
def cell(lon, lat):
    x, y = tr.transform(lon, lat)
    return int((N - y) // 1), int((x - W) // 1)

def crest(r0, c0):
    """lowest possible maximum ground on a path from (r0, c0) to an open-water edge cell (8-neighbour minimax Dijkstra)."""
    best = np.full(g.shape, np.inf, np.float32); best[r0, c0] = g[r0, c0]
    h = [(float(g[r0, c0]), r0, c0)]
    while h:
        d, r, c = heapq.heappop(h)
        if d > best[r, c]: continue
        if src[r, c]: return d, r, c
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr, cc = r + dr, c + dc
                if (dr or dc) and 0 <= rr < NY and 0 <= cc < NX and np.isfinite(g[rr, cc]):
                    nd = max(d, float(g[rr, cc]))
                    if nd < best[rr, cc]: best[rr, cc] = nd; heapq.heappush(h, (nd, rr, cc))
    return None, None, None

out = {"run": os.path.basename(run), "tide_station": sm["tide"]["station"], "tide_peak": peak, "bay_shore_max_wse": bay_max, "marks": []}
for p in sm["validation"]["hwm"]["points"]:
    r, c = cell(p["lon"], p["lat"])
    cr, rr, cc = crest(r, c)
    x, y = W + cc + 0.5, N - rr - 0.5
    lon, lat = Transformer.from_crs(32618, 4326, always_xy=True).transform(x, y)
    out["marks"].append({"name": p["name"], "observed": p["observed"], "model": p.get("model"), "ground": float(g[r, c]),
                         "crest_to_sea": cr, "sea_lon": round(lon, 6), "sea_lat": round(lat, 6), "local_max_wse": float(np.nanmax(wse[max(r-3,0):r+4, max(c-3,0):c+4])) if np.isfinite(wse[max(r-3,0):r+4, max(c-3,0):c+4]).any() else None})
print(f"tide {out['tide_station']} peak {peak:.2f} m; highest water on the bay shore in the box {bay_max:.2f} m")
print("| Mark | Observed | Model | Ground | Lowest crest to the sea | Path reaches open water at |")
print("|---|---|---|---|---|---|")
for m in out["marks"]:
    print(f"| {m['name']} | {m['observed']:.2f} | {('%.2f' % m['model']) if m['model'] is not None else '–'} | {m['ground']:.2f} | {m['crest_to_sea']:.2f} | {m["sea_lat"]}, {m["sea_lon"]} |")
os.makedirs(os.path.join(os.path.dirname(__file__), "results"), exist_ok=True)
json.dump(out, open(os.path.join(os.path.dirname(__file__), "results", "nj-crest.json"), "w"), indent=1)
