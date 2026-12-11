"""Bayesian optimization for fast-loop switch settings (10 Dec 2026; Kyle: "I like the sound of ... Bayesian
optimization"). Written fresh, numpy only.

Use:  python3 bo.py suggest tried.json      tried.json = {"bounds": [[lo, hi], ...], "log": [false, ...],
                                                         "tried": [{"x": [...], "score": median_abs_err_m}, ...]}
      -> prints the next setting to run (lowest expected score is best).
Model: GP with a Matern 5/2 kernel on [0,1]-scaled settings, length scales and noise by marginal likelihood over a small
grid; next point by expected improvement (EI) over 4,000 random candidates. Seed noise between repeat runs is part of
the model (nugget), so it will not chase noise.

Sandbox (python3 bo.py sandbox): 200 made-up response curves shaped like fast-loop results (a smooth bowl or a ramp in
1-2 switches, plus seed noise of 0.01 m). PASS RULE (one line, written before running): BO's best setting after 8 runs
is within 0.02 m of the true best in >= 80 % of curves, and a fixed grid needs more than 8 runs to match that rate.
"""
import json, sys, itertools
import numpy as np

def matern52(A, B, ell):
    d = np.sqrt((((A[:, None, :] - B[None, :, :]) / ell) ** 2).sum(-1)); s = np.sqrt(5) * d
    return (1 + s + s * s / 3) * np.exp(-s)

def fit(X, y):
    mu, sd = y.mean(), y.std() + 1e-9; z = (y - mu) / sd; best = None
    for ell in (0.1, 0.2, 0.35, 0.6, 1.0):
        for nug in (1e-4, 1e-2, 0.05, 0.2):
            K = matern52(X, X, ell) + nug * np.eye(len(X))
            try: L = np.linalg.cholesky(K)
            except np.linalg.LinAlgError: continue
            a = np.linalg.solve(L.T, np.linalg.solve(L, z)); nll = 0.5 * z @ a + np.log(np.diag(L)).sum()
            if best is None or nll < best[0]: best = (nll, ell, nug, L, a)
    _, ell, nug, L, a = best
    return dict(X=X, mu=mu, sd=sd, ell=ell, nug=nug, L=L, a=a)

def predict(g, Xs):
    k = matern52(Xs, g["X"], g["ell"]); m = k @ g["a"]; v = np.linalg.solve(g["L"], k.T)
    var = np.clip(1 - (v * v).sum(0), 1e-12, None)
    return g["mu"] + g["sd"] * m, g["sd"] * np.sqrt(var)

def ei(m, s, best):
    from math import erf, sqrt, pi
    z = (best - m) / s; Phi = 0.5 * (1 + np.vectorize(erf)(z / sqrt(2))); phi = np.exp(-z * z / 2) / sqrt(2 * pi)
    return (best - m) * Phi + s * phi

def next_point(X, y, d, rng):
    if len(X) < 3:  # spread start (v2, after run 1): centre then two opposite quarter points
        return [np.full(d, 0.5), np.full(d, 0.2), np.full(d, 0.8)][len(X)] if d == 1 else [np.full(d, 0.5), np.array([0.2, 0.8] + [0.5] * (d - 2)), np.array([0.8, 0.2] + [0.5] * (d - 2))][len(X)]
    g = fit(np.asarray(X), np.asarray(y)); C = rng.random((4000, d))
    m, s = predict(g, C); mb, _ = predict(g, np.asarray(X))
    return C[np.argmax(ei(m, s, mb.min()))]

def best_guess(X, y):
    g = fit(np.asarray(X), np.asarray(y)); m, _ = predict(g, np.asarray(X)); return int(np.argmin(m))

def sandbox(n=200, budget=8, seed=5):
    rng = np.random.default_rng(seed); hits_bo = 0; hits_grid = {k: 0 for k in (4, 8, 9, 16)}
    for t in range(n):
        d = 1 + (t % 2); c = rng.random(d); w = rng.uniform(0.15, 0.6, d); base = rng.uniform(0.3, 1.0); depth = rng.uniform(0.1, 0.5)
        ramp = rng.random() < 0.3
        f = (lambda x: base - depth * (x[..., 0] if ramp else np.exp(-(((x - c) / w) ** 2).sum(-1))))
        G = np.stack(np.meshgrid(*[np.linspace(0, 1, 201)] * d, indexing="ij"), -1).reshape(-1, d); fbest = f(G).min()
        obs = lambda x: f(np.asarray(x)) + rng.normal(0, 0.01)
        X, y = [], []
        for _ in range(budget):
            x = next_point(X, y, d, rng); X.append(x); y.append(obs(x))
        hits_bo += f(np.asarray(X[best_guess(X, y)])) - fbest <= 0.02
        for k in hits_grid:
            per = max(2, int(round(k ** (1 / d)))); Gk = np.stack(np.meshgrid(*[np.linspace(0, 1, per)] * d, indexing="ij"), -1).reshape(-1, d)
            yk = np.array([obs(x) for x in Gk]); hits_grid[k] += f(Gk[np.argmin(yk)]) - fbest <= 0.02
    r = dict(curves=n, budget=budget, bo_hit=round(hits_bo / n, 3), grid_hit={k: round(v / n, 3) for k, v in hits_grid.items()})
    r["verdict"] = "KEEP" if r["bo_hit"] >= 0.8 and r["grid_hit"][8] < r["bo_hit"] else "DROP"
    return r

if __name__ == "__main__":
    if sys.argv[1] == "sandbox":
        print(json.dumps(sandbox(), indent=1))
    else:
        spec = json.load(open(sys.argv[2])); b = np.array(spec["bounds"], float); lg = spec.get("log", [False] * len(b))
        tf = lambda v: np.array([np.log(v[i]) if lg[i] else v[i] for i in range(len(v))])
        lo = tf(b[:, 0]); hi = tf(b[:, 1])
        X = [(tf(t["x"]) - lo) / (hi - lo) for t in spec["tried"]]; y = [t["score"] for t in spec["tried"]]
        u = next_point(X, y, len(b), np.random.default_rng(len(X)))
        v = lo + u * (hi - lo); v = [float(np.exp(v[i])) if lg[i] else float(v[i]) for i in range(len(v))]
        print(json.dumps({"next": v, "tried": len(X)}))
