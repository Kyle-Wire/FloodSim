"""EXP-2026-215: static screen of the Wallabout valley (T0, no solver).

Inputs (downloaded into DL, see README lines in the proposal):
  dem.npy + tr.txt  USGS 3DEP 1 m NY_CMPG_2013 tile x58y451, window E 586800-590006, N 4504800-4507400 (UTM 18N)
  bld.json          NYC building footprints (NYC Open Data 5zhs-2jue), raised 10 m as walls
  basins.json       NYC DEP catch basins (2w2g-fk3i)
  rows.csv          FloodNet sensors (EXP-209 rows: position, H, 30 Oct 2025 peak)
Per sensor: z_low (lowest open ground cell within 15 m), static fill level there (priority-flood equivalent by
morphological reconstruction, edges open), the hollow that holds the low (connected cells filled > 1 cm above ground
at that fill level), its volume, the catchment draining into it on the unfilled ground (D8 to terminal pits), real
basins in the catchment and their intake at 2 cm head by FloodSim's grate law (min(weir, orifice), Cw 0.5, P 2.0 m).
Usage: python exp215.py DL OUT
"""
import json, sys, csv, math
import numpy as np
from skimage.morphology import reconstruction
from scipy import ndimage
from pyproj import Transformer
from rasterio.features import rasterize
from rasterio.transform import Affine
from shapely.geometry import shape
from shapely.ops import transform as stransform

DL, OUT = sys.argv[1], sys.argv[2]
dem = np.load(f"{DL}/dem.npy").astype(np.float64)
a, b, c, d, e, f = eval(open(f"{DL}/tr.txt").read()); T = Affine(a, b, c, d, e, f)
ny, nx = dem.shape
to_utm = Transformer.from_crs(4326, 26918, always_xy=True).transform

# buildings as walls
polys = []
for r in json.load(open(f"{DL}/bld.json")):
    try: polys.append(stransform(to_utm, shape(r["the_geom"])))
    except Exception: pass
bmask = rasterize([(p, 1) for p in polys], out_shape=dem.shape, transform=T, fill=0, dtype="uint8").astype(bool)
z = dem.copy(); z[bmask] += 10.0

# fill (edges open): reconstruction by erosion from a seed that is max inside, ground on the border
seed = np.full_like(z, z.max()); seed[0, :] = z[0, :]; seed[-1, :] = z[-1, :]; seed[:, 0] = z[:, 0]; seed[:, -1] = z[:, -1]
fill = reconstruction(seed, z, method="erosion")
fd = fill - z

# D8 receivers on unfilled ground, terminal pit per cell (pointer jumping)
idx = np.arange(ny * nx).reshape(ny, nx)
zp = np.pad(z, 1, constant_values=-1e9)  # off-edge is lower: edge cells can drain out
best = np.zeros_like(z); rec = idx.copy()
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1):
        if dy == 0 and dx == 0: continue
        nb = zp[1 + dy:1 + dy + ny, 1 + dx:1 + dx + nx]
        s = (z - nb) / math.hypot(dy, dx)
        better = s > best
        tgt = np.clip(idx + dy * nx + dx, 0, ny * nx - 1)
        off = np.zeros_like(better)
        yy, xx = np.mgrid[0:ny, 0:nx]
        off = (yy + dy < 0) | (yy + dy >= ny) | (xx + dx < 0) | (xx + dx >= nx)
        rec = np.where(better, np.where(off, -1, tgt), rec); best = np.where(better, s, best)
rec = rec.ravel()
term = rec.copy()
for _ in range(40):
    nxt = np.where(term >= 0, rec[np.maximum(term, 0)], -1)
    nxt = np.where((term >= 0) & (nxt == term), term, nxt)
    if np.array_equal(nxt, term): break
    term = nxt
# term: index of the pit each cell drains to on unfilled ground, -1 = off the box edge

basins = []
for r in json.load(open(f"{DL}/basins.json")):
    x, y = to_utm(float(r["longitude"]), float(r["latitude"]))
    col, row = ~T * (x, y); basins.append((int(row), int(col), r.get("unitid")))
G = 9.81
def grate_q(h, Cw=0.5, P=2.0, Co=0.6, A=0.3):
    return min(Cw * P * h ** 1.5 * math.sqrt(2 * G), Co * A * math.sqrt(2 * G * h))
q2 = grate_q(0.02)

