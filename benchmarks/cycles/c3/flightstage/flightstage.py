"""EXP-2026-101 (T1, CPU, DEV only): where does the 1 m DEM's channel low sit against the flight-day water surface?
D = z_L - flight-day stage. Inputs: ../../c2/bedproxy/rows.csv (23 DEV gauges, NWM flight-day flow, lidar date),
../../c2/bedproxy/estcheck.json (lidarLow), ../../../rating/rt2/results/<id>.rt1.json (USGS field measurements, datum)."""
import csv, json, math, datetime as dt, pathlib
H = pathlib.Path(__file__).resolve().parent; C2 = H.parents[1] / "c2"; RT = H.parents[2] / "rating/rt2/results"
rows = list(csv.DictReader(open(C2 / "bedproxy/rows.csv")))
est = {s["site"]: s for s in json.load(open(C2 / "bedproxy/estcheck.json"))["sites"]}
def fit(pts):
    n = len(pts); mx = sum(x for x, _ in pts) / n; my = sum(y for _, y in pts) / n
    sxx = sum((x - mx) ** 2 for x, _ in pts); b = sum((x - mx) * (y - my) for x, y in pts) / sxx; a = my - b * mx
    rmse = math.sqrt(sum((y - a - b * x) ** 2 for x, y in pts) / max(n - 2, 1)); return a, b, rmse
out = []
for r in rows:
    sid = next((k for k in est if k.lstrip("0") == r["site"].lstrip("0")), None)
    f = RT / f"{sid}.rt1.json"
    if sid is None or not f.exists(): out.append(dict(site=r["site"], state=r["state"], note="no rt1")); continue
    j = json.load(open(f)); datum = j["datum"]; zL = est[sid]["lidarLow"]
    ms = [m for m in j["measurements"] if m.get("q") and m["q"] > 0 and m.get("gh") is not None]
    qf = float(r["q_flight_nwm"]) if r["q_flight_nwm"] not in ("", "nan") else None
    rec = dict(site=sid, state=r["state"], zL=zL, deficit=float(r["surveyed_deficit_m"]), survey=r["survey_how"],
               err_rt3a=float(r["error_rt3a_m"]), lidar_date=r["lidar_date"], date_how=r["lidar_date_how"], q_flight=qf, n_meas=len(ms))
    if ms:
        qs = sorted(m["q"] for m in ms); qmed = qs[len(qs) // 2]
        low = [(math.log(m["q"]), m["gh"] + datum) for m in ms if m["q"] <= qmed * 1.5] or [(math.log(m["q"]), m["gh"] + datum) for m in ms]
        rec["low_stage_min"] = round(min(y for _, y in low), 3)
        if len(low) >= 4 and len({round(x, 3) for x, _ in low}) > 2:
            a, b, rmse = fit(low); rec.update(fit_b=round(b, 3), fit_rmse=round(rmse, 3), fit_qrange=[round(min(math.exp(x) for x, _ in low), 3), round(max(math.exp(x) for x, _ in low), 3)])
            if qf and qf > 0:
                st = a + b * math.log(qf); unc = rmse + abs(b) * math.log(2)
                rec.update(stage_fit=round(st, 3), D_fit=round(zL - st, 3), unc=round(unc, 3), extrap=qf < rec["fit_qrange"][0] or qf > rec["fit_qrange"][1])
        # no-fit form: measurements within +-60 days of the flight at flow within x1.5
        try: d0 = dt.date.fromisoformat(r["lidar_date"][:10]) if r["lidar_date_how"].startswith("flight day") else None
        except ValueError: d0 = None
        if d0 and qf and qf > 0:
            near = [m for m in ms if abs((dt.date.fromisoformat(m["time"][:10]) - d0).days) <= 60 and qf / 1.5 <= m["q"] <= qf * 1.5]
            if near: st2 = sorted(m["gh"] + datum for m in near)[len(near) // 2]; rec.update(stage_near=round(st2, 3), D_near=round(zL - st2, 3), n_near=len(near))
    out.append(rec)
json.dump(out, open(H / "flightstage.json", "w"), indent=1)
for o in out: print({k: o.get(k) for k in ("site", "state", "survey", "deficit", "err_rt3a", "date_how", "q_flight", "fit_rmse", "D_fit", "unc", "extrap", "D_near", "n_near", "note")})

# Second fit form (added after the first print, reported beside the proposed one): local fit on measurements within x3 of
# the flight-day flow, so the stage is read inside the measured range instead of extrapolated from the low-flow half.
for o in out:
    if not o.get("q_flight") or o.get("note"): continue
    j = json.load(open(RT / f"{o['site']}.rt1.json")); datum = j["datum"]; qf = o["q_flight"]
    loc = [(math.log(m["q"]), m["gh"] + datum) for m in j["measurements"] if m.get("q") and m.get("gh") is not None and qf / 3 <= m["q"] <= qf * 3]
    if len(loc) >= 4 and len({round(x, 3) for x, _ in loc}) > 2:
        a, b, rmse = fit(loc); st = a + b * math.log(qf); o.update(n_loc=len(loc), stage_loc=round(st, 3), D_loc=round(o["zL"] - st, 3), unc_loc=round(rmse + abs(b) * math.log(2), 3))
def rank(v): s = sorted(range(len(v)), key=lambda i: v[i]); r = [0] * len(v); [r.__setitem__(i, k) for k, i in enumerate(s)]; return r
def spear(x, y): rx, ry = rank(x), rank(y); n = len(x); return 1 - 6 * sum((a - b) ** 2 for a, b in zip(rx, ry)) / (n * (n * n - 1))
summ = {}
for key in ("D_fit", "D_loc"):
    ok = [o for o in out if o.get(key) is not None]
    summ[key] = dict(n=len(ok), rho_deficit=round(spear([o[key] for o in ok], [o["deficit"] for o in ok]), 2),
                     rho_err=round(spear([o[key] for o in ok], [o["err_rt3a"] for o in ok]), 2),
                     resolved=sum(abs(o[key]) > o.get("unc" if key == "D_fit" else "unc_loc", 9) for o in ok),
                     near0=sum(abs(o[key]) <= 0.15 for o in ok))
json.dump(dict(sites=out, summary=summ), open(H / "flightstage.json", "w"), indent=1)
print(json.dumps(summ))
for o in out:
    if o.get("q_flight"): print(o["state"][:12].ljust(12), o["site"].ljust(11), "def", o["deficit"], "err", o["err_rt3a"], "D_fit", o.get("D_fit"), "D_loc", o.get("D_loc"), "n_loc", o.get("n_loc"), "unc_loc", o.get("unc_loc"))
