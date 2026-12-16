"""EXP-2026-215 step 2: fill-and-spill catchments of each deployed sensor's measured pool (marker watershed).

Markers: for each deployed sensor, the connected open-ground cells below its MEASURED water level (wet: z_low + H + peak;
dry: z_low + H, the level it would have reported) holding its z_low; plus the box border as an outlet. A marker-based
watershed on the ground with buildings as walls gives each cell the marker its water reaches when every other hollow
fills and spills (an upper bound on each catchment). Reports catchment area, its share inside the 600 m box the
FloodSim runs used (Wallabout/Throop box, centre the sensor, +-300 m), the pool's volume, the share of the box rain
(59.5 mm) that must stay on the surface to hold the measured pool with no drains, and the real basins in the catchment.
Usage: python exp215_catch.py DL S
"""
import json, sys, csv, math
import numpy as np
from scipy import ndimage
from skimage.segmentation import watershed
from pyproj import Transformer
DL, S = sys.argv[1], sys.argv[2]
a, b, c, d, e, f = eval(open(f"{DL}/tr.txt").read())
dem = np.load(f"{DL}/dem.npy").astype(np.float64); bm = np.load(f"{S}/bmask.npy"); z = dem.copy(); z[bm] += 10.0
ny, nx = z.shape; to = Transformer.from_crs(4326, 26918, always_xy=True).transform
R = {k["sensor"]: k for k in json.load(open(f"{S}/exp215.json"))["rows"]}
meta = {r["sensor_id"]: r for r in json.load(open(f"{DL}/meta.json"))}
RAIN = 21406.0 / 360000.0; G = 9.81; q2 = min(0.5 * 2.0 * 0.02 ** 1.5 * math.sqrt(2 * G), 0.6 * 0.3 * math.sqrt(2 * G * 0.02))
tx, ty = to(-73.946878, 40.702661)  # Throop: the 600 m box centre
markers = np.zeros(z.shape, np.int32); markers[0, :] = markers[-1, :] = markers[:, 0] = markers[:, -1] = 1
rows = []
for sid, k in R.items():
    if meta.get(sid, {}).get("date_removed"): continue  # not deployed on 30 Oct 2025: no observation
    r_ = [x for x in csv.DictReader(open(f"{DL}/rows.csv")) if x["sensor_id"] == sid][0]
    x, y = to(float(r_["lon"]), float(r_["lat"])); col, row = int((x - c) / a), int((y - f) / e)
    rr, cc = np.mgrid[row - 15:row + 16, col - 15:col + 16]; m = ((rr - row) ** 2 + (cc - col) ** 2 <= 225) & ~bm[rr, cc]
    j = np.argmin(np.where(m, z[rr, cc], 1e9)); lr, lc = rr.ravel()[j], cc.ravel()[j]
    lvl = k["z_low_m"] + (k["H_in"] + k["peak_in"]) * 0.0254
    lab, _ = ndimage.label((z < lvl) & ~bm, structure=np.ones((3, 3))); pool = (lab == lab[lr, lc]) if lab[lr, lc] else np.zeros_like(bm)
    pool[lr, lc] = True
    vol = float(np.clip(lvl - z, 0, None)[pool].sum())
    rows.append(dict(sensor=sid, name=k["name"], wet=k["wet"], peak_in=k["peak_in"], level_m=round(lvl, 3), pool_m2=int(pool.sum()), pool_m3=round(vol, 1)))
    lab_i = len(rows) + 1; new = pool & (markers == 0)
    if not new.any() or markers[lr, lc] > 1:  # its pool lies inside a pool already marked: same catchment
        lab_i = int(markers[lr, lc]) if markers[lr, lc] > 1 else int(np.bincount(markers[pool]).argmax())
    markers[new] = lab_i; rows[-1]["label"] = lab_i
ws = watershed(z, markers)
yy, xx = np.mgrid[0:ny, 0:nx]; X = c + xx * a; Y = f + yy * e
inbox = (np.abs(X - tx) <= 300) & (np.abs(Y - ty) <= 300)
bas = []
for r in json.load(open(f"{DL}/basins.json")):
    x, y = to(float(r["longitude"]), float(r["latitude"])); bas.append((int((y - f) / e), int((x - c) / a)))
for k in rows:
    C = ws == k["label"]; A = float(C.sum())
    k["shares_with"] = [o["name"] for o in rows if o["label"] == k["label"] and o is not k]
    nb = sum(1 for (br, bc) in bas if 0 <= br < ny and 0 <= bc < nx and C[br, bc])
    k.update(catch_m2=int(A), catch_share_in_600m_box=round(float((C & inbox).sum()) / A, 3), catch_open_m2=int((C & ~bm).sum()),
             rain_m3=round(RAIN * A, 1), held_share=round(k["pool_m3"] / (RAIN * A), 3), basins=nb,
             intake_mmh_2cm=round(nb * q2 * 3.6e6 / A, 1), catch_E_m=[float(X[C].min()), float(X[C].max())], catch_N_m=[float(Y[C].min()), float(Y[C].max())])
np.save(f"{S}/watershed.npy", ws.astype(np.int16))
json.dump(dict(rain_m=RAIN, peak_hour_mm=29.3, q2_m3s=q2, box600=[tx - 300, tx + 300, ty - 300, ty + 300], rows=rows), open(f"{S}/exp215_catch.json", "w"), indent=1)
for k in rows: print({kk: k[kk] for kk in ("name", "wet", "level_m", "pool_m3", "catch_m2", "catch_share_in_600m_box", "held_share", "basins", "intake_mmh_2cm", "shares_with")})
