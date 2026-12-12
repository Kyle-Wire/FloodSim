"""EXP-2026-106 (T1, cloud CPU, DEV): refit the flight-day stage on measurements within +-3 years of the flight."""
import json, math, datetime as dt, pathlib
H = pathlib.Path(__file__).resolve().parent; RT = H.parents[2] / "rating/rt2/results"
S = {s["site"]: s for s in json.load(open(H.parent / "dempos/dempos.json"))["sites"]}
SIX = {"10265150", "06402430", "09143000", "05382325", "10140700", "01115276"}
def fit(p):
    n = len(p); mx = sum(x for x, _ in p) / n; my = sum(y for _, y in p) / n; sxx = sum((x - mx) ** 2 for x, _ in p)
    if sxx == 0: return my, 0.0
    b = sum((x - mx) * (y - my) for x, y in p) / sxx; return my - b * mx, b
def day(s):
    ds = s.get("r1_dates") or []
    if isinstance(ds, list) and ds: ds = sorted(ds); return dt.date.fromisoformat(str(ds[len(ds) // 2])[:10])
    return dt.date.fromisoformat(str(s["lidar_date"])[:10])
out = []
for k, s in S.items():
    if s.get("D_usgs") is None or not s.get("q_usgs"): continue
    j = json.load(open(RT / f"{k}.rt1.json")); datum = j["datum"]; q0 = s["q_usgs"]; d0 = day(s)
    ms = [m for m in j["measurements"] if m.get("q") and m["q"] > 0 and m.get("gh") is not None]
    near = [m for m in ms if abs((dt.date.fromisoformat(m["time"][:10]) - d0).days) <= 3 * 365]
    loc = [m for m in near if q0 / 3 <= m["q"] <= q0 * 3]
    how = "x3 within 3 yr"
    if len(loc) < 4:
        loc = sorted(ms, key=lambda m: abs((dt.date.fromisoformat(m["time"][:10]) - d0).days))[:4]; how = "nearest 4 in time"
    a, b = fit([(math.log(m["q"]), m["gh"] + datum) for m in loc]); st = a + b * math.log(q0)
    D2 = s["lidarLow"] - st
    out.append(dict(site=k, state=s["state"], six=k in SIX, D_usgs=s["D_usgs"], D_epoch=round(D2, 3), toward0=round(abs(s["D_usgs"]) - abs(D2), 3),
                    moved=round(abs(D2 - s["D_usgs"]), 3), n=len(loc), how=how, years=sorted({m["time"][:4] for m in loc})))
six = [o for o in out if o["six"]]; oth = [o for o in out if not o["six"]]
R = dict(six_toward0_ge_0_30=sum(o["toward0"] >= 0.30 for o in six), n_six=len(six),
         others_moved_lt_0_30=f"{sum(o['moved'] < 0.30 for o in oth)} of {len(oth)}")
R["pass"] = R["six_toward0_ge_0_30"] >= 3 and sum(o["moved"] < 0.30 for o in oth) >= 0.7 * len(oth)
json.dump(dict(summary=R, sites=out), open(H / "epoch.json", "w"), indent=1)
for o in out: print(("*" if o["six"] else " "), o["state"][:12].ljust(12), "D", o["D_usgs"], "->", o["D_epoch"], "n", o["n"], o["how"], o["years"][:1], o["years"][-1:])
print(R)
