"""Sandbox check for surge fix S3 (10 Dec 2026), data only, no model run.
Question: does NOAA's Coastal Ocean Reanalysis (CORA, ADCIRC+SWAN with tide gauges assimilated, 500 m at the coast,
1979-2022, open through NOAA Open Data Dissemination) carry the bay and river funnel that no working gauge saw in
Sandy (Raritan Bay 0.5-1.0 m above The Battery)?
Edge level tried: nearest complete gauge's observed peak (NAVD88) + (CORA peak at the mark's shore - CORA peak at the
gauge). Anchoring on the gauge keeps the observed level and the datum; CORA only supplies the shape between gauges.
Pass rule (written before running): KEEP S3 as the next switch to build if, over the Sandy marks within 60 km of a
complete gauge, median |miss| falls at least 1 in (0.0254 m) below the nearest-gauge baseline AND the Raritan Bay
marks' median |miss| falls below 0.25 m. Sandy is the practice set: a lead, not a result.
   python benchmarks/surge/cora_check.py <daily_max_201210.nc>   (cora_gec/500m_grid/derived_products/daily_max/)
"""
import json, sys, math
from pathlib import Path
import numpy as np, xarray as xr
from scipy.spatial import cKDTree

here = Path(__file__).parent
B = json.loads((here / "data/baseline.json").read_text())
G = {k: g for k, g in json.loads((here / "data/sandy-coops-peaks.json").read_text()).items() if g.get("navd") and g.get("complete")}
d = xr.open_dataset(sys.argv[1])
z = d["daily_max_zeta"].sel(time=slice("2012-10-28", "2012-10-31")).max("time").values
lat, lon = d["lat"].values, d["lon"].values
box = (lat > 36) & (lat < 43.5) & (lon > -77.5) & (lon < -69.5) & np.isfinite(z)
lat, lon, z = lat[box], lon[box], z[box]
c = math.cos(math.radians(40.5)); tree = cKDTree(np.column_stack([lon * c * 111.2, lat * 111.2]))

def cora(la, lo, k=4, rmax=3.0):
    dist, i = tree.query([lo * c * 111.2, la * 111.2], k=k)
    ok = dist <= rmax
    return (float(np.max(z[i[ok]])), float(dist[0])) if ok.any() else (None, float(dist[0]))

gz = {k: cora(g["lat"], g["lon"])[0] for k, g in G.items()}
rows = []
for m in B["marks"]:
    if m["gauge2_km"] > 60 or m["gauge2"] not in gz or gz[m["gauge2"]] is None: continue
    zs, dk = cora(m["lat"], m["lon"])
    if zs is None: continue
    g = G[m["gauge2"]]
    rows.append({"id": m["id"], "state": m["state"], "water": m["water"], "lat": m["lat"], "lon": m["lon"], "wse": m["wse"],
                 "gauge": m["gauge2"], "km": m["gauge2_km"], "base": g["peak"] - m["wse"], "cora_km": dk,
                 "s3": g["peak"] + zs - gz[m["gauge2"]] - m["wse"], "lift": zs - gz[m["gauge2"]]})
med = lambda v: float(np.median(np.abs(v))) if len(v) else None
def tab(sel):
    r = [x for x in rows if sel(x)]
    return {"n": len(r), "nearest": med([x["base"] for x in r]), "s3": med([x["s3"] for x in r]),
            "bias_nearest": float(np.median([x["base"] for x in r])) if r else None, "bias_s3": float(np.median([x["s3"] for x in r])) if r else None}
rb = lambda x: x["state"] == "NJ" and 40.40 < x["lat"] < 40.52 and -74.30 < x["lon"] < -74.0
out = {"n_marks": len(rows), "all": tab(lambda x: True), "raritan_bay": tab(rb),
       "by_state": {s: tab(lambda x, s=s: x["state"] == s) for s in sorted({x["state"] for x in rows})},
       "by_water": {w: tab(lambda x, w=w: x["water"] == w) for w in sorted({x["water"] for x in rows})},
       "far_20km": tab(lambda x: x["km"] > 20), "near_10km": tab(lambda x: x["km"] <= 10),
       "cora_at_gauges": {k: {"name": G[k].get("name"), "cora_msl": gz[k], "obs_navd": G[k]["peak"]} for k in G if gz[k] is not None}}
a = out["all"]; out["gain_in"] = (a["nearest"] - a["s3"]) / 0.0254
out["verdict"] = "KEEP (build S3)" if out["gain_in"] >= 1 and (out["raritan_bay"]["s3"] or 9) < 0.25 else "DROP"
(here / "results").mkdir(exist_ok=True); (here / "results/cora-check.json").write_text(json.dumps({**out, "marks": rows}, indent=1))
print(json.dumps(out, indent=1))
