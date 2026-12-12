"""EXP-2026-112 (T0/T1, CPU on THE-COW, DEV): USGS annual peaks (observed peak stage) at the 23 RT-3 DEV gauges.
Reads only the public USGS Water Data OGC API `peaks` collection (00060 peak discharge, 00065 peak gage height), water years
2010 on. Writes peaks.json (all peak rows per gauge, raw properties kept) and summary.json (counts per EXP-112 line 4).
Optional USGS_API_KEY env var is sent as a header. Run: py -3 peaks.py   (no arguments)."""
import json, os, pathlib, time, urllib.request, urllib.parse, glob
H = pathlib.Path(__file__).resolve().parent; R = H.parents[2] / "rating/rt3/results"
API = "https://api.waterdata.usgs.gov/ogcapi/v0/collections/peaks/items"
FT = 0.3048; CFS = 0.0283168


def get(params):
    url = API + "?" + urllib.parse.urlencode(params); hdr = {"User-Agent": "floodsim-benchmark"}
    if os.environ.get("USGS_API_KEY"): hdr["X-Api-Key"] = os.environ["USGS_API_KEY"]
    feats = []
    while url:
        for k in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=60) as r: d = json.load(r); break
            except Exception as e:
                if k == 4: raise
                time.sleep(5 * (k + 1))
        feats += d.get("features", [])
        url = next((l["href"] for l in d.get("links", []) if l.get("rel") == "next"), None)
    return [f["properties"] for f in feats]


out, summ = {}, {}
for f in sorted(glob.glob(str(R / "*.rt1.json"))):
    r = json.load(open(f)); d = json.load(open(f.replace(".rt1", ""))); sid = r["site"]["id"]
    q2 = d.get("q2"); datum = r["datum"]; mloc = f"USGS-{sid}"
    rows = {}
    for pc in ("00060", "00065"):
        for p in get({"monitoring_location_id": mloc, "parameter_code": pc, "limit": 1000, "f": "json"}):
            wy = int(p.get("water_year") or 0)
            if wy < 2010: continue
            k = p.get("time") or str(wy); rows.setdefault(k, {"water_year": wy, "time": p.get("time")})
            rows[k]["q" if pc == "00060" else "gh"] = p.get("value"); rows[k]["props_" + pc] = p
    peaks = []
    for k, v in sorted(rows.items()):
        q = float(v["q"]) * CFS if v.get("q") not in (None, "") else None
        gh = float(v["gh"]) * FT if v.get("gh") not in (None, "") else None
        peaks.append(dict(time=v["time"], water_year=v["water_year"], q_m3s=q, gh_m=gh, stage_navd88=None if gh is None else round(gh + datum, 3),
                          q_over_q2=None if (q is None or not q2) else round(q / q2, 2),
                          qual_00060=v.get("props_00060", {}).get("peak_discharge_code") or v.get("props_00060", {}).get("qualifier"),
                          qual_00065=v.get("props_00065", {}).get("peak_gage_height_code") or v.get("props_00065", {}).get("qualifier"),
                          props=[v.get("props_00060"), v.get("props_00065")]))
    out[sid] = dict(name=r.get("name"), q2=q2, top_step=r["steps"][0][0], datum=datum, peaks=peaks)
    usable = [p for p in peaks if p["gh_m"] is not None and p["q_over_q2"] is not None and p["q_over_q2"] >= 2]
    summ[sid] = dict(n_peaks=len(peaks), n_with_stage=sum(p["gh_m"] is not None for p in peaks), n_ge2Q2_with_stage=len(usable),
                     max_q_over_q2=max((p["q_over_q2"] or 0) for p in peaks) if peaks else None)
    print(sid, summ[sid], flush=True)
n_ok = sum(s["n_ge2Q2_with_stage"] >= 1 for s in summ.values())
json.dump(out, open(H / "peaks.json", "w"), indent=1)
json.dump(dict(per_gauge=summ, gauges_with_ge2Q2_stage=n_ok, line="go if >= 8 of 23", go=n_ok >= 8), open(H / "summary.json", "w"), indent=1)
print("gauges with >= 1 peak >= 2 x Q2 with observed stage:", n_ok, "-> GO" if n_ok >= 8 else "-> STOP")
