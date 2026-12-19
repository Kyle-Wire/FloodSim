"""EXP-2026-144 A3/A4: independent verifier, Red Clay Creek near Stanton DE, USGS 01480015 (TEST, one sanctioned read).

Fresh code by the independent verifier (19 Dec 2026). Imports and runs no FloodSim code. Reads data files only, from the
run folder given as argv[1] (benchmarks/cycles/c8/exp144/01480015/scored-held/):
  rt1.json          steps, datum, q2Cfs, direct measurements, peakref.peaks (the clean annual peaks, 0.5-2 x Q2)
  gauge_cells.json  wse per reading at the gauge cells (the model level)
  lines.json        cumulative net volume through the gauge and outlet sections
  levels.json       the app's own step table (compared with, never used for the score)
  summary.json      inflows (White Clay series), solver flags, books
Definitions re-implemented from their text: src/steady.js stepWindows (ramp 10 min, t1 = cumulative hold end),
benchmarks/rating/rt2/score.mjs Rev 8 (50 m median, last 10 min window, >= 5 readings, range <= 1 mm, gauge flow
last 5 min within 1 % of the 5 min before, step flow = gauge flow last 10 min, no level rise as flow falls), and
c8/exp144/01467048/verify/VERIFY.md (points, ln-q interpolation, no extrapolation).
A4 (Kyle 16:23:20Z): the outlet-section share rule is NOT used to drop steps; gaugeShare (gauge flow / Red Clay inflow)
must be within 5 %. Band80/band50 from EXP-2026-124 item 4 (as score139.py and the Pennypack verifier). >= 3 readable.
e = model - observed (m); positive = model high.
"""
import csv, json, math, os, statistics, sys

RUN = sys.argv[1]
OUT = os.path.dirname(os.path.abspath(__file__))
CFS = 0.028316846592
BAND80 = (-0.359, 2.134)
BAND50 = (0.24, 1.22)
MIN_READABLE = 3
RAMP_MIN = 10


def load(n):
    with open(os.path.join(RUN, n)) as f:
        return json.load(f)


def med(a):
    return statistics.median(a) if a else float("nan")


rt1 = load("rt1.json")
gc = load("gauge_cells.json")["gauges"][0]
lines = load("lines.json")
summ = load("summary.json")

# ---- step windows (stepWindows) ----
win, t = [], 0.0
for i, (q, m) in enumerate(rt1["steps"]):
    ramp = min(RAMP_MIN, m / 2) * 60 if i else 0
    win.append({"q": q, "t0": t + ramp, "t1": t + m * 60})
    t += m * 60

# ---- gauge level series ----
t0 = gc["t"][0]
assert t0 == 946684800000, t0
near = [k for k, c in enumerate(gc["cells"]) if c["distM"] <= 50]
series = []
for tt, row in zip(gc["t"], gc["wse"]):
    v = [row[k] for k in near if row is not None and k < len(row) and row[k] is not None]
    series.append(((tt - t0) / 1000.0, med(v), len(v)))


def line(name):
    L = [l for l in lines if name in l["name"].lower()]
    assert len(L) == 1, name
    return L[0]["series"]


def flow(ser, a, b):
    def at(x):
        p = ser[0]
        for s in ser:
            if s[0] > x:
                break
            p = s
        return p
    pa, pb = at(a), at(b)
    return abs((pb[1] - pa[1]) / (pb[0] - pa[0])) if pb[0] > pa[0] else float("nan")


gs, os_ = line("gauge"), line("outlet")

# White Clay inflow at each step end (summary inflow[1])
wc = [x for x in summ["inflow"] if "White Clay" in x["name"]]
assert len(wc) == 1


def inflow_at(ser, tt):
    p = ser[0][1]
    for s in ser:
        if s[0] > tt:
            break
        p = s[1]
    return p


steps = []
for i, w in enumerate(win):
    t1 = w["t1"]
    hold = [s for s in series if t1 - 601 < s[0] <= t1 + 1]
    zs = [s[1] for s in hold]
    ok = len(zs) >= 5 and all(math.isfinite(z) for z in zs)
    drift = (max(zs) - min(zs)) if ok else float("nan")
    steady_level = ok and round(drift * 1e6) / 1e3 <= 1
    q1, q2_ = flow(gs, t1 - 600, t1 - 300), flow(gs, t1 - 300, t1)
    steady_flow = q1 > 0 and abs(q2_ / q1 - 1) <= 0.01
    qg, qo = flow(gs, t1 - 600, t1), flow(os_, t1 - 600, t1)
    qwc = inflow_at(wc[0]["series"], t1 - 1)
    steps.append({"step": i + 1, "qIn": w["q"], "t1": t1, "qGauge": qg, "qOutlet": qo, "qWhiteClay": qwc,
                  "gaugeShare": qg / w["q"], "outletShareBoth": qo / (w["q"] + qwc), "z": hold[-1][1],
                  "zEndT": hold[-1][0], "nCells": hold[-1][2], "readings": len(zs), "driftMm": drift * 1000,
                  "steadyLevel": steady_level, "steadyFlow": steady_flow, "flowRatio5min": q2_ / q1,
                  "rising": True})
