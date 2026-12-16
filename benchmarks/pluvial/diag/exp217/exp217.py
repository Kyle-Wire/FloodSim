"""EXP-2026-217: box-cut share of each DEV sensor's 1 m catchment, and the residual table for the gate.

For each of the 10 DEV FloodNet sensors: a 3.2 x 3.2 km window of USGS 3DEP 1 m (NY_CMPG_2013, read from the USGS S3
bucket), NYC building footprints (5zhs-2jue, tests only) raised 10 m, the sensor's hollow (open cells below z_low + H,
z_low = lowest open cell within 15 m, H = FloodNet's sensor height above the local low: metadata, not the event
reading) as a watershed marker and the window border as the outlet. cut_share = share of that fill-and-spill catchment
(an upper bound) outside the 600 m box the fast loop runs (build.mjs boxAround, centred on the sensor).
Writes rows.csv + rows.meta.json (physlib-residual-table/1, own writer) with the baseline residual (A4-rescored model
minus FloodNet peak, in, storm 2025-10-30, DEV) from gridzip-lab physics/pluvial_round2/rows.csv.
Usage: python exp217.py <gridzip rows.csv> <sites.json> OUTDIR
"""
import sys, json, math, csv, subprocess, urllib.parse
import numpy as np, rasterio
from rasterio.merge import merge
from rasterio.features import rasterize
from scipy import ndimage
from skimage.segmentation import watershed
from shapely.geometry import shape
import shapely
from pyproj import Transformer
GZ, SITES, OUT = sys.argv[1:4]
to = Transformer.from_crs(4326, 26918, always_xy=True).transform
fro = Transformer.from_crs(26918, 4326, always_xy=True).transform
U = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/NY_CMPG_2013/TIFF/USGS_one_meter_x{}y{}_NY_CMPG_2013.tif"
W = 1600
sites = {s["name"]: s for s in json.load(open(SITES))["sites"]}
gz = list(csv.DictReader(open(GZ)))
out = []
for g in gz:
    key = {"e108": "e-108th", "w125": "w-125th", "q133": "133rd", "q51": "51st", "gunhill": "gun-hill"}.get(g["sensor"], g["sensor"])
    s = next(v for v in sites.values() if key in v["sensor"])
    E, N = to(s["lon"], s["lat"]); E0, E1, N0, N1 = E - W, E + W, N - W, N + W
    tiles = {(int(x // 10000), int(math.ceil(y / 10000))) for x in (E0, E1) for y in (N0, N1)}
    srcs = [rasterio.open(U.format(*t)) for t in sorted(tiles)]
    dem, T = merge(srcs, bounds=(E0, N0, E1, N1), res=1.0, nodata=-9999); dem = dem[0].astype(np.float64)
    for q in srcs: q.close()
    dem[dem < -100] = np.nan; dem = np.where(np.isnan(dem), np.nanmin(dem), dem)
    lo0, la0 = fro(E0, N0); lo1, la1 = fro(E1, N1)
    poly = f"POLYGON(({lo0} {la0},{lo1} {la0},{lo1} {la1},{lo0} {la1},{lo0} {la0}))"
    q = urllib.parse.urlencode({"$where": f"intersects(the_geom,'{poly}')", "$select": "the_geom", "$limit": 100000})
    B = json.loads(subprocess.run(["curl", "-s", "-m", "300", "https://data.cityofnewyork.us/resource/5zhs-2jue.json?" + q], capture_output=True, text=True).stdout)
    polys = [shapely.transform(shape(b["the_geom"]), lambda xy: np.column_stack(to(xy[:, 0], xy[:, 1]))) for b in B]
    bm = rasterize([(p, 1) for p in polys], out_shape=dem.shape, transform=T, fill=0, dtype="uint8").astype(bool)
    z = dem.copy(); z[bm] += 10.0; ny, nx = z.shape
    col, row = ~T * (E, N); row, col = int(row), int(col)
    rr, cc = np.mgrid[row - 15:row + 16, col - 15:col + 16]; m = ((rr - row) ** 2 + (cc - col) ** 2 <= 225) & ~bm[rr, cc]
    j = np.argmin(np.where(m, z[rr, cc], 1e9)); lr, lc = rr.ravel()[j], cc.ravel()[j]
    H = float(s["low_point_offset_in"]) * 0.0254; lvl = z[lr, lc] + H
    lab, _ = ndimage.label((z < lvl) & ~bm, structure=np.ones((3, 3))); mk = np.zeros(z.shape, np.int32)
    if lab[lr, lc]: mk[lab == lab[lr, lc]] = 2
    mk[lr, lc] = 2; mk[0, :] = mk[-1, :] = mk[:, 0] = mk[:, -1] = 1
    ws = watershed(z, mk); C = ws == 2
    yy, xx = np.mgrid[0:ny, 0:nx]; X = T.c + (xx + .5) * T.a; Y = T.f + (yy + .5) * T.e
    inbox = (np.abs(X - E) <= 300) & (np.abs(Y - N) <= 300)
    A = float(C.sum()); touches = bool(C[1, :].any() or C[-2, :].any() or C[:, 1].any() or C[:, -2].any())
    r = dict(sensor=s["sensor"], name=s["name"], event="2025-10-30", obs_in=float(g["sensor_in"]), pred_in=float(g["model_in_a4_rescored"]),
             resid_in=round(float(g["model_in_a4_rescored"]) - float(g["sensor_in"]), 2), cut_share=round(1 - float((C & inbox).sum()) / A, 3),
             catch_km2=round(A / 1e6, 4), catch_clipped=touches, hollow_m2=int((mk == 2).sum()), n_buildings=len(polys), x=round(E, 1), y=round(N, 1))
    print(r, flush=True); out.append(r)
with open(f"{OUT}/rows.csv", "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0])); w.writeheader(); w.writerows(out)
meta = {"schema": "physlib-residual-table/1", "engine": "FloodSim", "commit": "1c83f7c (baseline A4-rescored, RS-free probe-2 runs)",
        "run": "pluvial round 2 baseline, storm 2025-10-30; inputs EXP-2026-217", "bucket": "DEV", "y": "resid_in",
        "y_def": "model minus observed peak depth at the sensor (negative = model too dry)", "unit": "in", "obs": "obs_in", "pred": "pred_in",
        "groups": "sensor", "coords": ["x", "y"],
        "inputs": {"cut_share": {"unit": "fraction", "meaning": "share of the 1 m fill-and-spill catchment (buildings as walls) outside the 600 m model box", "uses_obs": False, "cap": None},
                   "catch_km2": {"unit": "km2", "meaning": "1 m fill-and-spill catchment area, upper bound, clipped at a 3.2 km window", "uses_obs": False, "cap": None},
                   },
        "bar": 1.0}
json.dump(meta, open(f"{OUT}/rows.meta.json", "w"), indent=1)
