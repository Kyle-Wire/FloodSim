"""EXP-2026-609 reference (written fresh; imports nothing from src/): 2D local-inertial shallow-water model, the
semi-implicit discharge update of de Almeida, Bates, Freer & Souvignet (2012, WRR 48 W05528, eq. 23) for the scheme of
Bates, Horritt & Fewtrell (2010, J. Hydrol. 387:33-45):
  q_new = [q - g h_f dt/dx (y_i - y_{i-1})] / [1 + g dt n^2 |q| / h_f^(7/3)],  h_f = max(y) - max(z) across the face,
  y_new = y + dt/dx (sum of face fluxes in),  dt = alpha dx / sqrt(g h_max), alpha 0.7.
  python3 refs/inertial2d.py --case hollow [--hours 2] [--n 0.035]      (the hollow.mjs case A domain)
  python3 refs/inertial2d.py --case strip  [--h0 0.09]                  (planted check against refs/zeroinertia.mjs)
  --coarsen 2 --agg mean|max   (EXP-2026-611: the same model on 2 m cells; the 1 m DEM in 2x2 blocks, mean or max;
                                masks by block majority; default 1 leaves 609 unchanged)
"""
import argparse, json, pathlib, time, numpy as np
ap = argparse.ArgumentParser(); ap.add_argument("--case", default="hollow"); ap.add_argument("--hours", type=float, default=2)
ap.add_argument("--n", type=float, default=0.035); ap.add_argument("--h0", type=float, default=0.09); ap.add_argument("--alpha", type=float, default=0.7)
ap.add_argument("--theta", type=float, default=1.0); ap.add_argument("--coarsen", type=int, default=1); ap.add_argument("--agg", default="mean", choices=["mean", "max"])
A = ap.parse_args(); g, dx, here = 9.81, float(A.coarsen), pathlib.Path(__file__).parent.parent
def block(a, k, how):
    ny, nx = a.shape[0] // k * k, a.shape[1] // k * k
    b = a[:ny, :nx].reshape(ny // k, k, nx // k, k)
    return b.max(axis=(1, 3)) if how == "max" else b.mean(axis=(1, 3))
LAKE = 1.91

def setup_hollow():
    T = json.load(open(here / "../results/lip-profile-crop.json")); ny, nx = T["ny"], T["nx"]
    z = np.array(T["z"], float).reshape(ny, nx); z[z > 50] = 5.0
    hol = np.array(T["hollow"], bool).reshape(ny, nx); lake = np.array(T["lake"], bool).reshape(ny, nx)
    if A.coarsen > 1:
        k = A.coarsen; z = block(z, k, A.agg)
        hol = block(hol.astype(float), k, "mean") >= 0.5; lake = (block(lake.astype(float), k, "mean") >= 0.5) & ~hol
    dom = hol.copy(); fr = hol.copy()
    for _ in range(3):
        gg = np.zeros_like(fr); gg[1:] |= fr[:-1]; gg[:-1] |= fr[1:]; gg[:, 1:] |= fr[:, :-1]; gg[:, :-1] |= fr[:, 1:]
        fr = gg & lake & ~dom; dom |= fr
    held = dom & lake; hd = np.where(held, np.maximum(0, LAKE - z), 0.0)
    return z, dom, hol, held, hd

def setup_strip():
    nx, ny = int(800 / dx) + 1, 3; z = np.zeros((ny, nx)); dom = np.ones((ny, nx), bool); held = np.zeros_like(dom); held[:, 0] = True
    return z, dom, ~held, held, np.where(held, A.h0, 0.0)

z, dom, hol, held, hd = setup_hollow() if A.case == "hollow" else setup_strip()
h = hd.copy(); ny, nx = z.shape
qx = np.zeros((ny, nx - 1)); qy = np.zeros((ny - 1, nx))
fx = dom[:, 1:] & dom[:, :-1]; fy = dom[1:] & dom[:-1]  # faces open only between two domain cells (walls elsewhere)
n2 = A.n ** 2; hmin = 1e-6
def smooth(q, axis):  # de Almeida et al. 2012 theta weighting (EXP-2026-612 A1); theta 1 = none (609/611)
    if A.theta >= 1.0: return q
    qm = q.copy(); qp = q.copy()
    if axis == 1: qm[:, 1:] = q[:, :-1]; qp[:, :-1] = q[:, 1:]
    else: qm[1:] = q[:-1]; qp[:-1] = q[1:]
    return A.theta * q + (1 - A.theta) / 2 * (qm + qp)
def face(q, yl, yr, zl, zr, open_, dt, axis=1):
    hf = np.maximum(yl, yr) - np.maximum(zl, zr)
    wet = open_ & (hf > hmin)
    hfs = np.where(wet, hf, 1.0)
    qn = (smooth(q, axis) - g * hfs * dt / dx * (yr - yl)) / (1 + g * dt * n2 * np.abs(q) / hfs ** (7 / 3))
    return np.where(wet, qn, 0.0)
t, injected, t0, out = 0.0, 0.0, time.time(), []
if A.case == "hollow":
    # distance behind the rim, 605's bands (4-neighbour BFS inside the hollow from cells touching held cells)
    from collections import deque
    dist = np.full(z.shape, -1); dq = deque()
    for j, i in zip(*np.nonzero(hol)):
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= j + a < ny and 0 <= i + b < nx and held[j + a, i + b]: dist[j, i] = 0; dq.append((j, i)); break
    while dq:
        j, i = dq.popleft()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            u, v = j + a, i + b
            if 0 <= u < ny and 0 <= v < nx and hol[u, v] and dist[u, v] < 0: dist[u, v] = dist[j, i] + 1; dq.append((u, v))
    bands = [(0, 2), (2, 5), (5, 10), (10, 20), (20, 30), (30, 60), (60, 10**9)]
    still = float(np.maximum(0, LAKE - z[hol]).sum()) * dx * dx; marks = [600, 1800, 3600, 5400, 7200][: int(A.hours * 2) + 3]
    marks = [m for m in [600, 1800, 3600, 5400, 7200, 10800, 14400] if m <= A.hours * 3600 + 1]
else:
    marks = [60, 300, 600, 1800, 3600]
V0 = float(h[dom].sum())
for T in marks:
    while t < T - 1e-9:
        dt = min(A.alpha * dx / np.sqrt(g * max(h[dom].max(), 1e-3)), T - t)
        y = z + h
        qx = face(qx, y[:, :-1], y[:, 1:], z[:, :-1], z[:, 1:], fx, dt)
        qy = face(qy, y[:-1], y[1:], z[:-1], z[1:], fy, dt, 0)
        # limit outflow so no cell goes negative (scale a cell's outgoing fluxes; standard positivity guard)
        out_ = np.zeros_like(h)
        out_[:, :-1] += np.maximum(qx, 0); out_[:, 1:] += np.maximum(-qx, 0); out_[:-1] += np.maximum(qy, 0); out_[1:] += np.maximum(-qy, 0)
        avail = h * dx / dt; s = np.where(out_ > avail, avail / np.maximum(out_, 1e-30), 1.0)
        qx = np.where(qx > 0, qx * s[:, :-1], qx * s[:, 1:]); qy = np.where(qy > 0, qy * s[:-1], qy * s[1:])
        dh = np.zeros_like(h); dh[:, :-1] -= qx; dh[:, 1:] += qx; dh[:-1] -= qy; dh[1:] += qy
        h = np.maximum(0.0, h + dt / dx * dh)
        injected += float((hd[held] - h[held]).sum()); h[held] = hd[held]; t += dt
    if A.case == "hollow":
        V = float(h[hol].sum()) * dx * dx; wb = []
        for a, b in bands:
            m = hol & (dist * dx >= a) & (dist * dx < b); wb.append(round(float((h[m] > 0.01).mean()), 3) if m.any() else None)
        books = (float(h[dom].sum()) - V0 - injected) / max(1.0, float(h[dom].sum()))
        r = dict(t=T, hollowV=round(V, 1), frac=round(V / still, 4), wetByBand=wb, books=books, wall=round(time.time() - t0, 1))
    else:
        m = h.mean(0); wetc = np.nonzero(m[1:] > 0.01)[0]
        if len(wetc): i = wetc.max() + 1; hn = m[i + 1] if i + 1 < nx else 0; fr_ = i - 0.5 + (m[i] - 0.01) / max(1e-12, m[i] - hn)
        else: fr_ = 0
        r = dict(t=T, front=round(float(fr_) * dx, 2), wall=round(time.time() - t0, 1))
    out.append(r); print(json.dumps(r), flush=True)
res = here / "results" / (f"exp609-inertial-{A.case}-n{A.n}.json" if A.coarsen == 1 else f"exp611-inertial-{A.case}-n{A.n}-dx{A.coarsen}-{A.agg}.json")
if A.theta < 1.0: res = res.with_name(res.stem + f"-theta{A.theta}.json")
json.dump(dict(exp="FloodSim/EXP-2026-609", case=A.case, n=A.n, alpha=A.alpha, ref="local inertial (de Almeida 2012 eq. 23), numpy", series=out), open(res, "w"))
print("wrote", res)