# no rise as flow falls
above = float("inf")
for s in sorted(steps, key=lambda s: -s["qGauge"]):
    if s["z"] > above + 0.001:
        s["rising"] = False
    else:
        above = s["z"]
for s in steps:
    s["steady"] = s["steadyLevel"] and s["steadyFlow"] and s["rising"]
    s["gaugeOk"] = abs(s["gaugeShare"] - 1) <= 0.05
    s["scored"] = s["steady"] and s["gaugeOk"]

pts = sorted((s["qGauge"], s["z"]) for s in steps if s["scored"])


def model_at(q):
    if len(pts) < 2 or not (pts[0][0] <= q <= pts[-1][0]):
        lo, hi = (pts[0][0], pts[-1][0]) if pts else (float("nan"),) * 2
        side = "below lowest" if q < lo else "above highest"
        return None, "q %.3f %s scored step gauge flow [%.3f, %.3f] (no extrapolation)" % (q, side, lo, hi)
    for (a, za), (b, zb) in zip(pts, pts[1:]):
        if a <= q <= b:
            f = math.log(q / a) / math.log(b / a)
            return za + f * (zb - za), "ln q between %.3f and %.3f" % (a, b)


datum = float(rt1["datum"])
q2 = rt1["q2Cfs"] * CFS
refs = []
for m in rt1["measurements"]:
    if m.get("q") is not None and m.get("gh") is not None and m["q"] >= q2 / 2:
        refs.append({"kind": "direct", "time": m["time"], "q": m["q"], "gh": m["gh"], "obs": m["gh"] + datum,
                     "rated": m.get("rated")})
for p in rt1["peakref"]["peaks"]:
    refs.append({"kind": "peak", "time": p["time"], "q": p["q"], "gh": p["stage"] - datum, "obs": p["stage"],
                 "rated": "rating-based"})
for r in refs:
    z, why = model_at(r["q"])
    r["model"], r["why"] = z, why
    r["e"] = None if z is None else z - r["obs"]
refs.sort(key=lambda r: (r["kind"] != "direct", r["q"]))

ep = [r["e"] for r in refs if r["kind"] == "peak" and r["e"] is not None]
ed = [r["e"] for r in refs if r["kind"] == "direct" and r["e"] is not None]
eall = ep + ed
mp = med(ep) if ep else None
res = {"n_peaks": sum(r["kind"] == "peak" for r in refs), "n_readable_peaks": len(ep),
       "n_direct": sum(r["kind"] == "direct" for r in refs), "n_readable_direct": len(ed),
       "median_e_peaks": mp, "median_e_all": med(eall) if eall else None,
       "min_e": min(ep) if ep else None, "max_e": max(ep) if ep else None,
       "median_e_direct": med(ed) if ed else None}
if len(ep) < MIN_READABLE:
    res["verdict"] = "not enough readable"
else:
    res["in_band80"] = BAND80[0] <= mp <= BAND80[1]
    res["in_band50"] = BAND50[0] <= mp <= BAND50[1]
    res["verdict"] = "INSIDE band80" if res["in_band80"] else "OUTSIDE band80"
# all-points median (peaks + direct) also checked against the bands
if eall:
    res["all_in_band80"] = BAND80[0] <= res["median_e_all"] <= BAND80[1]
    res["all_in_band50"] = BAND50[0] <= res["median_e_all"] <= BAND50[1]

# sensitivity: step flow = planned inflow
pts_in = sorted((s["qIn"], s["z"]) for s in steps if s["scored"])
sens = []
for r in refs:
    if pts_in[0][0] <= r["q"] <= pts_in[-1][0] and r["kind"] == "peak":
        for (a, za), (b, zb) in zip(pts_in, pts_in[1:]):
            if a <= r["q"] <= b:
                sens.append(za + math.log(r["q"] / a) / math.log(b / a) * (zb - za) - r["obs"])
                break
res["sens_qIn_n"], res["sens_qIn_median"] = len(sens), (med(sens) if sens else None)

