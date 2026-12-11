"""EXP-2026-102 (T1, CPU, DEV only): gauge-free flight-day depth vs (flight-day stage - surveyed bed) at the 16 EXP-101 gauges."""
import json, math, csv, pathlib
H = pathlib.Path(__file__).resolve().parent; C = H.parents[0]
fs = json.load(open(C / "flightstage/flightstage.json"))["sites"]
tri = {s["id"]: s for s in json.load(open(C.parent / "c2/triage/c2-sites.json"))}
rows = {r["site"].lstrip("0"): r for r in csv.DictReader(open(C.parent / "c2/bedproxy/rows.csv"))}
def rank(v): s = sorted(range(len(v)), key=lambda i: v[i]); r = [0] * len(v); [r.__setitem__(i, k) for k, i in enumerate(s)]; return r
def spear(x, y): rx, ry = rank(x), rank(y); n = len(x); return 1 - 6 * sum((a - b) ** 2 for a, b in zip(rx, ry)) / (n * (n * n - 1))
def loo(x, y):
    e = []
    for i in range(len(y)):
        xs = [x[j] for j in range(len(y)) if j != i] if x else None; ys = [y[j] for j in range(len(y)) if j != i]
        if x is None: e.append(y[i] - sum(ys) / len(ys)); continue
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys); b = sum((a - mx) * (c - my) for a, c in zip(xs, ys)) / sum((a - mx) ** 2 for a in xs)
        e.append(y[i] - (my + b * (x[i] - mx)))
    return math.sqrt(sum(v * v for v in e) / len(e))
out = []
for o in fs:
    D = o.get("D_loc", o.get("D_fit"))
    if D is None: continue
    t = tri[o["site"]]; r = rows[o["site"].lstrip("0")]; qf = o["q_flight"]; q2 = t["q2"]
    pts = sorted([(math.log(0.05), t["D3_05"]), (math.log(0.10), t["D3_10"]), (math.log(0.20), t["D3_20"]), (math.log(t["qMean"] / q2), t["D3_qmean"])])
    x = math.log(qf / q2)
    if x <= pts[0][0]: d3 = pts[0][1] + (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) * (x - pts[0][0])
    elif x >= pts[-1][0]: d3 = pts[-1][1] + (pts[-1][1] - pts[-2][1]) / (pts[-1][0] - pts[-2][0]) * (x - pts[-1][0])
    else: d3 = next(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(pts, pts[1:]) if a[0] <= x <= b[0])
    S = max(t["slope"], 2e-4); man = 1.45 * (0.04 * qf / (t["W3_10"] * math.sqrt(S))) ** 0.6
    out.append(dict(site=o["site"], state=o["state"], depth=round(o["deficit"] - D, 3), D=D, bed3=round(1.45 * max(d3, 0.05), 3), manning=round(man, 3),
                    slope=t["slope"], ws_slope=float(r["lidar_ws_slope"]), qratio=round(qf / q2, 3)))
y = [o["depth"] for o in out]; R = dict(n=len(out), loo_mean=round(loo(None, y), 3), mean_depth=round(sum(y) / len(y), 3))
for k in ("bed3", "manning"):
    x = [o[k] for o in out]; R[k] = dict(rho=round(spear(x, y), 2), loo=round(loo(x, y), 3), bias=round(sum(a - b for a, b in zip(x, y)) / len(y), 3),
        passes=None)
    R[k]["passes"] = R[k]["rho"] >= 0.5 and R[k]["loo"] <= 0.8 * R["loo_mean"] and abs(R[k]["bias"]) < 0.3
R["side_D_vs_reach_slope"] = round(spear([o["D"] for o in out], [o["slope"] for o in out]), 2)
R["side_D_vs_lidar_ws_slope"] = round(spear([o["D"] for o in out], [o["ws_slope"] for o in out]), 2)
json.dump(dict(sites=out, summary=R), open(H / "flightdepth.json", "w"), indent=1)
for o in out: print(o["state"][:12].ljust(12), "depth", o["depth"], "bed3", o["bed3"], "manning", o["manning"], "q/q2", o["qratio"], "D", o["D"], "slope", round(o["slope"], 4))
print(json.dumps(R, indent=1))
