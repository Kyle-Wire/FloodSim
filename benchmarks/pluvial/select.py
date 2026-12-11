"""Pick the street-ponding storms and DEV sites from FloodNet NYC by rule (no model output is read).
python benchmarks/pluvial/select.py <sensors.csv> <events.csv>  -> benchmarks/pluvial/sites.json + storms table on stdout

Data: NYC Open Data kb2e-tjy3 (sensor metadata) and aq7i-eu5q (flood events), downloaded 9 Dec 2026.
Rules (written before any depth was compared with a model; FASTLOOP.md):
 - only sensors FloodNet marks "Tidally Influenced = No";
 - a storm = a local (UTC-5) day on which >= 40 non-tidal sensors recorded a flood event and the median of their
   peak depths is >= 2 in (drops snow/noise days);
 - storms in date order alternate DEV, TEST, SEALED (first is DEV);
 - DEV sites: sensors active on both DEV storms; 10 picked with numpy seed 31: 5 that peaked >= 4 in on a DEV storm,
   3 that were wet but under 4 in on both, 2 that stayed dry on both. No two within 600 m (later picks are skipped).
"""
import csv, json, sys, collections, datetime as dt, math
import numpy as np

csv.field_size_limit(10**9)
S = {r["Sensor ID"]: r for r in csv.DictReader(open(sys.argv[1], encoding="utf-8"))}
E = list(csv.DictReader(open(sys.argv[2], encoding="utf-8")))
day = lambda s: (dt.datetime.strptime(s, "%m/%d/%Y %I:%M:%S %p") - dt.timedelta(hours=5)).date()
d8 = lambda s: dt.datetime.strptime(s, "%m/%d/%Y").date()
nt = {k for k, r in S.items() if r["Tidally Influenced"] == "No"}
peak = collections.defaultdict(dict)                       # date -> sensor -> peak inches
for e in E:
    if e["Sensor ID"] in nt:
        d = day(e["Flood Start Datetime (GMT)"]); v = float(e["Maximum Flood Depth (inches)"])
        peak[d][e["Sensor ID"]] = max(peak[d].get(e["Sensor ID"], 0.0), v)
active = lambda k, d: S[k]["Date Installed"] and d8(S[k]["Date Installed"]) <= d and (not S[k]["Date Removed"] or d8(S[k]["Date Removed"]) > d)
storms = sorted(d for d, m in peak.items() if len(m) >= 40 and float(np.median(list(m.values()))) >= 2.0)
role = {d: ("DEV", "TEST", "SEALED")[i % 3] for i, d in enumerate(storms)}
for d in storms:
    m = peak[d]; n = sum(active(k, d) for k in nt)
    print(d, role[d], f"wet {len(m)} of {n} active", f">=4 in: {sum(v >= 4 for v in m.values())}", sep=" | ")
dev = [d for d in storms if role[d] == "DEV"][:2]
pool = sorted(k for k in nt if all(active(k, d) for d in dev))
mx = {k: max(peak[d].get(k, 0.0) for d in dev) for k in pool}
rng = np.random.default_rng(31)
def km(a, b):
    la, lo, lb, lp = map(float, (S[a]["Latitude"], S[a]["Longitude"], S[b]["Latitude"], S[b]["Longitude"]))
    return math.hypot((la - lb) * 111.2, (lo - lp) * 111.2 * math.cos(math.radians(la)))
picked = []
for want, test in ((5, lambda v: v >= 4), (3, lambda v: 0 < v < 4), (2, lambda v: v == 0)):
    c = [k for k in pool if test(mx[k])]; rng.shuffle(c); got = 0
    for k in c:
        if got == want: break
        if all(km(k, p) > 0.6 for p in picked): picked.append(k); got += 1
out = dict(source="FloodNet NYC via NYC Open Data (kb2e-tjy3, aq7i-eu5q), read 2026-12-09", seed=31,
           storms=[dict(date=str(d), role=role[d]) for d in storms], dev_storms=[str(d) for d in dev],
           sites=[dict(sensor=k, name=S[k]["Sensor Name"], lat=float(S[k]["Latitude"]), lon=float(S[k]["Longitude"]),
                       borough=S[k]["Borough"], low_point_offset_in=S[k]["Sensor Ground Height Above Local Low Point (inches)"],
                       peak_in={str(d): peak[d].get(k, 0.0) for d in dev}) for k in picked])
json.dump(out, open("benchmarks/pluvial/sites.json", "w"), indent=1)
print(len(pool), "sensors active on both DEV storms;", len(picked), "picked")
