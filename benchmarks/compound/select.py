"""Pick rain-on-high-tide (compound) flood days and DEV sites from FloodNet NYC by rule (no model output is read).
python benchmarks/compound/select.py <sensors.csv> <events.csv> [battery.json]  -> benchmarks/compound/sites.json + table

Data: NYC Open Data kb2e-tjy3 (sensor metadata) and aq7i-eu5q (flood events), the 9 Dec 2026 download the pluvial and
tidal fast loops use. Rules (written before any depth was compared with a model; FASTLOOP.md):
 - a compound day = a local (UTC-5) day on which >= 8 sensors marked "Tidally Influenced" recorded a flood AND >= 10
   other sensors did (the rain proxy: inland sensors only flood in rain). The tidal loop takes days with <= 2 inland
   sensors wet and the pluvial loop scores inland sensors, so the three loops never score the same sensor-day;
 - consecutive compound days form one episode;
 - an episode on a date the pluvial loop already gave a role keeps that role (one storm, one role across loops);
   the others, in date order, alternate DEV, TEST, SEALED (first is DEV);
 - with battery.json (NOAA CO-OPS 8518750 hourly heights, MHHW datum, m): each episode's highest water above MHHW, so
   an episode can be dropped before its run if the tide was not high (< MHHW - 0.3 m: rain alone);
 - DEV sites: tidal sensors active on the first two DEV episodes; 8 picked with numpy seed 31 (6 wet on a DEV episode,
   2 dry on both), none within 600 m of another and none a tidal-loop DEV site (sites there are read on dry days).
Only counts are printed for TEST and SEALED episodes; no TEST or SEALED depth is printed or stored.
"""
import csv, json, sys, collections, datetime as dt, math, os
import numpy as np

csv.field_size_limit(10**9)
S = {r["Sensor ID"]: r for r in csv.DictReader(open(sys.argv[1], encoding="utf-8"))}
E = list(csv.DictReader(open(sys.argv[2], encoding="utf-8")))
BAT = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
PLUVIAL = {"2025-10-30": "DEV", "2026-08-20": "DEV", "2026-05-20": "TEST", "2026-08-23": "TEST", "2026-07-18": "SEALED", "2026-11-12": "SEALED"}
TIDAL_DEV = set()
tp = os.path.join(os.path.dirname(__file__), "..", "tidal", "sites.json")  # present once the tidal loop (branch claude/project-thread-0nuguk) is merged
if os.path.exists(tp): TIDAL_DEV = {s["sensor"] for s in json.load(open(tp))["sites"]}
day = lambda s: (dt.datetime.strptime(s, "%m/%d/%Y %I:%M:%S %p") - dt.timedelta(hours=5)).date()
d8 = lambda s: dt.datetime.strptime(s, "%m/%d/%Y").date()
tid = {k for k, r in S.items() if r["Tidally Influenced"] == "Yes"}
pt, pn = collections.defaultdict(dict), collections.defaultdict(set)
for e in E:
    d = day(e["Flood Start Datetime (GMT)"]); k = e["Sensor ID"]
    if k in tid: pt[d][k] = max(pt[d].get(k, 0.0), float(e["Maximum Flood Depth (inches)"]))
    else: pn[d].add(k)
active = lambda k, d: S[k]["Date Installed"] and d8(S[k]["Date Installed"]) <= d and (not S[k]["Date Removed"] or d8(S[k]["Date Removed"]) > d)
days = sorted(d for d, m in pt.items() if len(m) >= 8 and len(pn.get(d, ())) >= 10)
eps = []
for d in days:
    if eps and (d - eps[-1][-1]).days == 1: eps[-1].append(d)
    else: eps.append([d])
roles, n = [], 0
for ep in eps:
    fixed = next((PLUVIAL[str(d)] for d in ep if str(d) in PLUVIAL), None)
    if fixed: roles.append(fixed)
    else: roles.append(("DEV", "TEST", "SEALED")[n % 3]); n += 1
def high_water(ep):  # highest Battery level above MHHW (m) over the episode's local days
    if not BAT: return None
    v = [float(r["v"]) for r in BAT if r["v"] and ep[0] <= (dt.datetime.strptime(r["t"], "%Y-%m-%d %H:%M") - dt.timedelta(hours=5)).date() <= ep[-1]]
    return max(v) if v else None
peak = lambda ep, k: max(pt[d].get(k, 0.0) for d in ep)
rows = []
for ep, r in zip(eps, roles):
    ks = {k for d in ep for k in pt[d]}; inland = {k for d in ep for k in pn.get(d, ())}; hw = high_water(ep)
    row = dict(start=str(ep[0]), days=len(ep), role=r, tidal_wet=len(ks), tidal_active=sum(active(k, ep[0]) for k in tid), inland_wet=len(inland),
               battery_above_mhhw_m=None if hw is None else round(hw, 2), tide_high=None if hw is None else bool(hw >= -0.3))
    if r == "DEV": row["median_peak_in"] = round(float(np.median([peak(ep, k) for k in ks])), 1)
    rows.append(row)
    print(" | ".join(f"{k} {v}" for k, v in row.items()))
ok = lambda row: row["tide_high"] is not False
dev = [ep for ep, row in zip(eps, rows) if row["role"] == "DEV" and ok(row) and str(ep[0]) not in PLUVIAL][:2]
pool = sorted(k for k in tid if k not in TIDAL_DEV and all(active(k, d) for ep in dev for d in ep))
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
out = dict(source="FloodNet NYC via NYC Open Data (kb2e-tjy3, aq7i-eu5q), read 2026-12-09; NOAA CO-OPS 8518750 hourly heights",
           seed=31, episodes=rows, dev_episodes=[[str(d) for d in ep] for ep in dev],
           sites=[dict(sensor=k, name=S[k]["Sensor Name"], lat=float(S[k]["Latitude"]), lon=float(S[k]["Longitude"]), borough=S[k]["Borough"],
                       low_point_offset_in=S[k]["Sensor Ground Height Above Local Low Point (inches)"],
                       peak_in={str(ep[0]): peak(ep, k) for ep in dev}) for k in picked])
json.dump(out, open(os.path.join(os.path.dirname(__file__), "sites.json"), "w"), indent=1)
print(len(pool), "tidal sensors active on both DEV episodes and not tidal-loop DEV sites;", len(picked), "picked")
