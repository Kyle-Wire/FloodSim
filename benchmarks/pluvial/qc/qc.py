"""Bad-sensor finder for FloodNet street-flood events (pluvial fast loop, item E of the ML ranking, 9 Dec 2026).

Written fresh for SPARC (clean room): the ideas follow CrowdQC+ (Fenner et al. 2021, Front. Environ. Sci. 9,
https://www.frontiersin.org/articles/10.3389/fenvs.2021.720747), mainly the neighbour ("buddy") comparison, but no code
was copied. Plain numpy/pandas.

Every event gets a list of flags; none are deleted. Flags:
  spike     one or two samples jump far from both neighbours and come straight back
  step      a sustained jump (up or down) bigger than any rain-driven one-minute change
  dropout   the series falls to zero and comes back inside the event (lost echo)
  stuck     the reading holds one non-zero value far longer than ponding ever does
  wet_end   the event never returns near zero (sensor stuck wet or offset)
  no_storm  no other non-tidal sensor in the city records a flood within 3 h: not rain (hydrant, main break, washing)
            (a 2 km neighbour share is kept as information only: half of real events have no wet neighbour, because
            FloodNet poles sit at local low points)
  odd       learned score: the event's shape is far from every other event (robust distance on shape features)

Thresholds are learned from the TRAIN half of sensors (odd hash) as high percentiles of real behaviour, then checked on
the other half. TEST and SEALED storm days (sites.json) are removed before any depth series is parsed.
"""
import json, sys, hashlib
from pathlib import Path
import numpy as np, pandas as pd

HERE = Path(__file__).resolve().parent
SPLIT_DAYS = 1  # days either side of a TEST or SEALED storm that are removed

def load(events_csv, sensors_csv, sites_json):
    ev = pd.read_csv(events_csv)
    se = pd.read_csv(sensors_csv)
    roles = json.loads(Path(sites_json).read_text())["storms"]
    t0 = pd.to_datetime(ev["Flood Start Datetime (GMT)"], format="%m/%d/%Y %I:%M:%S %p", utc=True)
    ev["start"] = t0
    ev["local_day"] = t0.dt.tz_convert("America/New_York").dt.normalize().dt.tz_localize(None)
    held = [pd.Timestamp(s["date"]) for s in roles if s["role"] in ("TEST", "SEALED")]
    keep = np.ones(len(ev), bool)
    for d in held:
        keep &= (ev["local_day"] - d).abs() > pd.Timedelta(days=SPLIT_DAYS)
    ev = ev[keep].copy()  # held-out days dropped BEFORE any series is parsed
    ev["depth"] = [np.array(json.loads(s), float) if isinstance(s, str) else np.array([]) for s in ev["Time Series Depth Values (inches)"]]
    ev["tsec"] = [np.array(json.loads(s), float) if isinstance(s, str) else np.array([]) for s in ev["Time Series Depth Timestamps (seconds)"]]
    ev = ev[ev["depth"].map(len) >= 3].copy()
    se = se.rename(columns={"Sensor ID": "sid", "Latitude": "lat", "Longitude": "lon", "Tidally Influenced": "tidal"})
    ev = ev.merge(se[["sid", "lat", "lon", "tidal", "Date Installed", "Date Removed"]], left_on="Sensor ID", right_on="sid", how="left")
    ev = ev[ev["tidal"] == "No"].reset_index(drop=True)
    ev["half"] = [int(hashlib.sha1(s.encode()).hexdigest(), 16) % 2 for s in ev["sid"]]
    return ev, se, len(held)

def per_minute(d, t):
    dt = np.diff(t) / 60.0
    dt[dt <= 0] = 1.0
    return np.diff(d) / dt

def features(d, t):
    r = per_minute(d, t)
    pk = d.max()
    i = int(d.argmax())
    up = t[i] - t[0]; down = t[-1] - t[i]
    return dict(peak=pk, max_rise=r.max(initial=0), max_fall=-r.min(initial=0), dur=(t[-1] - t[0]) / 60,
                rise_frac=up / max(t[-1] - t[0], 1), longest_flat=longest_flat(d, t), end=d[-1], n=len(d))

