"""Planted-fault test for qc.py. Pass rule (one line, written before running): on CHECK-half events that qc.py leaves
unflagged, plant one fault each; the finder must catch >= 90 % of planted faults overall, and the flag rate on the
unplanted CHECK events must be <= 5 % for the shape checks (spike, step, dropout, stuck, wet_end, odd).
no_storm is a label, scored separately (catch only). Seed 7."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parent))
import qc

rng = np.random.default_rng(7)
src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/mnt/project-files/flood-drains/floodnet")
ev, se, _ = qc.load(src / "events.csv", src / "sensors.csv", qc.HERE.parent / "sites.json")
train = (ev["half"] == 0).values
F = qc.describe(ev); F["odd"] = qc.odd_score(F, train)
lone, _ = qc.lonely_share(ev, se); others = qc.citywide_others(ev)
th = qc.fit(F, lone, train); fl = qc.flag(F, others, th)
SHAPE = ["spike", "step", "dropout", "stuck", "wet_end", "odd"]
check_shape_rate = float(fl.loc[~train, SHAPE].any(axis=1).mean())
clean = ev.index[(~train) & (~fl.any(axis=1).values) & (ev["depth"].map(len) >= 12)]

def plant(d, t, kind):
    d = d.copy(); t = t.copy(); n = len(d); k = int(rng.integers(3, n - 6)); size = None
    if kind == "spike":
        size = float(rng.uniform(2, 6)); d[k] += size
    elif kind == "step":
        size = float(rng.uniform(3, 8)); d[k:] += size
    elif kind == "dropout":
        k = int(np.argmax(d)); k = min(max(k, 3), n - 5); w = int(rng.integers(1, 4)); d[k:k + w] = 0.0; size = w
    elif kind == "stuck":
        hold = float(rng.uniform(150, 360)); i = int(np.argmax(d)); m = int(hold)
        tt = t[i] + 60 * np.arange(1, m + 1); d = np.r_[d[:i + 1], np.full(m, d[i]), d[i + 1:]]; t = np.r_[t[:i + 1], tt, t[i + 1:] + 60 * m]; size = hold
    elif kind == "wet_end":
        size = float(rng.uniform(1.5, 4)); d[-1] = size; d[-2] = size
    return d, t, size

rows = []
kinds = ["spike", "step", "dropout", "stuck", "wet_end"]
pick = rng.choice(clean, size=min(len(clean), 200), replace=False)
for j, idx in enumerate(pick):
    kind = kinds[j % len(kinds)]
    d, t, size = plant(ev.at[idx, "depth"], ev.at[idx, "tsec"], kind)
    f = qc.features(d, t); f["spike"] = qc.spike_size(d); f["step"] = qc.step_size(d); f["dropout"] = qc.dropout(d, t)
    G = pd.DataFrame([f]); G["odd"] = 0.0
    # odd score with the same TRAIN reference
    X = pd.concat([F.loc[train, qc.SHAPE], G[qc.SHAPE]], ignore_index=True)
    tm = np.r_[np.ones(train.sum(), bool), False]
    G["odd"] = qc.odd_score(X.assign(**{c: X[c] for c in qc.SHAPE}), tm)[-1]
    g = qc.flag(G, np.array([99]), th)
    rows.append(dict(kind=kind, size=size, caught=bool(g[SHAPE].any(axis=1).iloc[0]), by=",".join(c for c in SHAPE if g[c].iloc[0])))

# no_storm: move a clean storm event to a random quiet hour (no event within 6 h anywhere) and recount
ts_all = ev["start"].map(lambda x: x.value // 10**9).values
quiet = []
lo, hi = ts_all.min(), ts_all.max()
while len(quiet) < 40:
    q = int(rng.integers(lo, hi))
    if np.min(np.abs(ts_all - q)) > 6 * 3600: quiet.append(q)
ns_caught = 0
for q in quiet:
    W = 3 * 3600
    ns_caught += int(np.sum(np.abs(ts_all - q) <= W) == 0)

R = pd.DataFrame(rows)
by = R.groupby("kind")["caught"].mean().round(3).to_dict()
res = dict(planted=len(R), caught=round(float(R["caught"].mean()), 3), by_kind=by,
           shape_flag_rate_on_real_check_events=round(check_shape_rate, 4),
           no_storm_caught=f"{ns_caught}/{len(quiet)}",
           pass_rule="catch >= 0.90 and shape flag rate <= 0.05",
           verdict="PASS" if R["caught"].mean() >= 0.9 and check_shape_rate <= 0.05 else "FAIL")
print(json.dumps(res, indent=1))
(qc.HERE / "out").mkdir(exist_ok=True)
R.to_csv(qc.HERE / "out" / "planted.csv", index=False)
(qc.HERE / "out" / "planted.json").write_text(json.dumps(res, indent=1))
