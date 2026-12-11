"""Sandbox check for surge lead S4 (10 Dec 2026), data only, no model run.
Question: do the USGS storm-tide sensor peaks from Sandy (OFR 2013-1043 Tables 3-5, data/sandy-sensor-peaks.json,
250 water-level peaks in NAVD88) carry the local sea level that no working NOAA gauge saw (Raritan Bay)?
Edge level tried: the peak at the nearest sensor (any network). Also: nearest sensor at least 0.5 km from the mark
(marks were often surveyed at the sensor itself, which would flatter the score) and nearest sensor at least 2 km away.
Pass rule (written before running): KEEP S4 as the next switch to build if, over the Sandy marks within 60 km of a
complete NOAA gauge, median |miss| with the 0.5 km exclusion falls at least 1 in (0.0254 m) below the nearest-gauge
baseline AND the Raritan Bay marks' median |miss| falls below 0.25 m. Sandy is the practice set: a lead, not a result.
   python benchmarks/surge/sensor_check.py
"""
import json, math
from pathlib import Path
import numpy as np
here = Path(__file__).parent
B = json.loads((here / "data/baseline.json").read_text())
G = {k: g for k, g in json.loads((here / "data/sandy-coops-peaks.json").read_text()).items() if g.get("navd") and g.get("complete")}
S = [p for p in json.loads((here / "data/sandy-sensor-peaks.json").read_text())["peaks"] if p.get("peak_m_navd88") is not None]
sl = np.array([[p["lat"], p["lon"]] for p in S]); sp = np.array([p["peak_m_navd88"] for p in S])
def km(la, lo):
    c = math.cos(math.radians(la)); return np.hypot((sl[:, 0] - la) * 111.2, (sl[:, 1] - lo) * 111.2 * c)
rows = []
for m in B["marks"]:
    if m["gauge2_km"] > 60 or m["gauge2"] not in G: continue
    d = km(m["lat"], m["lon"]); r = {"id": m["id"], "state": m["state"], "water": m["water"], "lat": m["lat"], "lon": m["lon"],
         "wse": m["wse"], "gauge": m["gauge2"], "km": m["gauge2_km"], "base": G[m["gauge2"]]["peak"] - m["wse"]}
    for tag, rmin in (("s4", 0.0), ("s4x", 0.5), ("s4far", 2.0)):
        dd = np.where(d >= rmin, d, 1e9); i = int(np.argmin(dd))
        r[tag] = float(sp[i] - m["wse"]) if dd[i] <= 60 else None; r[tag + "_km"] = float(dd[i]); r[tag + "_id"] = S[i]["id"]
    rows.append(r)
med = lambda v: float(np.median(np.abs(v))) if len(v) else None
def tab(sel):
    r = [x for x in rows if sel(x) and x["s4far"] is not None]
    o = {"n": len(r), "nearest_gauge": med([x["base"] for x in r])}
    for t in ("s4", "s4x", "s4far"):
        o[t] = med([x[t] for x in r]); o["bias_" + t] = float(np.median([x[t] for x in r])) if r else None
    o["bias_gauge"] = float(np.median([x["base"] for x in r])) if r else None
    return o
rb = lambda x: x["state"] == "NJ" and 40.40 < x["lat"] < 40.52 and -74.30 < x["lon"] < -74.0
out = {"n_marks": len(rows), "n_sensors": len(S), "all": tab(lambda x: True), "raritan_bay": tab(rb),
       "dead_gauge_zone": tab(lambda x: math.hypot((x["lat"] - 40.4669) * 111.2, (x["lon"] + 74.0094) * 84.6) < 30),
       "by_state": {s: tab(lambda x, s=s: x["state"] == s) for s in sorted({x["state"] for x in rows})},
       "by_water": {w: tab(lambda x, w=w: x["water"] == w) for w in sorted({x["water"] for x in rows})},
       "far_20km": tab(lambda x: x["km"] > 20), "near_10km": tab(lambda x: x["km"] <= 10),
       "sensor_km_median": float(np.median([x["s4x_km"] for x in rows]))}
a = out["all"]; out["gain_in"] = (a["nearest_gauge"] - a["s4x"]) / 0.0254
out["verdict"] = "KEEP (build S4)" if out["gain_in"] >= 1 and (out["raritan_bay"]["s4x"] or 9) < 0.25 else "DROP"
(here / "results/sensor-check.json").write_text(json.dumps({**out, "marks": rows}, indent=1))
f = lambda v: "  -  " if v is None else f"{v/0.0254:5.1f}"
print(f"{'':22s}   n  gauge    s4   s4x s4far  (median |miss|, in)   bias s4x")
for k, t in [("all", out["all"]), ("Raritan Bay", out["raritan_bay"]), ("dead-gauge zone", out["dead_gauge_zone"]), ("far >20 km", out["far_20km"]), ("near <=10 km", out["near_10km"])] + list(out["by_state"].items()) + list(out["by_water"].items()):
    print(f"{k:22s} {t['n']:4d} {f(t['nearest_gauge'])} {f(t['s4'])} {f(t['s4x'])} {f(t['s4far'])}   {f(t.get('bias_s4x'))}")
print("sensor distance median km", round(out["sensor_km_median"], 1), "| gain in", round(out["gain_in"], 2), "|", out["verdict"])