def longest_flat(d, t):
    best = cur = 0.0
    for k in range(1, len(d)):
        if d[k] > 0.05 and abs(d[k] - d[k - 1]) < 1e-9:
            cur += (t[k] - t[k - 1]) / 60
        else:
            cur = 0.0
        best = max(best, cur)
    return best

def spike_size(d):
    """Largest excursion of 1-2 samples away from both sides that returns (in)."""
    best = 0.0
    for w in (1, 2):
        for k in range(1, len(d) - w):
            a, b = d[k - 1], d[k + w]
            seg = d[k:k + w]
            if abs(a - b) <= 0.25 * max(abs(seg - a).max(), 1e-9):
                best = max(best, min(abs(seg - a).min(), abs(seg - b).min()))
    return best

def step_size(d):
    """Largest one-sample change that is held for the next 3 samples (in)."""
    best = 0.0
    for k in range(1, len(d) - 3):
        j = d[k] - d[k - 1]
        if abs(j) > 0 and np.all(np.abs(d[k:k + 4] - d[k]) < 0.25 * abs(j)):
            best = max(best, abs(j))
    return best

def dropout(d, t=None, max_min=3.0):
    """Lost echo: zero readings lasting <= max_min minutes (sample time; FloodNet logs ~1 per minute but thins quiet
    stretches) inside the event, wet (> 0.3 in) right before and right after, and
    the level after within 30 % of the level before. Water that drains to zero and a second pulse is NOT this."""
    k = 1
    while k < len(d) - 1:
        if d[k] <= 0.01 and d[k - 1] > 0.3:
            j = k
            while j < len(d) and d[j] <= 0.01: j += 1
            gap = (t[j] - t[k - 1]) / 60 - 1 if (t is not None and j < len(d)) else j - k
            if j < len(d) and gap <= max_min and abs(d[j] - d[k - 1]) <= 0.3 * d[k - 1]:
                return True
            k = j
        k += 1
    return False

def describe(ev):
    rows = []
    for d, t in zip(ev["depth"], ev["tsec"]):
        f = features(d, t); f["spike"] = spike_size(d); f["step"] = step_size(d); f["dropout"] = dropout(d, t)
        rows.append(f)
    return pd.DataFrame(rows, index=ev.index)

def haversine_km(lat1, lon1, lat2, lon2):
    p = np.pi / 180
    a = np.sin((lat2 - lat1) * p / 2) ** 2 + np.cos(lat1 * p) * np.cos(lat2 * p) * np.sin((lon2 - lon1) * p / 2) ** 2
    return 12742 * np.arcsin(np.sqrt(a))

