#!/usr/bin/env python3
"""EXP-2026-612: a hollow behind a spill under a real tide, on the independent local-inertial reference.

Written fresh (16 Dec 2026); imports nothing from FloodSim `src/`. Same equations as `../sandbox/refs/inertial2d.py`
(de Almeida et al. 2012 eq. 23 on Bates et al. 2010), re-written here with a time-varying held edge:
  q_new = [q - g h_f dt/dx (y_r - y_l)] / [1 + g dt n^2 |q| / h_f^(7/3)],  h_f = max(y) - max(z),  dt = 0.7 dx / sqrt(g h_max)
Domain: the 1 m hollow (cells filled to its spill level S on 1 m lidar, EXP-610 check) plus a 10 m ring, on 2 m mean cells
(EXP-611). Ring cells whose 1 m spill level is below S are HELD at the tide (bathtub outside the hollow: the tide is assumed
to reach the foot of the rim at once; only the hollow's own fill is modelled). Optional infiltration on wet free cells.

  python3 tide_ratchet.py --planted
  python3 tide_ratchet.py --place nyc-staten-east-shore --window typical|spring --tides 3 [--infil 1.8]
"""
import argparse, json, os, time
import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
g = 9.81
RISE = {'8531680': 1.26 + 0.03}  # 2100 Intermediate at Sandy Hook (cm since 2000 / 100) + 1992 -> 2000; gauges.json


THETA = 1.0  # de Almeida et al. (2012) eq. 23 weighting; 1.0 = no smoothing (the 609/611 form). --theta sets it.


def smooth(q, axis):
    """theta q_i + (1-theta)/2 (q_{i-1} + q_{i+1}) along the flow direction (edges keep their own value)."""
    if THETA >= 1.0:
        return q
    qm = q.copy(); qp = q.copy()
    if axis == 1:
        qm[:, 1:] = q[:, :-1]; qp[:, :-1] = q[:, 1:]
    else:
        qm[1:] = q[:-1]; qp[:-1] = q[1:]
    return THETA * q + (1 - THETA) / 2 * (qm + qp)


def step_all(z, h, qx, qy, fx, fy, held, hheld, dx, n2, dt, infil=0.0):
    y = z + h
    def face(q, yl, yr, zl, zr, open_, axis):
        hf = np.maximum(yl, yr) - np.maximum(zl, zr)
        wet = open_ & (hf > 1e-6)
        hfs = np.where(wet, hf, 1.0)
        qn = (smooth(q, axis) - g * hfs * dt / dx * (yr - yl)) / (1 + g * dt * n2 * np.abs(q) / hfs ** (7 / 3))
        return np.where(wet, qn, 0.0)
    qx = face(qx, y[:, :-1], y[:, 1:], z[:, :-1], z[:, 1:], fx, 1)
    qy = face(qy, y[:-1], y[1:], z[:-1], z[1:], fy, 0)
    out_ = np.zeros_like(h)
    out_[:, :-1] += np.maximum(qx, 0); out_[:, 1:] += np.maximum(-qx, 0); out_[:-1] += np.maximum(qy, 0); out_[1:] += np.maximum(-qy, 0)
    avail = h * dx / dt; s = np.where(out_ > avail, avail / np.maximum(out_, 1e-30), 1.0)
    qx = np.where(qx > 0, qx * s[:, :-1], qx * s[:, 1:]); qy = np.where(qy > 0, qy * s[:-1], qy * s[1:])
    dh = np.zeros_like(h); dh[:, :-1] -= qx; dh[:, 1:] += qx; dh[:-1] -= qy; dh[1:] += qy
    h = np.maximum(0.0, h + dt / dx * dh)
    lost = 0.0
    if infil > 0:
        take = np.minimum(h, infil * dt) * (~held)
        lost = float(take.sum()); h = h - take
    inj = float((hheld[held] - h[held]).sum())
    h[held] = hheld[held]
    return h, qx, qy, inj, lost


def level_from_volume(z, hol, v):
    """Still-water level that holds volume v (in cell-depth units) in the hollow cells (bisection)."""
    zz = np.sort(z[hol]); lo, hi = float(zz[0]), float(zz[-1]) + 5
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if np.maximum(0, m - zz).sum() < v else (lo, m)
    return (lo + hi) / 2


