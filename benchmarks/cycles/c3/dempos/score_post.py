"""EXP-2026-103 scoring (river thread). Pass-line items, then a diagnostic using gauge data (not gauge-free):
flight-day depth with the USGS flow, and Manning depth at the USGS vs the NWM flight-day flow."""
import json, math, pathlib
H = pathlib.Path(__file__).resolve().parent; C = H.parent
S = {s["site"]: s for s in json.load(open(H / "dempos.json"))["sites"]}
fd = {s["site"]: s for s in json.load(open(C / "flightdepth/flightdepth.json"))["sites"]}
fs = {s["site"]: s for s in json.load(open(C / "flightstage/flightstage.json"))["sites"]}
tri = {s["id"]: s for s in json.load(open(C.parent / "c2/triage/c2-sites.json"))}
def ab(st): return st[:2].upper() if st else "?"
def rank(v): s = sorted(range(len(v)), key=lambda i: v[i]); r = [0] * len(v); [r.__setitem__(i, k) for k, i in enumerate(s)]; return r
def spear(x, y): rx, ry = rank(x), rank(y); n = len(x); return 1 - 6 * sum((a - b) ** 2 for a, b in zip(rx, ry)) / (n * (n * n - 1))
out = {}
r1 = {k: S[k]["D_usgs"] for k in ("10265150", "06402430", "05382325", "10140700")}
out["R1_four"] = r1; out["R1_under_0.30"] = sum(abs(v) < 0.30 for v in r1.values() if v is not None)
det = {k: (S[k]["diff_median_m"], S[k]["diff_min_m"]) for k in S if S[k].get("diff_median_m") is not None}
out["detector_NY_VA"] = {k: det.get(k) for k in ("04276842", "01672500")}
others = [k for k in det if k not in ("04276842", "01672500")]
out["detector_quiet_others"] = f"{sum(abs(det[k][0]) <= 0.15 for k in others)} of {len(others)}"
rows = []
for k, s in S.items():
    if s.get("D_usgs") is None or not s.get("q_usgs") or k not in fs or k not in tri: continue
    t = tri[k]; dep = fs[k]["deficit"] - s["D_usgs"]; Sl = max(t["slope"], 2e-4)
    man = lambda q: 1.45 * (0.04 * q / (t["W3_10"] * math.sqrt(Sl))) ** 0.6
    rows.append(dict(site=k, depth_usgs=round(dep, 2), man_usgs=round(man(s["q_usgs"]), 2), man_nwm=round(man(s["q_nwm"]), 2) if s.get("q_nwm") else None, window="window" in (s.get("r1_kind") or "")))
out["diag_n"] = len(rows)
ok = [r for r in rows if r["man_nwm"]]
out["diag_rho_depth_man_usgs"] = round(spear([r["man_usgs"] for r in rows], [r["depth_usgs"] for r in rows]), 2)
out["diag_rho_depth_man_nwm"] = round(spear([r["man_nwm"] for r in ok], [r["depth_usgs"] for r in ok]), 2)
out["diag_depth_usgs_min_max"] = [min(r["depth_usgs"] for r in rows), max(r["depth_usgs"] for r in rows)]
out["rows"] = rows
json.dump(out, open(H / "score.json", "w"), indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "rows"}, indent=1))
for r in rows: print(r)