# app's own levels.json, for comparison only
lv = load("levels.json")
app = [{"q": l.get("q"), "qIn": l.get("qIn"), "z": l.get("z"), "steady": l.get("steady")} for l in lv["levels"]]

books = summ["books"]
gap = books["initial"] + books["inflow"] + books["rain"] - books["outflow"] - books["infil"] - books["stored"]

with open(os.path.join(OUT, "residuals.csv"), "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["site", "kind", "time", "q", "gh_m", "observed_m", "model_m", "e_m", "readable", "why"])
    for r in refs:
        w.writerow(["01480015", r["kind"], r["time"], "%.4f" % r["q"], "%.4f" % r["gh"], "%.4f" % r["obs"],
                    "" if r["model"] is None else "%.4f" % r["model"], "" if r["e"] is None else "%.4f" % r["e"],
                    "true" if r["e"] is not None else "false", r["why"]])

meta = {
    "schema": "physlib-residual-table/1", "engine": "FloodSim", "commit": summ.get("commit"),
    "run": "2026-12-19_003752", "run_id": "FLOOD-PHL-20261219-0007",
    "project": summ.get("project"), "experiment": "FloodSim/EXP-2026-144", "item": "6(c) Red Clay blind run (A3, scored under A4)",
    "bucket": "TEST", "y": "e_m", "y_def": "model minus observed water level; positive = model high",
    "unit": "m", "vertical_datum": "NAVD88 (model wse per gauge_cells.json; observed = rt1 datum %.5f m + gh; peaks: peakref stage, NAVD88)" % datum,
    "obs": "observed_m", "pred": "model_m", "groups": "site", "order": "time",
    "inputs": {
        "q": {"unit": "m3/s", "meaning": "flow of the point: direct = USGS field measurement (q >= Q2/2); peak = USGS annual peak flow, rating-based", "uses_obs": True, "cap": None},
        "gh_m": {"unit": "m", "meaning": "gage height (peaks: stage - datum)", "uses_obs": True, "cap": None},
        "observed_m": {"unit": "m", "meaning": "measured level NAVD88", "uses_obs": True, "cap": None},
        "model_m": {"unit": "m", "meaning": "model level at q: median wet gauge cell within 50 m, linear in ln q between scored steps at their gauge flows; step flows were planned from the USGS peaks", "uses_obs": True, "cap": None},
    },
    "q2_m3s": q2, "model_steps_gauge_flow_level": pts, "steps": steps, "result": res,
    "band80": BAND80, "band50": BAND50, "min_readable": MIN_READABLE,
    "scorer": "/tmp/verify144r/out/verify144r.py (fresh code, independent of repo scorers)",
    "notes": "One group only (site 01480015): no between-unit test is possible from this table. TEST bucket: Red Clay's gauge is spent by this read. Written by the independent verifier, 19 Dec 2026.",
}
with open(os.path.join(OUT, "residuals.meta.json"), "w") as f:
    json.dump(meta, f, indent=1)
with open(os.path.join(OUT, "out.json"), "w") as f:
    json.dump({"steps": steps, "refs": refs, "res": res, "app_levels": app, "books_gap_m3": gap,
               "books_gap_share": gap / books["inflow"], "near_cells": len(near), "windows": win,
               "solver": summ.get("solver"), "boundary": summ.get("boundary")}, f, indent=1)

print("cells<=50m", len(near), "windows", [(w["q"], w["t0"], w["t1"]) for w in win])
for s in steps:
    print("step %d qIn %.3f qWC %.3f qGauge %.3f gShare %.4f qOut %.3f outBoth %.4f z %.3f n%d rd %d drift %.1fmm fr %.4f stL %s stF %s rise %s scored %s"
          % (s["step"], s["qIn"], s["qWhiteClay"], s["qGauge"], s["gaugeShare"], s["qOutlet"], s["outletShareBoth"], s["z"],
             s["nCells"], s["readings"], s["driftMm"], s["flowRatio5min"], s["steadyLevel"], s["steadyFlow"], s["rising"], s["scored"]))
print("app levels.json", app)
print("books gap m3 %.1f share %.3g" % (gap, gap / books["inflow"]))
for r in refs:
    print("%-6s %-25s q %8.3f obs %.3f model %s e %s  %s" % (r["kind"], r["time"], r["q"], r["obs"],
          "%.3f" % r["model"] if r["model"] is not None else "-", "%+.3f" % r["e"] if r["e"] is not None else "-", r["why"]))
print(json.dumps(res, indent=1))
