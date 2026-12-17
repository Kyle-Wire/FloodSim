# Independent scorer for FloodSim/EXP-2026-136 (fresh code; rule from EXP-2026-124 items 2-4).
import json, math, csv, statistics, sys
D = sys.argv[1]
rt = json.load(open(f"{D}/rt1.json")); lv = json.load(open(f"{D}/levels.json"))
CFS = 0.3048**3
q2 = rt["q2Cfs"] * CFS; half = q2 / 2
datum = rt["datum"]
steps = sorted((s["q"], s["z"]) for s in lv["levels"])
assert len(steps) == 2 and all(s["steady"] for s in lv["levels"])
(qa, za), (qb, zb) = steps
def model_z(q):
    if q < qa or q > qb: return None
    t = (math.log(q) - math.log(qa)) / (math.log(qb) - math.log(qa))
    return za + t * (zb - za)
rows = []; es = []
ms = sorted((m for m in rt["measurements"] if m["q"] >= half), key=lambda m: m["q"])
for m in ms:
    obs = datum + m["gh"]; z = model_z(m["q"])
    if z is None:
        why = f"q {m['q']:.4f} outside model step flows [{qa:.4f}, {qb:.4f}] (no extrapolation)"
        rows.append([m["time"], f"{m['q']:.4f}", f"{m['gh']:.4f}", f"{obs:.4f}", "", "", "no", why, m["how"], m["rated"]])
    else:
        e = z - obs; es.append(e)
        rows.append([m["time"], f"{m['q']:.4f}", f"{m['gh']:.4f}", f"{obs:.4f}", f"{z:.4f}", f"{e:.4f}", "yes", "q inside model step flows", m["how"], m["rated"]])
with open("/tmp/verify136/residuals.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["time","q_m3s","gh_m","observed_level_m_navd88","model_level_m_navd88","e_m","readable","why","method","rated"]); w.writerows(rows)
med = statistics.median(es) if es else None
n = len(es)
if n < 3: verdict = "NO VERDICT (<3 readable)"
elif -0.359 <= med <= 2.134: verdict = "PASS"
else: verdict = "FAIL"
in50 = med is not None and 0.24 <= med <= 1.22
json.dump({
 "experiment": "FloodSim/EXP-2026-136", "site": "01410784",
 "residual": "e = model level - observed level (model minus observed); positive = model high",
 "unit": "m", "vertical_datum": "NAVD88 (model z per gauge_cells.json; observed = rt1 datum + gh)",
 "group": "site 01410784", "bucket": "DEV",
 "inputs_from_measurement": {
   "q": "yes: USGS direct field discharge (rt1 measurements[].q), converted cfs->m3/s",
   "gh": "yes: USGS gauge height at the measurement, ft->m",
   "datum": "gauge datum from USGS site record (34.174176 m, +/-0.01524 m)",
   "observed_level": "yes: datum + gh",
   "model_step_flows": "partly: step inflows 3.511 and 14.611 m3/s were chosen equal to two of these measured q values (min and max >= Q2/2)",
   "model_level": "no: model output (levels.json z), linear in ln q between the two steady steps"},
 "q2_m3s": q2, "q2_half_m3s": half, "model_steps": steps,
 "n_ge_half_q2": len(ms), "n_readable": n, "median_e_m": med, "verdict": verdict,
 "band80": [-0.359, 2.134], "band50": [0.24, 1.22], "median_in_band50": in50,
 "scorer": "/tmp/verify136/score136.py (fresh code, independent of repo scorers)"
}, open("/tmp/verify136/residuals.meta.json", "w"), indent=1)
print(f"Q2={q2:.4f} half={half:.4f} steps={steps}")
for r in rows: print(r)
print("n>=Q2/2", len(ms), "readable", n, "median", med, verdict, "band50", in50)
