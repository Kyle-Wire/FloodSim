"""EXP-2026-139 independent verifier score, one site: Manasquan River at Allenwood NJ, USGS 01408029.

Fresh code written by the independent verifier (18 Dec 2026). Reads only data files:
  ../peaks-139.json                 USGS annual peaks (reference kind "peak")
  ../01408029/scored/rt1.json       datum, q2Cfs, direct field measurements (reference kind "direct")
  ../01408029/scored/levels.json    steady model level z (m NAVD88) at the gauge per step flow
Rule: experiments/proposed/EXP-2026-139-peaks-route-blind-test.md items 3-4 and A1-A3.
e = model level - observed level (m); positive = model high.
Model level at q: piecewise linear in ln(q) between step flows; readable only inside [min step q, max step q].
Step flow = levels.json "q" (the flow measured at the gauge while z was read). With --step-field qIn the planned
inflow is used instead (sensitivity only).
"""
import csv, json, math, os, statistics, sys

SITE = "01408029"
CFS = 0.028316846592            # m3/s per ft3/s (exact: 0.3048^3)
BAND80 = (-0.359, 2.134)
BAND50 = (0.24, 1.22)
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(HERE)


def load(p):
    with open(p) as f:
        return json.load(f)


def model_curve(levels, field):
    if levels.get("steady") != "all steps steady":
        raise SystemExit("levels.json: not all steps steady: %r" % levels.get("steady"))
    pts = []
    for s in levels["levels"]:
        for k in ("steady", "steadyLevel", "steadyFlow"):
            if s.get(k) is not True:
                raise SystemExit("step q=%s not steady (%s)" % (s.get("q"), k))
        pts.append((float(s[field]), float(s["z"])))
    pts.sort()
    if len(pts) != 3:
        raise SystemExit("expected 3 steps, got %d" % len(pts))
    return pts


def model_at(pts, q):
    lo, hi = pts[0][0], pts[-1][0]
    if not (lo <= q <= hi):
        return None, "q %.3f outside step range [%.3f, %.3f]" % (q, lo, hi)
    for (q0, z0), (q1, z1) in zip(pts, pts[1:]):
        if q0 <= q <= q1:
            t = (math.log(q) - math.log(q0)) / (math.log(q1) - math.log(q0))
            return z0 + t * (z1 - z0), "ln(q) interp between %.3f and %.3f" % (q0, q1)
    return None, "no bracket"


def summ(es):
    if not es:
        return {"n": 0, "median_m": None, "min_m": None, "max_m": None}
    return {"n": len(es), "median_m": round(statistics.median(es), 4),
            "min_m": round(min(es), 4), "max_m": round(max(es), 4)}


