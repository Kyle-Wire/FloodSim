"""EXP-2026-111 (T2, cloud CPU, DEV): 1D backwater forecast of the G36 carve drops at the gauge.

Inputs (all committed): c2/gauge-reach/profile.json (G3 run: lowest ground and top-step water level every 10 m, -400..+400 m
along the stem, 0 = gauge), rating/rt3/results/<id>.rt1.json (bankfull W, slope, top step flow).
(a) linear theory: wide-channel Manning, gradually varied flow linearised about normal depth; the level change at the gauge is
    -kappa * int_0^inf exp(-kappa x) delta(x) dx, kappa = 1/L, L = 0.3 h (1 - F^2) / S (bed change downstream, weighted over L).
(b) standard step, rectangular bankfull width, bed = the profile's lowest ground, downstream level held at +400 m, one n per site
    fitted so the uncarved model reproduces the G3 level at the gauge. Then the G36 carve delta(d) = X for |d| <= 200 m, linear
    to 0 at 400 m, and the same n and boundary.
Writes fwd1d.json. No FloodSim source is imported (clean CPU reference).
"""
import json, math, pathlib
H = pathlib.Path(__file__).resolve().parent
B = H.parents[2]  # benchmarks/
G = 9.81
PROF = {p["site"]: p for p in json.load(open(B / "cycles/c2/gauge-reach/profile.json"))}
GPU = {"05063398": (1.18, 0.16), "010965852": (1.09, 0.18), "04276842": (2.66, 1.63), "01452000": (0.20, 0.12)}  # X, drop (FASTLOOP P8)


def carve(d, X):
    a = abs(d)
    return X if a <= 200 else X * max(0.0, (400 - a) / 200)


def fill(vals):
    """Interpolate missing values along the profile (dry stations at the top step)."""
    out = list(vals); idx = [i for i, v in enumerate(out) if v is not None]
    for i in range(len(out)):
        if out[i] is None:
            lo = max((j for j in idx if j < i), default=None); hi = min((j for j in idx if j > i), default=None)
            if lo is None: out[i] = out[hi]
            elif hi is None: out[i] = out[lo]
            else: out[i] = out[lo] + (out[hi] - out[lo]) * (i - lo) / (hi - lo)
    return out


def sf(h, Q, W, n):
    A = W * h; R = A / (W + 2 * h); V = Q / A
    return n * n * V * V / R ** (4 / 3)


def energy(z, h, Q, W):
    V = Q / (W * h); return z + h + V * V / (2 * G)


def step_profile(zb, ds, Q, W, n, wse_dn):
    """Standard step upstream from the last station. Subcritical root; critical depth where none exists."""
    hc = (Q * Q / (G * W * W)) ** (1 / 3)
    h = [None] * len(zb); h[-1] = max(wse_dn - zb[-1], hc)
    for i in range(len(zb) - 2, -1, -1):
        Hdn = energy(zb[i + 1], h[i + 1], Q, W); sdn = sf(h[i + 1], Q, W, n); dx = ds[i + 1] - ds[i]
        f = lambda hh: energy(zb[i], hh, Q, W) - Hdn - dx * 0.5 * (sf(hh, Q, W, n) + sdn)
        lo, hi = hc, max(hc, Hdn - zb[i]) + 5.0
        if f(lo) > 0:  # even critical depth carries too much energy: control here
            h[i] = hc; continue
        for _ in range(80):
            mid = 0.5 * (lo + hi)
            if f(mid) > 0: hi = mid
            else: lo = mid
        h[i] = 0.5 * (lo + hi)
    return [z + hh for z, hh in zip(zb, h)]


def run(site):
    p = PROF[site]; r = json.load(open(B / f"rating/rt3/results/{site}.rt1.json"))
    ds = [q["d"] for q in p["profile"]]; zb = fill([q["groundMin"] for q in p["profile"]]); wse = fill([q["wseTop"] for q in p["profile"]])
    W, S, Q = r["bankfull"]["W"], r["slope"], r["steps"][0][0]; i0 = ds.index(0)
    target = wse[i0]
    # fit n (bisection on log n): level at the gauge rises with n
    lo, hi = math.log(0.005), math.log(0.6)
    for _ in range(60):
        mid = 0.5 * (lo + hi); lv = step_profile(zb, ds, Q, W, math.exp(mid), wse[-1])[i0]
        if lv > target: hi = mid
        else: lo = mid
    n = math.exp(0.5 * (lo + hi)); base = step_profile(zb, ds, Q, W, n, wse[-1])
    X, drop_gpu = GPU[site]
    cz = [z - carve(d, X) for z, d in zip(zb, ds)]; after = step_profile(cz, ds, Q, W, n, wse[-1])
    drop_1d = base[i0] - after[i0]
    # (a) linear theory with bankfull depth and the rt1 slope
    h = r["bankfull"]["D"]; F2 = (Q / (W * h)) ** 2 / (G * h); L = 0.3 * h * max(1 - F2, 0.05) / S
    k = 1 / L; xs = [x * 1.0 for x in range(0, 401)]
    lin = sum(k * math.exp(-k * x) * carve(x, X) for x in xs)  # 1 m steps
    tol = max(0.10, 0.30 * drop_gpu)
    return dict(site=site, state=p["state"], W=round(W, 1), S=round(S, 4), Q=Q, n_fit=round(n, 3), X=X, gpu_drop=drop_gpu,
                linear_drop=round(lin, 2), linear_L_m=round(L), fwd1d_drop=round(drop_1d, 2), tol=round(tol, 2),
                within=abs(drop_1d - drop_gpu) <= tol, fit_err_at_gauge=round(base[i0] - target, 3),
                fit_rms_profile=round(math.sqrt(sum((a - b) ** 2 for a, b in zip(base, wse)) / len(wse)), 2))


if __name__ == "__main__":
    rows = [run(s) for s in GPU]
    for r in rows: print(r)
    n_ok = sum(r["within"] for r in rows)
    out = dict(rows=rows, n_within=n_ok, pass_line="within max(0.10, 0.30*gpu) at >= 3 of 4", passed=n_ok >= 3)
    json.dump(out, open(H / "fwd1d.json", "w"), indent=1); print("within", n_ok, "of 4 ->", "PASS" if n_ok >= 3 else "FAIL")
