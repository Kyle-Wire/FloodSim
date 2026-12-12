"""EXP-2026-104 (T1, CPU, DEV): bed error = deficit - carve depth for four carve rules at the 16 NWM-flow gauges."""
import json, pathlib, statistics as st
H = pathlib.Path(__file__).resolve().parent
fd = json.load(open(H.parent / "flightdepth/flightdepth.json"))["sites"]
fs = {s["site"]: s for s in json.load(open(H.parent / "flightstage/flightstage.json"))["sites"]}
rules = {"none": lambda o: 0.0, "const0.9": lambda o: 0.9, "bed3": lambda o: o["bed3"], "manning": lambda o: o["manning"]}
R = {}
for sub, keep in (("all16", lambda o: True), ("measured_max", lambda o: fs[o["site"]]["survey"].startswith("max"))):
    S = [o for o in fd if keep(o)]; base = {o["site"]: abs(fs[o["site"]]["deficit"]) for o in S}; R[sub] = {"n": len(S)}
    for name, f in rules.items():
        err = {o["site"]: fs[o["site"]]["deficit"] - f(o) for o in S}
        grow = {k: abs(v) - base[k] for k, v in err.items()}
        worst = max(grow, key=grow.get)
        R[sub][name] = dict(median_abs=round(st.median(abs(v) for v in err.values()), 3), worst_growth=round(grow[worst], 3),
                            worst_site=fs[worst]["state"], n_grow_over_0_30=sum(g > 0.30 for g in grow.values()),
                            per_site={fs[k]["state"][:12] + " " + k[-4:]: round(v, 2) for k, v in err.items()})
    m = R[sub]["manning"]; R[sub]["manning_pass"] = (m["median_abs"] <= 0.7 * R[sub]["none"]["median_abs"] and m["worst_growth"] <= 0.30
                                                     and m["median_abs"] < R[sub]["const0.9"]["median_abs"])
json.dump(R, open(H / "carve.json", "w"), indent=1)
for sub in R:
    print(sub, "n", R[sub]["n"], "manning pass:", R[sub]["manning_pass"])
    for name in rules: r = R[sub][name]; print("  ", name.ljust(9), "median", r["median_abs"], "worst growth", r["worst_growth"], r["worst_site"], "n>0.30", r["n_grow_over_0_30"])
print(R["all16"]["manning"]["per_site"])