def lonely_share(ev, se, radius_km=2.0, window_h=3.0):
    """Share of active non-tidal neighbours within radius that recorded NO event within window of this event's start."""
    se = se[se["tidal"] == "No"].copy()
    se["inst"] = pd.to_datetime(se["Date Installed"], format="%m/%d/%Y", errors="coerce").dt.tz_localize("UTC")
    se["rem"] = pd.to_datetime(se["Date Removed"], format="%m/%d/%Y", errors="coerce").dt.tz_localize("UTC")
    starts = ev.groupby("sid")["start"].apply(lambda s: np.sort(s.values.astype("datetime64[s]").astype(np.int64)))
    out = np.full(len(ev), np.nan); nn = np.zeros(len(ev), int)
    W = window_h * 3600
    inst = se["inst"].map(lambda x: x.value // 10**9 if pd.notna(x) else -2**62).values
    rem = se["rem"].map(lambda x: x.value // 10**9 if pd.notna(x) else 2**62).values
    for k, r in enumerate(ev.itertuples()):
        dist = haversine_km(r.lat, r.lon, se["lat"].values, se["lon"].values)
        t = r.start
        ts = np.int64(t.value // 10**9)
        act = (dist < radius_km) & (se["sid"].values != r.sid) & (inst <= ts) & ~(rem < ts)
        ids = se["sid"].values[act]
        if len(ids) < 3: continue
        wet = sum(1 for i in ids if i in starts.index and np.any(np.abs(starts[i] - ts) <= W))
        out[k] = 1 - wet / len(ids); nn[k] = len(ids)
    return out, nn

def citywide_others(ev, window_h=3.0):
    """Number of OTHER sensors with an event starting within window of this one (whole non-tidal network)."""
    ts = ev["start"].map(lambda x: x.value // 10**9).values; sid = ev["sid"].values; W = window_h * 3600
    o = np.argsort(ts); tso = ts[o]
    out = np.zeros(len(ev), int)
    for k in range(len(ev)):
        a, b = np.searchsorted(tso, ts[k] - W), np.searchsorted(tso, ts[k] + W, side="right")
        out[k] = len(set(sid[o[a:b]]) - {sid[k]})
    return out

SHAPE = ["peak", "max_rise", "max_fall", "dur", "rise_frac", "longest_flat"]

def odd_score(F, train_mask):
    X = np.log1p(F[SHAPE].clip(lower=0).values.astype(float))
    med = np.median(X[train_mask], 0); mad = np.median(np.abs(X[train_mask] - med), 0) * 1.4826 + 1e-6
    Z = (X - med) / mad
    C = np.cov(Z[train_mask].T) + 1e-3 * np.eye(Z.shape[1])
    Ci = np.linalg.inv(C)
    return np.sqrt(np.einsum("ij,jk,ik->i", Z, Ci, Z))

def fit(F, lone, train, q=99.5):
    """Thresholds as a high percentile of real TRAIN-half behaviour (a real event rarely goes past them)."""
    tr = F[train]
    th = dict(spike=max(np.percentile(tr["spike"], q), 1.0), step=max(np.percentile(tr["step"], q), 1.5),
              stuck=max(np.percentile(tr["longest_flat"], q), 120.0), wet_end=max(np.percentile(tr["end"], q), 0.5),
              no_storm=0)
    th["odd"] = float(np.percentile(F.loc[train, "odd"], q))
    return th

def flag(F, others, th):
    fl = pd.DataFrame(index=F.index)
    fl["spike"] = F["spike"] > th["spike"]
    fl["step"] = F["step"] > th["step"]
    fl["dropout"] = F["dropout"].astype(bool)
    fl["stuck"] = F["longest_flat"] > th["stuck"]
    fl["wet_end"] = F["end"] > th["wet_end"]
    fl["no_storm"] = others <= th["no_storm"]
    fl["odd"] = F["odd"] > th["odd"]
    return fl

if __name__ == "__main__":
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/mnt/project-files/flood-drains/floodnet")
    ev, se, nheld = load(src / "events.csv", src / "sensors.csv", HERE.parent / "sites.json")
    F = describe(ev)
    train = (ev["half"] == 0).values
    F["odd"] = odd_score(F, train)
    lone, nn = lonely_share(ev, se)
    others = citywide_others(ev)
    th = fit(F, lone, train)
    fl = flag(F, others, th)
    any_ = fl.any(axis=1)
    out = dict(events=int(len(ev)), sensors=int(ev["sid"].nunique()), held_days_removed=nheld,
               thresholds={k: round(float(v), 3) for k, v in th.items()},
               flag_rate_train=round(float(any_[train].mean()), 4), flag_rate_check=round(float(any_[~train].mean()), 4),
               by_flag_check={c: int(fl.loc[~train, c].sum()) for c in fl.columns})
    print(json.dumps(out, indent=1))
    res = ev[["sid", "Sensor Name", "start"]].copy(); res["flags"] = fl.apply(lambda r: ",".join(c for c in fl.columns if r[c]), axis=1)
    res["lonely_share"] = lone; res["neighbours"] = nn; res["others_citywide"] = others
    (HERE / "out").mkdir(exist_ok=True)
    res.to_csv(HERE / "out" / "flags.csv", index=False)
    (HERE / "out" / "summary.json").write_text(json.dumps(out, indent=1))