rows = []
for r in csv.DictReader(open(f"{DL}/rows.csv")):
    x, y = to_utm(float(r["lon"]), float(r["lat"]))
    col, row = ~T * (x, y); row, col = int(row), int(col)
    rr, cc = np.mgrid[row - 15:row + 16, col - 15:col + 16]
    m = ((rr - row) ** 2 + (cc - col) ** 2 <= 225) & ~bmask[rr, cc]
    k = np.argmin(np.where(m, z[rr, cc], 1e9)); lr, lc = rr.ravel()[k], cc.ravel()[k]
    zl = z[lr, lc]; lvl = fill[lr, lc]
    wet = fd > 0.01
    lab, _ = ndimage.label(wet & (np.abs(fill - lvl) < 1e-6), structure=np.ones((3, 3)))
    comp = lab == lab[lr, lc] if lab[lr, lc] else np.zeros_like(wet)
    vol = float(fd[comp].sum()); area_h = int(comp.sum())
    pits = np.unique(term.reshape(ny, nx)[comp]); pits = pits[pits >= 0]
    catch = np.isin(term, pits).reshape(ny, nx) | comp
    A = float(catch.sum())
    nb = sum(1 for (br, bc, _) in basins if 0 <= br < ny and 0 <= bc < nx and catch[br, bc])
    H = float(r["H_in"]); pk = float(r["peak_oct30_in"])
    rows.append(dict(sensor=r["sensor_id"], name=r["name"], peak_in=pk, H_in=H, wet=pk > 0,
                     dist_low_m=round(math.hypot(lr - row, lc - col), 1), z_low_m=round(zl, 3), sensor_ground_m=round(z[row, col], 3),
                     fill_level_m=round(lvl, 3), fill_depth_in=round((lvl - zl) / 0.0254, 1),
                     static_read_in=round(max(0.0, (lvl - zl) / 0.0254 - H), 1),
                     hollow_m2=area_h, hollow_m3=round(vol, 1), catch_m2=int(A),
                     fill_ratio_59mm=round(0.059 * A / vol, 2) if vol > 0 else None,
                     basins=nb, intake_mmh=round(nb * q2 * 3.6e6 / A, 1) if A else None,
                     edge_share=None))
json.dump(dict(q2_m3s=q2, n_buildings=len(polys), n_basins=len(basins), rows=rows), open(f"{OUT}/exp215.json", "w"), indent=1)
np.save(f"{OUT}/fill_depth.npy", fd.astype(np.float32)); np.save(f"{OUT}/bmask.npy", bmask)


# --- no-drain pond level per sensor (fill-and-spill of the sensor's own sub-hollow, 1 cm level sweep) ---
# Rain R = 59 mm (the Wallabout box's own rain total in EXP-211: 21406 m3 on 360000 m2) on every cell that drains
# (unfilled D8) to a pit inside the pool at level L. Pond level = lowest L where pool volume >= its catchment's rain,
# capped at the spill level. Water spilled in from neighbouring hollows is ignored (an under-fill bound).
RAIN = 21406.0 / 360000.0
termg = term.reshape(ny, nx)
for k in rows:
    r_ = [x for x in csv.DictReader(open(f"{DL}/rows.csv")) if x["sensor_id"] == k["sensor"]][0]
    x, y = to_utm(float(r_["lon"]), float(r_["lat"])); col, row = ~T * (x, y); row, col = int(row), int(col)
    rr, cc = np.mgrid[row - 15:row + 16, col - 15:col + 16]
    m = ((rr - row) ** 2 + (cc - col) ** 2 <= 225) & ~bmask[rr, cc]
    j = np.argmin(np.where(m, z[rr, cc], 1e9)); lr, lc = rr.ravel()[j], cc.ravel()[j]
    zl = z[lr, lc]; top = fill[lr, lc]
    W = 700; r0, r1, c0, c1 = max(0, lr - W), min(ny, lr + W), max(0, lc - W), min(nx, lc + W)
    zw = z[r0:r1, c0:c1]; tw = termg[r0:r1, c0:c1]; bw = bmask[r0:r1, c0:c1]; pr, pc = lr - r0, lc - c0
    level, pool_m2, catch_m2, basins_in = zl, 0, 0, 0
    L = zl + 0.01
    while L <= top + 1e-9:
        lab, _ = ndimage.label((zw < L) & ~bw, structure=np.ones((3, 3)))
        comp = lab == lab[pr, pc]
        vol = float((L - zw)[comp].sum())
        pits = np.unique(tw[comp]); pits = pits[pits >= 0]
        A = float(np.isin(term, pits).sum())
        level, pool_m2, catch_m2 = L, int(comp.sum()), int(A)
        if vol >= RAIN * A: break
        L += 0.01
    k["nodrain_level_m"] = round(level, 2); k["nodrain_pool_m2"] = pool_m2; k["nodrain_catch_m2"] = catch_m2
    k["nodrain_read_in"] = round(max(0.0, (level - zl) / 0.0254 - k["H_in"]), 1)
    k["reached_spill"] = bool(level >= top - 0.005)
json.dump(dict(q2_m3s=q2, rain_m=RAIN, n_buildings=len(polys), n_basins=len(basins), rows=rows), open(f"{OUT}/exp215.json", "w"), indent=1)
print("\nname | wet | peak | H | z_low | nodrain level | nodrain read | pool m2 | catch m2 | spill?")
for k in rows:
    print(k["name"], k["wet"], k["peak_in"], k["H_in"], k["z_low_m"], k["nodrain_level_m"], k["nodrain_read_in"], k["nodrain_pool_m2"], k["nodrain_catch_m2"], k["reached_spill"], sep=" | ")