def main():
    field = "q"
    if "--step-field" in sys.argv:
        field = sys.argv[sys.argv.index("--step-field") + 1]
    peaks = load(os.path.join(BASE, "peaks-139.json"))
    rt1 = load(os.path.join(BASE, SITE, "scored", "rt1.json"))
    levels = load(os.path.join(BASE, SITE, "scored", "levels.json"))
    pts = model_curve(levels, field)

    site = [s for s in peaks["sites"] if s["id"] == SITE]
    assert len(site) == 1
    rows = site[0]["peaks"]["rows"]
    q2 = rt1["q2Cfs"] * CFS
    assert site[0]["peaks"]["q2Cfs"] == rt1["q2Cfs"], "Q2 differs between files"
    datum = float(rt1["datum"])

    refs = []
    dropped_peaks = []
    for r in rows:
        ok = (r.get("qual_00060") is None and r.get("qual_00065") is None and r.get("q_cfs") is not None
              and r["q_cfs"] > 0 and r.get("gh_m") is not None and 0.5 <= r["q_over_q2"] <= 2)
        if not ok:
            dropped_peaks.append(r["time"])
            continue
        refs.append({"kind": "peak", "time": r["time"], "q_m3s": r["q_cfs"] * CFS,
                     "observed_m": float(r["stage_navd88"])})
    dropped_direct = 0
    for m in rt1["measurements"]:
        if m.get("q") is None or m.get("gh") is None or m["q"] < q2 / 2:
            dropped_direct += 1
            continue
        refs.append({"kind": "direct", "time": m["time"], "q_m3s": float(m["q"]),
                     "observed_m": datum + float(m["gh"])})

    for x in refs:
        z, why = model_at(pts, x["q_m3s"])
        x["model_m"] = z
        x["e_m"] = None if z is None else z - x["observed_m"]
        x["readable"] = z is not None
        x["why"] = why

    tag = "" if field == "q" else "-" + field
    with open(os.path.join(HERE, "residuals-%s%s.csv" % (SITE, tag)), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["kind", "time", "q_m3s", "observed_m", "model_m", "e_m", "readable", "why"])
        for x in refs:
            w.writerow([x["kind"], x["time"], "%.4f" % x["q_m3s"], "%.3f" % x["observed_m"],
                        "" if x["model_m"] is None else "%.4f" % x["model_m"],
                        "" if x["e_m"] is None else "%.4f" % x["e_m"],
                        "yes" if x["readable"] else "no", x["why"]])

    e_all = [x["e_m"] for x in refs if x["readable"]]
    e_pk = [x["e_m"] for x in refs if x["readable"] and x["kind"] == "peak"]
    e_dr = [x["e_m"] for x in refs if x["readable"] and x["kind"] == "direct"]
    s = summ(e_all)
    if s["n"] < 3:
        verdict = "NO SCORE"
    elif BAND80[0] <= s["median_m"] <= BAND80[1]:
        verdict = "INSIDE"
    else:
        verdict = "OUTSIDE"
    out = {
        "experiment": "FloodSim/EXP-2026-139", "site": SITE, "name": rt1.get("name"),
        "label": "TEST, nearby out-of-region gauges, annual-peak reference, short downstream box",
        "scorer": "independent verifier, fresh code (score139.py)",
        "run": levels.get("run"), "steady": levels.get("steady"),
        "step_flow_field": field,
        "steps": [{"q_m3s": q, "z_m": z} for q, z in pts],
        "q2_m3s": q2, "half_q2_m3s": q2 / 2, "datum_m": datum,
        "fields_used": {
            "peaks": "peaks-139.json sites[id=01408029].peaks.rows: qual_00060, qual_00065, q_cfs, gh_m, q_over_q2, stage_navd88, time",
            "direct": "rt1.json measurements[]: q (m3/s), gh (m, gauge datum), time; rt1.datum; rt1.q2Cfs",
            "model": "levels.json levels[]: %s, z, steady/steadyLevel/steadyFlow; top-level steady" % field,
            "not_used": "rt1.peakref (would double count the peaks)"},
        "counts": {"reference_points": len(refs), "peaks": sum(x["kind"] == "peak" for x in refs),
                   "direct": sum(x["kind"] == "direct" for x in refs), "readable": len(e_all),
                   "readable_peaks": len(e_pk), "readable_direct": len(e_dr),
                   "peak_rows_dropped": len(dropped_peaks), "direct_below_half_q2": dropped_direct},
        "all": s, "peaks": summ(e_pk), "direct": summ(e_dr),
        "band80_m": list(BAND80), "verdict": verdict,
        "band50_m": list(BAND50),
        "inside_band50": None if s["median_m"] is None else BAND50[0] <= s["median_m"] <= BAND50[1],
        "sign": "e = model minus observed; positive = model level above measured level",
    }
    with open(os.path.join(HERE, "score-%s%s.json" % (SITE, tag)), "w") as f:
        json.dump(out, f, indent=1)
    if not tag:
        meta = {
            "table": "residuals-%s.csv" % SITE, "experiment": "FloodSim/EXP-2026-139",
            "residual": "e_m",
            "sign": "model minus observed: positive means the model water level is higher than the measured level",
            "unit": "m", "datum": "NAVD88", "group": "site 01408029", "group_column": None,
            "bucket": "TEST",
            "from_measurement": {
                "observed_m": "measured: USGS annual peak stage (stage_navd88) or USGS field measurement gage height + gauge datum",
                "q_m3s": "peaks: USGS annual peak flow (from the station rating); direct: USGS field-measured discharge",
                "model_m": "model output; step flows planned from the USGS peaks (RT_PEAKREF), so the step range depends on measured flows",
                "q2": "USGS-derived Q2 (rt1.q2Cfs)"},
            "columns": {"kind": "peak or direct", "time": "event date/time", "q_m3s": "reference flow",
                        "observed_m": "measured level NAVD88", "model_m": "model level at q (ln-q interpolation)",
                        "e_m": "model - observed", "readable": "yes if q inside step range", "why": "reason"},
        }
        with open(os.path.join(HERE, "residuals-%s.meta.json" % SITE), "w") as f:
            json.dump(meta, f, indent=1)
    print(json.dumps({k: out[k] for k in ("step_flow_field", "steps", "counts", "all", "peaks", "direct", "verdict", "inside_band50")}, indent=1))


if __name__ == "__main__":
    main()