def run(z, free, held, hol, tide_fn, t_end, dx, n, marks, infil_mmh=0.0, S=None, log=None):
    """z: bed; free: computed cells; held: tide cells; hol: hollow cells (scored). tide_fn(t) -> level. Returns series."""
    dom = free | held
    ny, nx = z.shape
    h = np.zeros_like(z); qx = np.zeros((ny, nx - 1)); qy = np.zeros((ny - 1, nx))
    fx = dom[:, 1:] & dom[:, :-1]; fy = dom[1:] & dom[:-1]
    near = ndimage.binary_dilation(free, np.ones((3, 3), bool)) & dom
    n2 = n * n; infil = infil_mmh / 1000 / 3600
    t, inj, lost, V0, out, t0 = 0.0, 0.0, 0.0, 0.0, [], time.time()
    vmax_y = -1e9
    mi = 0
    while t < t_end - 1e-9:
        yt = tide_fn(t)
        hheld = np.where(held, np.maximum(0.0, yt - z), 0.0)
        hm = max(float(h[near].max()), float(hheld[near].max()), 1e-3)
        dt = min(0.7 * dx / np.sqrt(g * hm), 30.0, (marks[mi] if mi < len(marks) else t_end) - t)
        h, qx, qy, a, b = step_all(z, h, qx, qy, fx, fy, held, hheld, dx, n2, dt, infil)
        inj += a * dx * dx; lost += b * dx * dx; t += dt
        if mi < len(marks) and t >= marks[mi] - 1e-9:
            wet = hol & (h > 0.01)
            ys = (z + h)[wet]
            V = float(h[hol].sum()) * dx * dx
            books = (float(h[dom].sum()) * dx * dx - inj + lost) / max(1.0, float(h[dom].sum()) * dx * dx)
            r = dict(t_h=round(t / 3600, 3), tide=round(tide_fn(t), 3), hollowV=round(V, 1), y_vol=round(level_from_volume(z, hol, V / dx / dx), 3),
                     wet_share=round(float(wet.sum() / hol.sum()), 4), hollow_y_max=round(float(ys.max()), 3) if ys.size else None,
                     hollow_y_p50=round(float(np.median(ys)), 3) if ys.size else None, infil_m3=round(lost, 1), books=books,
                     wall_s=round(time.time() - t0, 1))
            out.append(r); mi += 1
            if log: print(json.dumps(r), flush=True)
    return out


def planted():
    """Bowl behind a 1.0 m rim, sea on the left held at a 1.2 m-peak sine tide (12.42 h). 10 tides."""
    dx = 2.0; ny, nx = 20, 60
    z = np.zeros((ny, nx)); z[:, :10] = -1.0; z[:, 10:14] = np.linspace(-0.5, 0.9, 4); z[:, 14:16] = 1.0
    z[:, 16:56] = 0.2 + 0.005 * np.arange(40)[None, :]; z[:, 56:] = 3.0
    held = np.zeros_like(z, bool); held[:, :6] = True
    free = ~held & (z < 2.9)
    hol = np.zeros_like(z, bool); hol[:, 16:56] = True
    T = 12.42 * 3600
    tide = lambda t: 0.2 + 1.0 * np.sin(2 * np.pi * t / T)
    marks = [T * (k + 0.75) for k in range(10)]  # low water of each tide
    ser = run(z, free, held, hol, tide, marks[-1], dx, 0.035, marks)
    S_vol = float(np.maximum(0, 1.0 - z[hol]).sum()) * dx * dx
    last = ser[-1]
    ok = [('level at low water <= 1.03 every tide', all((r['hollow_y_max'] or 0) <= 1.03 for r in ser)),
          ('converges to the 1.0 m spill (within 0.03) by tide 10', abs((last['hollow_y_p50'] or 0) - 1.0) <= 0.03),
          ('books <= 1e-9', all(abs(r['books']) <= 1e-9 for r in ser))]
    print(json.dumps({'theta': THETA, 'S_volume_m3': round(S_vol), 'series': [(r['t_h'], r['hollowV'], r['y_vol'], r['hollow_y_p50'], r['hollow_y_max']) for r in ser]}))
    for k, v in ok:
        print(('PASS ' if v else 'FAIL ') + k)
    return all(v for _, v in ok)


