"""'Tested here' flag: area of applicability (item A of the ML ranking, 9 Dec 2026).

Method from Meyer & Pebesma (2021), Methods Ecol. Evol. 12:1620, written fresh: standardize the predictors on the
tested sites, weight them, and for a new place take the distance to the NEAREST tested site divided by the mean
distance between tested sites (the dissimilarity index, DI). The threshold is the outlier-trimmed maximum
(Q3 + 1.5 IQR) of the tested sites' own leave-one-out DIs. A place above it gets a label, never a switch.

Pass rule for this first look (one line, written before running): in leave-one-out over the 23 cycle-2 DEV river
sites, Spearman rho between DI and |error| > 0.3, and the median |error| of the top-third DI sites exceeds that of
the bottom third.
"""
import json, sys
from pathlib import Path
import numpy as np

def _z(X, mu, sd): return (X - mu) / sd

class AOA:
    def __init__(self, X, w=None):
        X = np.asarray(X, float)
        self.mu, self.sd = X.mean(0), X.std(0) + 1e-12
        self.w = np.ones(X.shape[1]) if w is None else np.asarray(w, float)
        self.T = _z(X, self.mu, self.sd) * self.w
        D = np.sqrt(((self.T[:, None] - self.T[None]) ** 2).sum(-1))
        n = len(X); self.dbar = D[np.triu_indices(n, 1)].mean()
        np.fill_diagonal(D, np.inf)
        self.train_di = D.min(1) / self.dbar  # each tested site against the others
        q1, q3 = np.percentile(self.train_di, [25, 75])
        self.threshold = float(min(self.train_di.max(), q3 + 1.5 * (q3 - q1)))

    def di(self, X):
        Z = _z(np.atleast_2d(np.asarray(X, float)), self.mu, self.sd) * self.w
        return np.sqrt(((Z[:, None] - self.T[None]) ** 2).sum(-1)).min(1) / self.dbar

    def label(self, X):
        d = self.di(X)
        return [("tested_here" if v <= self.threshold else "unlike_tested", round(float(v), 3)) for v in d]

FEATS = [("areaKm2", np.log10), ("slope", np.log10), ("q2", np.log10), ("qMean", np.log10), ("Wm", None), ("Dm", None), ("bridge", None), ("alt", np.log10)]

def site_matrix(sites):
    X = []
    for s in sites:
        X.append([f(max(s[k], 1e-6)) if f else float(s[k]) for k, f in FEATS])
    return np.array(X)

def spearman(a, b):
    ra, rb = np.argsort(np.argsort(a)), np.argsort(np.argsort(b))
    return float(np.corrcoef(ra, rb)[0, 1])

if __name__ == "__main__":
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "cycles/c2/triage/c2-sites.json"
    sites = json.loads(src.read_text()); X = site_matrix(sites); err = np.abs([s["error"] for s in sites])
    di = np.zeros(len(sites)); out = np.zeros(len(sites), bool)
    for i in range(len(sites)):
        m = np.arange(len(sites)) != i
        a = AOA(X[m]); di[i] = a.di(X[i])[0]; out[i] = di[i] > a.threshold
    rho = spearman(di, err); o = np.argsort(di); k = len(o) // 3
    lo, hi = float(np.median(err[o[:k]])), float(np.median(err[o[-k:]]))
    res = dict(n=len(sites), features=[k for k, _ in FEATS], spearman_di_abs_error=round(rho, 3),
               median_abs_err_low_third=round(lo, 3), median_abs_err_high_third=round(hi, 3),
               flagged_unlike=int(out.sum()), median_abs_err_flagged=round(float(np.median(err[out])), 3) if out.any() else None,
               median_abs_err_inside=round(float(np.median(err[~out])), 3),
               verdict="PASS" if rho > 0.3 and hi > lo else "FAIL",
               rows=[dict(id=s["id"], state=s["state"], di=round(float(d), 3), unlike=bool(u), abs_error=round(float(e), 3)) for s, d, u, e in zip(sites, di, out, err)])
    print(json.dumps({k: v for k, v in res.items() if k != "rows"}, indent=1))
    Path(__file__).resolve().parent.joinpath("out").mkdir(exist_ok=True)
    Path(__file__).resolve().parent.joinpath("out/river-loo.json").write_text(json.dumps(res, indent=1))
