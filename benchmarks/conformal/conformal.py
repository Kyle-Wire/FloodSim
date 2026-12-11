"""Honest ranges from real test misses (item B of the ML ranking, 9 Dec 2026). Split conformal prediction, written fresh.

  plain       range = reading ± q, q = the ceil((n+1)(1-a))-th smallest |miss| among the n test points
  normalized  range = reading ± q·s(x), s = 1 + DI(x) from the 'tested here' flag (benchmarks/aoa): wider where the
              place is unlike the tested sites. q from |miss| / s.
Coverage holds when new places are exchangeable with the test points; per flood kind only (never river misses for
street depth). First look: leave-one-out on the 23 cycle-2 river DEV sites (spent data, demo of the method only).
"""
import json, math, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "aoa"))
from aoa import AOA, site_matrix

def q_level(scores, alpha):
    s = np.sort(np.asarray(scores, float)); n = len(s); k = math.ceil((n + 1) * (1 - alpha))
    return float("inf") if k > n else float(s[k - 1])

def loo(err, X, alpha=0.1):
    n = len(err); out = dict(plain=[], norm=[])
    for i in range(n):
        m = np.arange(n) != i
        q = q_level(np.abs(err[m]), alpha); out["plain"].append((q, abs(err[i]) <= q))
        a = AOA(X[m]); s_tr = 1 + np.array([AOA(X[m][np.arange(n - 1) != j]).di(X[m][j])[0] for j in range(n - 1)])
        qn = q_level(np.abs(err[m]) / s_tr, alpha); s_i = 1 + a.di(X[i])[0]
        out["norm"].append((qn * s_i, abs(err[i]) <= qn * s_i))
    return {k: dict(coverage=round(float(np.mean([c for _, c in v])), 3), median_half_width_m=round(float(np.median([w for w, _ in v])), 3),
                    median_half_width_ft=round(float(np.median([w for w, _ in v])) * 3.281, 2)) for k, v in out.items()}

if __name__ == "__main__":
    sites = json.loads((Path(__file__).resolve().parents[1] / "cycles/c2/triage/c2-sites.json").read_text())
    err = np.array([s["error"] for s in sites]); X = site_matrix(sites)
    res = dict(n=len(sites), alpha=0.1, note="river gauges, cycle-2 errors before G3; spent data; method demo", **loo(err, X))
    print(json.dumps(res, indent=1))
    (Path(__file__).resolve().parent / "out").mkdir(exist_ok=True)
    (Path(__file__).resolve().parent / "out/river-loo.json").write_text(json.dumps(res, indent=1))
