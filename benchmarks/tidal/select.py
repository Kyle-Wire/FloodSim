"""Pick the sunny-day tidal flood episodes and DEV sites from FloodNet NYC by rule (no model output is read).
python benchmarks/tidal/select.py <sensors.csv> <events.csv>  -> benchmarks/tidal/sites.json + episode table on stdout

Data: NYC Open Data kb2e-tjy3 (sensor metadata) and aq7i-eu5q (flood events), downloaded 9 Dec 2026.
Rules (written before any depth was compared with a model; FASTLOOP.md):
 - only sensors FloodNet marks "Tidally Influenced = Yes";
 - a tidal day = a local (UTC-5) day on which >= 10 tidal sensors recorded a flood event and <= 2 non-tidal sensors
   did (the no-rain proxy; each day is checked against a NOAA rain gauge before its run);
 - consecutive tidal days form one episode; episodes in date order alternate DEV, TEST, SEALED (first is DEV);
 - a sensor's reading for an episode = its highest peak on the episode's days;
 - DEV sites: tidal sensors active through the first two DEV episodes; 8 picked with numpy seed 31: 6 that were wet on
   a DEV episode, 2 that stayed dry on both. No two within 600 m (later picks are skipped).
"""
import csv, json, sys, collections, datetime as dt, math
import numpy as np

csv.field_size_limit(10**9)
S = {r["Sensor ID"]: r for r in csv.DictReader(open(sys.argv[1], encoding="utf-8"))}
E = list(csv.DictReader(open(sys.argv[2], encoding="utf-8")))
day = lambda s: (dt.datetime.strptime(s, "%m/%d/%Y %I:%M:%S %p") - dt.timedelta(hours=5)).date()
d8 = lambda s: dt.datetime.strptime(s, "%m/%d/%Y").date()
tid = {k for k, r in S.items() if r["Tidally Influenced"] == "Yes"}
pt, pn = collections.defaultdict(dict), collections.defaultdict(set)
for e in E:
    d = day(e["Flood Start Datetime (GMT)"]); k = e["Sensor ID"]
    if k in tid: pt[d][k] = max(pt[d].get(k, 0.0), float(e["Maximum Flood Depth (inches)"]))
    else: pn[d].add(k)
active = lambda k, d: S[k]["Date Installed"] and d8(S[k]["Date Installed"]) <= d and (not S[k]["Date Removed"] or d8(S[k]["Date Removed"]) > d)
days = sorted(d for d, m in pt.items() if len(m) >= 10 and len(pn.get(d, ())) <= 2)
eps = []
for d in days:
    if eps and (d - eps[-1][-1]).days == 1: eps[-1].append(d)
    else: eps.append([d])
role = [("DEV", "TEST", "SEALED")[i % 3] for i in range(len(eps))]
peak = lambda ep, k: max(pt[d].get(k, 0.0) for d in ep)
for ep, r in zip(eps, role):
    ks = {k for d in ep for k in pt[d]}; v = [peak(ep, k) for k in ks]
    print(ep[0], f"{len(ep)} d", r, f"wet {len(ks)} of {sum(active(k, ep[0]) for k in tid)} active", f"median {np.median(v):.1f} in", f"max {max(v):.1f} in", sep=" | ")
dev = [ep for ep, r in zip(eps, role) if r == "DEV"][:2]
pool = sorted(k for k in tid if all(active(k, d) for ep in dev for d in ep))
mx = {k: max(peak(ep, k) for ep in dev) for k in pool}
rng = np.random.default_rng(31)
def km(a, b):
    la, lo, lb, lp = map(float, (S[a]["Latitude"], S[a]["Longitude"], S[b]["Latitude"], S[b]["Longitude"]))
    return math.hypot((la - lb) * 111.2, (lo - lp) * 111.2 * math.cos(math.radians(la)))
picked = []
for want, test in ((6, lambda v: v > 0), (2, lambda v: v == 0)):
    c = [k for k in pool if test(mx[k])]; rng.shuffle(c); got = 0
    for k in c:
        if got == want: break
        if all(km(k, p) > 0.6 for p in picked): picked.append(k); got += 1
out = dict(source="FloodNet NYC via NYC Open Data (kb2e-tjy3, aq7i-eu5q), read 2026-12-09", seed=31,
           episodes=[dict(start=str(ep[0]), days=len(ep), role=r) for ep, r in zip(eps, role)],
           dev_episodes=[[str(d) for d in ep] for ep in dev],
           sites=[dict(sensor=k, name=S[k]["Sensor Name"], lat=float(S[k]["Latitude"]), lon=float(S[k]["Longitude"]),
                       borough=S[k]["Borough"], low_point_offset_in=S[k]["Sensor Ground Height Above Local Low Point (inches)"],
                       peak_in={str(ep[0]): peak(ep, k) for ep in dev}) for k in picked])
json.dump(out, open("benchmarks/tidal/sites.json", "w"), indent=1)
print(len(pool), "tidal sensors active on both DEV episodes;", len(picked), "picked")