def load_place(name, dump):
    d = np.load(os.path.join(dump, f'exp610-1m-{name}.npz'))
    z1, f1, foot = d['z'].astype(np.float64), d['fill'].astype(np.float64), d['foot']
    S = float(np.median(f1[foot & (f1 - z1 >= 0.10)]))
    # the 1 m hollow: cells filled to S (within 5 mm) by at least 1 cm, the component(s) that meet the screen's footprint
    cand = (f1 - z1 >= 0.01) & (np.abs(f1 - S) < 0.005)
    lab, _ = ndimage.label(cand, np.ones((3, 3)))
    ids = np.unique(lab[foot & cand]); ids = ids[ids > 0]
    hol1 = np.isin(lab, ids)
    ring = ndimage.binary_dilation(hol1, np.ones((3, 3), bool), iterations=10) & ~hol1
    keep = hol1 | (ring & (z1 < S + 0.5))
    # 2 m mean cells (EXP-611); masks by majority
    k = 2; ny, nx = z1.shape[0] // k * k, z1.shape[1] // k * k
    blk = lambda a: a[:ny, :nx].reshape(ny // k, k, nx // k, k).mean(axis=(1, 3))
    z = blk(z1); hol = blk(hol1.astype(float)) >= 0.5; dom = blk(keep.astype(float)) >= 0.5
    below = blk((f1 < S - 0.005).astype(float)) >= 0.5  # ring cells connected to the tide below the spill level
    held = dom & ~hol & below
    free = dom & ~held
    ii, jj = np.nonzero(dom)
    sl = (slice(ii.min(), ii.max() + 1), slice(jj.min(), jj.max() + 1))
    return z[sl], free[sl], held[sl], hol[sl], S, dict(hollow_1m_m2=int(hol1.sum()), floor=float(z1[hol1].min()))


def tide_series(gauge, window):
    p = json.load(open(os.path.join(HERE, 'pred_8531680_jul2025.json')))['predictions']
    v = np.array([float(x['v']) for x in p]) + RISE[gauge]
    tt = np.arange(len(v)) * 360.0
    # higher highs: local maxima over 25 h
    pk = [i for i in range(1, len(v) - 1) if v[i] >= v[i - 1] and v[i] > v[i + 1]]
    if window == 'spring':
        c = max(pk, key=lambda i: v[i])
    else:  # the high tide whose level is nearest the shifted MHHW
        mhhw = 0.735 + RISE[gauge]
        c = min(pk, key=lambda i: abs(v[i] - mhhw))
    start = max(0, c - int(6.2 * 3600 / 360) - 60)  # start ~12 h before the central high (low water before it)
    return tt[start:] - tt[start], v[start:], float(v[c]), p[c]['t']


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--planted', action='store_true'); ap.add_argument('--place'); ap.add_argument('--window', default='typical')
    ap.add_argument('--tides', type=int, default=3); ap.add_argument('--infil', type=float, default=0.0); ap.add_argument('--n', type=float, default=0.035)
    ap.add_argument('--theta', type=float, default=1.0); ap.add_argument('--gauge', default='8531680'); ap.add_argument('--out', default=os.path.join(HERE, 'results'))
    a = ap.parse_args()
    THETA = a.theta
    if a.planted:
        raise SystemExit(0 if planted() else 1)
    z, free, held, hol, S, info = load_place(a.place, os.environ.get('SCREEN_DUMP', '/tmp/slr'))
    tt, vv, peak, peak_t = tide_series(a.gauge, a.window)
    tide = lambda t: float(np.interp(t, tt, vv))
    dur = a.tides * 12.42 * 3600 + 12 * 3600 / 2
    marks = [3600.0 * k for k in range(1, int(dur / 3600) + 1)]
    vol_S = float(np.maximum(0, S - z[hol]).sum()) * 4.0
    pmax = float(vv[: int(dur / 360) + 1].max())
    vol_W = float(np.maximum(0, pmax - z[hol]).sum()) * 4.0
    meta = dict(exp='FloodSim/EXP-2026-612', place=a.place, window=a.window, central_high_utc=peak_t, central_high_m=round(peak, 3),
                window_peak_m=round(pmax, 3), spill_1m=round(S, 3), cells=int((free | held).sum()), hollow_cells_2m=int(hol.sum()),
                vol_to_S_m3=round(vol_S), bathtub_vol_at_window_peak_m3=round(vol_W), n=a.n, infil_mmh=a.infil, tides=a.tides, **info)
    print(json.dumps(meta), flush=True)
    ser = run(z, free, held, hol, tide, dur, 2.0, a.n, marks, a.infil, S, log=True)
    os.makedirs(a.out, exist_ok=True)
    fn = os.path.join(a.out, f'exp612-{a.place}-{a.window}-infil{a.infil}-theta{a.theta}.json')
    json.dump(dict(meta, series=ser), open(fn, 'w'), indent=1)
    print('wrote', fn)
